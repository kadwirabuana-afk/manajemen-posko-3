export interface LocalActivityPhoto {
  id: string;
  officerName: string;
  poskoName: string;
  operationName?: string;
  shift: string;
  dutyStatus: string;
  kind: 'attendance' | 'activity_report';
  lat: number;
  lng: number;
  distanceFromPoskoMeters: number;
  geofenceValid: boolean;
  notes: string;
  checkInDate: string;
  capturedAtIso: string;
  photoDataUrl: string;
  syncedToAdminDrive: boolean;
  driveFileUrl?: string;
  createdAtMs: number;
}

const DB_NAME = 'poskolalin_local_gallery_db';
const DB_VERSION = 1;
const STORE_NAME = 'activity_photos';
const FALLBACK_STORAGE_KEY = 'poskolalin_local_gallery_fallback_v1';

function openGalleryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {keyPath: 'id'});
        store.createIndex('createdAtMs', 'createdAtMs', {unique: false});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open local gallery DB'));
  });
}

function readFallbackList(): LocalActivityPhoto[] {
  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalActivityPhoto[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackList(items: LocalActivityPhoto[]): void {
  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    // Ignore storage quota errors in fallback mode
  }
}

export async function savePhotoToLocalGallery(entry: LocalActivityPhoto): Promise<void> {
  try {
    const db = await openGalleryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to write photo locally'));
    });
    db.close();
  } catch {
    const existing = readFallbackList().filter((p) => p.id !== entry.id);
    writeFallbackList([entry, ...existing]);
  }
}

export async function listLocalGalleryPhotos(): Promise<LocalActivityPhoto[]> {
  try {
    const db = await openGalleryDb();
    const items = await new Promise<LocalActivityPhoto[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as LocalActivityPhoto[]) || []);
      req.onerror = () => reject(req.error || new Error('Failed to read local gallery'));
    });
    db.close();
    items.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
    return items;
  } catch {
    return readFallbackList().sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  }
}

export async function updateLocalGalleryDriveStatus(
  id: string,
  update: {syncedToAdminDrive: boolean; driveFileUrl?: string}
): Promise<void> {
  try {
    const db = await openGalleryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as LocalActivityPhoto | undefined;
        if (existing) {
          store.put({
            ...existing,
            syncedToAdminDrive: update.syncedToAdminDrive,
            driveFileUrl: update.driveFileUrl || existing.driveFileUrl,
          });
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to update gallery status'));
    });
    db.close();
  } catch {
    const updated = readFallbackList().map((item) =>
      item.id === id
        ? {
            ...item,
            syncedToAdminDrive: update.syncedToAdminDrive,
            driveFileUrl: update.driveFileUrl || item.driveFileUrl,
          }
        : item
    );
    writeFallbackList(updated);
  }
}

export async function deleteLocalGalleryPhoto(id: string): Promise<void> {
  try {
    const db = await openGalleryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to delete local photo'));
    });
    db.close();
  } catch {
    writeFallbackList(readFallbackList().filter((item) => item.id !== id));
  }
}

export function downloadLocalActivityPhoto(photo: LocalActivityPhoto): void {
  if (!photo.photoDataUrl) return;
  const link = document.createElement('a');
  const safePosko = photo.poskoName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 24) || 'Posko';
  const safeDate = (photo.checkInDate || '').replace(/[^0-9-]+/g, '') || 'foto';
  link.href = photo.photoDataUrl;
  link.download = `PoskoLalin_${safeDate}_${safePosko}_${photo.id.slice(-5)}.jpg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
