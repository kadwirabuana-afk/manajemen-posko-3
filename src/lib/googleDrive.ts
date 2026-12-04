import type {Attendance} from '../types/posko';
import type {CheckInSubmission} from '../components/CheckInModal';

export const DRIVE_FOLDER_NAME = 'PoskoLalin Dishub Banten - Foto Absensi';
const DRIVE_FILES_ENDPOINT = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_ENDPOINT = 'https://www.googleapis.com/upload/drive/v3/files';

export interface DrivePhotoFile {
  id: string;
  name: string;
  mimeType?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  createdTime?: string;
  size?: string;
  description?: string;
  appProperties?: {
    attendanceId?: string;
    poskoName?: string;
    officerName?: string;
    checkInDate?: string;
    dutyStatus?: string;
  };
}

export type AttendanceForDrive = Pick<
  Attendance | CheckInSubmission,
  | 'id'
  | 'officerName'
  | 'poskoName'
  | 'shift'
  | 'dutyStatus'
  | 'checkInDate'
  | 'lat'
  | 'lng'
  | 'distanceFromPoskoMeters'
  | 'geofenceValid'
  | 'notes'
  | 'photoDataUrl'
>;

export class DriveApiError extends Error {
  status: number;
  reason?: string;

  constructor(message: string, status: number, reason?: string) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
    this.reason = reason;
  }
}

export function isDriveAuthExpiredError(err: unknown): boolean {
  if (err instanceof DriveApiError) {
    if (err.status === 401) return true;
    if (
      err.status === 403 &&
      (err.reason === 'insufficientPermissions' ||
        err.reason === 'authError' ||
        err.message.toLowerCase().includes('insufficient'))
    ) {
      return true;
    }
  }
  return false;
}

export function formatGoogleDriveError(err: unknown): string {
  const errObj = err as {code?: string; message?: string} | null;
  const code = errObj?.code || '';
  const msg = err instanceof Error ? err.message : String(err || '');

  if (code === 'USER_CANCELLED' || code === 'auth/popup-closed-by-user' || msg.includes('USER_CANCELLED')) {
    return 'Koneksi Google Drive dibatalkan.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup izin Google Drive diblokir oleh peramban. Izinkan popup lalu coba lagi.';
  }
  if (code === 'auth/user-mismatch') {
    return 'Pilih akun Google yang sama dengan akun yang sedang login di aplikasi.';
  }
  if (isDriveAuthExpiredError(err)) {
    return 'Sesi akses Google Drive berakhir atau izin belum lengkap. Klik "Hubungkan Google Drive" lagi.';
  }
  return msg || 'Terjadi kendala saat menghubungi Google Drive.';
}

async function parseDriveError(res: Response): Promise<DriveApiError> {
  let message = `Google Drive API error (${res.status})`;
  let reason: string | undefined;
  try {
    const body = (await res.json()) as {
      error?: {
        message?: string;
        errors?: Array<{reason?: string; message?: string}>;
      };
    };
    if (body?.error?.message) {
      message = body.error.message;
    }
    reason = body?.error?.errors?.[0]?.reason;
  } catch {
    // Keep fallback status message
  }
  return new DriveApiError(message, res.status, reason);
}

function sanitizeFileNamePart(input: string, maxLen = 32): string {
  const cleaned = input
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, maxLen);
  return cleaned || 'Dishub';
}

function dataUrlToBlob(dataUrl: string): Blob {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Format foto geotag tidak valid untuk diunggah ke Google Drive.');
  }
  const mimeType = match[1] || 'image/jpeg';
  const base64 = match[2];
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], {type: mimeType});
}

export async function ensurePoskoLalinFolder(
  accessToken: string
): Promise<{id: string; name: string}> {
  const escapedName = DRIVE_FOLDER_NAME.replace(/'/g, "\\'");
  const query = `name = '${escapedName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const searchUrl = `${DRIVE_FILES_ENDPOINT}?q=${encodeURIComponent(
    query
  )}&fields=${encodeURIComponent('files(id,name)')}&pageSize=1`;

  const searchRes = await fetch(searchUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!searchRes.ok) {
    throw await parseDriveError(searchRes);
  }

  const searchData = (await searchRes.json()) as {files?: Array<{id: string; name: string}>};
  const existing = searchData.files?.[0];
  if (existing?.id) {
    return existing;
  }

  const createRes = await fetch(`${DRIVE_FILES_ENDPOINT}?fields=${encodeURIComponent('id,name')}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: DRIVE_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
      description: 'Arsip otomatis foto absensi geotag & laporan kegiatan PoskoLalin Dishub Banten',
    }),
  });

  if (!createRes.ok) {
    throw await parseDriveError(createRes);
  }

  return (await createRes.json()) as {id: string; name: string};
}

export async function uploadAttendancePhotoToDrive(
  accessToken: string,
  attendance: AttendanceForDrive
): Promise<DrivePhotoFile> {
  if (!attendance.photoDataUrl) {
    throw new Error('Catatan absensi ini tidak memiliki foto geotag untuk dicadangkan.');
  }

  const folder = await ensurePoskoLalinFolder(accessToken);
  const photoBlob = dataUrlToBlob(attendance.photoDataUrl);

  const safeDate = sanitizeFileNamePart(attendance.checkInDate, 16);
  const safePosko = sanitizeFileNamePart(attendance.poskoName, 24);
  const safeOfficer = sanitizeFileNamePart(attendance.officerName, 24);
  const shortId = sanitizeFileNamePart(attendance.id.slice(-5), 8);
  const prefix = attendance.notes?.startsWith('[Bukti Laporan Kegiatan]')
    ? 'LaporanKegiatan'
    : 'Absensi';
  const fileName = `${prefix}_${safeDate}_${safePosko}_${safeOfficer}_${shortId}.jpg`;

  const metadata = {
    name: fileName,
    parents: [folder.id],
    description: [
      `Petugas: ${attendance.officerName}`,
      `Posko: ${attendance.poskoName}`,
      `Shift: ${attendance.shift}`,
      `Status: ${attendance.dutyStatus}`,
      `Tanggal: ${attendance.checkInDate}`,
      `Koordinat: ${attendance.lat.toFixed(6)}, ${attendance.lng.toFixed(6)}`,
      `Jarak Posko: ${Math.round(attendance.distanceFromPoskoMeters)}m (${
        attendance.geofenceValid ? 'Sesuai Radius' : 'Jalur Lapangan'
      })`,
      attendance.notes ? `Catatan: ${attendance.notes}` : '',
    ]
      .filter(Boolean)
      .join(' | '),
    appProperties: {
      attendanceId: attendance.id,
      poskoName: attendance.poskoName.slice(0, 100),
      officerName: attendance.officerName.slice(0, 100),
      checkInDate: attendance.checkInDate,
      dutyStatus: attendance.dutyStatus,
    },
  };

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], {type: 'application/json'})
  );
  formData.append('file', photoBlob, fileName);

  const uploadUrl = `${DRIVE_UPLOAD_ENDPOINT}?uploadType=multipart&fields=${encodeURIComponent(
    'id,name,mimeType,webViewLink,thumbnailLink,createdTime,size,description,appProperties'
  )}`;

  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: formData,
  });

  if (!res.ok) {
    throw await parseDriveError(res);
  }

  return (await res.json()) as DrivePhotoFile;
}

export async function uploadFileToDrive(
  accessToken: string,
  file: File
): Promise<DrivePhotoFile> {
  const folder = await ensurePoskoLalinFolder(accessToken);
  const metadata = {
    name: file.name,
    parents: [folder.id],
    description: 'Diunggah langsung dari aplikasi PoskoLalin Dishub Provinsi Banten',
  };

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], {type: 'application/json'})
  );
  formData.append('file', file, file.name);

  const uploadUrl = `${DRIVE_UPLOAD_ENDPOINT}?uploadType=multipart&fields=${encodeURIComponent(
    'id,name,mimeType,webViewLink,thumbnailLink,createdTime,size,description,appProperties'
  )}`;

  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: formData,
  });

  if (!res.ok) {
    throw await parseDriveError(res);
  }

  return (await res.json()) as DrivePhotoFile;
}

export async function uploadChatAttachmentToDrive(
  accessToken: string,
  params: {
    chatId: string;
    file: File;
    poskoCode: string;
    poskoName: string;
    senderName: string;
    condition?: string;
  }
): Promise<DrivePhotoFile> {
  const folder = await ensurePoskoLalinFolder(accessToken);
  const nowDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const safePosko = sanitizeFileNamePart(params.poskoCode || params.poskoName, 20);
  const firstName = sanitizeFileNamePart(params.senderName.split(/\s+/)[0] || 'Petugas', 20);
  const dotIdx = params.file.name.lastIndexOf('.');
  const rawBase = dotIdx > 0 ? params.file.name.slice(0, dotIdx) : params.file.name;
  const rawExt = dotIdx > 0 ? params.file.name.slice(dotIdx).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10) : '';
  const cleanBase = sanitizeFileNamePart(rawBase, 32);
  const fileName = `ChatPos_${safePosko}_${nowDate}_${firstName}_${cleanBase}${rawExt}`;

  const metadata = {
    name: fileName,
    parents: [folder.id],
    description: [
      `Chat Posko: ${params.poskoCode} - ${params.poskoName}`,
      `Pengirim: ${params.senderName}`,
      params.condition ? `Situasi: ${params.condition}` : '',
      `File Asli: ${params.file.name}`,
    ]
      .filter(Boolean)
      .join(' | '),
    appProperties: {
      chatId: params.chatId,
      source: 'posko_chat',
      poskoName: `${params.poskoCode} ${params.poskoName}`.slice(0, 100),
      officerName: params.senderName.slice(0, 100),
      checkInDate: new Date().toISOString().slice(0, 10),
    },
  };

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], {type: 'application/json'})
  );
  formData.append('file', params.file, fileName);

  const uploadUrl = `${DRIVE_UPLOAD_ENDPOINT}?uploadType=multipart&fields=${encodeURIComponent(
    'id,name,mimeType,webViewLink,thumbnailLink,createdTime,size,description,appProperties'
  )}`;

  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: formData,
  });

  if (!res.ok) {
    throw await parseDriveError(res);
  }

  return (await res.json()) as DrivePhotoFile;
}

export async function uploadChatDataUrlToDrive(
  accessToken: string,
  params: {
    chatId: string;
    dataUrl: string;
    fileName?: string;
    poskoCode: string;
    poskoName: string;
    senderName: string;
    condition?: string;
  }
): Promise<DrivePhotoFile> {
  const folder = await ensurePoskoLalinFolder(accessToken);
  const photoBlob = dataUrlToBlob(params.dataUrl);
  const nowDate = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const safePosko = sanitizeFileNamePart(params.poskoCode || params.poskoName, 20);
  const firstName = sanitizeFileNamePart(params.senderName.split(/\s+/)[0] || 'Petugas', 20);
  const shortId = sanitizeFileNamePart(params.chatId.slice(-5), 8);
  const cleanOrig = params.fileName ? sanitizeFileNamePart(params.fileName.replace(/\.[^.]+$/, ''), 24) : 'Foto';
  const fileName = `ChatPos_${safePosko}_${nowDate}_${firstName}_${cleanOrig}_${shortId}.jpg`;

  const metadata = {
    name: fileName,
    parents: [folder.id],
    description: [
      `Chat Posko: ${params.poskoCode} - ${params.poskoName}`,
      `Pengirim: ${params.senderName}`,
      params.condition ? `Situasi: ${params.condition}` : '',
    ]
      .filter(Boolean)
      .join(' | '),
    appProperties: {
      chatId: params.chatId,
      source: 'posko_chat',
      poskoName: `${params.poskoCode} ${params.poskoName}`.slice(0, 100),
      officerName: params.senderName.slice(0, 100),
      checkInDate: new Date().toISOString().slice(0, 10),
    },
  };

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], {type: 'application/json'})
  );
  formData.append('file', photoBlob, fileName);

  const uploadUrl = `${DRIVE_UPLOAD_ENDPOINT}?uploadType=multipart&fields=${encodeURIComponent(
    'id,name,mimeType,webViewLink,thumbnailLink,createdTime,size,description,appProperties'
  )}`;

  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: formData,
  });

  if (!res.ok) {
    throw await parseDriveError(res);
  }

  return (await res.json()) as DrivePhotoFile;
}

export async function listDriveAttendancePhotos(
  accessToken: string
): Promise<DrivePhotoFile[]> {
  const query = "mimeType != 'application/vnd.google-apps.folder' and trashed = false";
  const url = `${DRIVE_FILES_ENDPOINT}?q=${encodeURIComponent(
    query
  )}&orderBy=${encodeURIComponent('createdTime desc')}&pageSize=50&fields=${encodeURIComponent(
    'files(id,name,mimeType,webViewLink,thumbnailLink,createdTime,size,description,appProperties)'
  )}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw await parseDriveError(res);
  }

  const data = (await res.json()) as {files?: DrivePhotoFile[]};
  return data.files || [];
}

export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  const res = await fetch(`${DRIVE_FILES_ENDPOINT}/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok && res.status !== 204) {
    throw await parseDriveError(res);
  }
}

export function formatDriveFileSize(sizeStr?: string): string {
  const bytes = Number(sizeStr || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
