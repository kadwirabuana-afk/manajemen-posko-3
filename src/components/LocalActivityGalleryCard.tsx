import React, {useState} from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  HardDrive,
  Image as ImageIcon,
  Trash2,
  X,
} from 'lucide-react';
import {
  downloadLocalActivityPhoto,
  type LocalActivityPhoto,
} from '../lib/localActivityGallery';
import {formatDistance, isSafeHttpsUrl} from '../lib/validation';

interface LocalActivityGalleryCardProps {
  photos: LocalActivityPhoto[];
  isLoading: boolean;
  onDeletePhoto: (id: string) => Promise<void>;
  compact?: boolean;
}

export function LocalActivityGalleryCard({
  photos,
  isLoading,
  onDeletePhoto,
  compact = false,
}: LocalActivityGalleryCardProps) {
  const [previewPhoto, setPreviewPhoto] = useState<LocalActivityPhoto | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeletePhoto(id);
      if (previewPhoto?.id === id) {
        setPreviewPhoto(null);
      }
      setPendingDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const displayPhotos = compact ? photos.slice(0, 6) : photos;

  return (
    <>
      <section className="dishub-apk-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#FDF0EC] dark:bg-red-950/50 text-[#C23B26] dark:text-[#FF7861] border border-[#F3C5BA] dark:border-red-900/50 flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#2B1D18] dark:text-stone-100 truncate">
                Galeri Kegiatan (Lokal Perangkat)
              </h3>
              <p className="text-[11px] text-[#6B574E] dark:text-stone-400 truncate">
                Foto absensi &amp; kegiatan tersimpan lokal di HP Anda ({photos.length} foto)
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FBF7F4] dark:bg-stone-800 border border-[#EADFD7] dark:border-stone-700 text-[11px] font-semibold text-[#6B574E] dark:text-stone-300 shrink-0">
            <HardDrive className="w-3.5 h-3.5 text-[#C23B26]" />
            <span>Perangkat Ini</span>
          </span>
        </div>

        {isLoading && photos.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#EADFD7] dark:border-stone-800 text-center text-xs text-[#6B574E] dark:text-stone-400">
            Memuat galeri foto lokal perangkat...
          </div>
        ) : photos.length === 0 ? (
          <div className="p-5 rounded-2xl bg-[#FBF7F4] dark:bg-stone-900 border border-[#EADFD7] dark:border-stone-800 text-center space-y-1.5">
            <Camera className="w-6 h-6 text-[#6B574E] dark:text-stone-400 mx-auto" />
            <div className="text-xs font-semibold text-[#2B1D18] dark:text-stone-100">
              Belum ada foto kegiatan di perangkat ini
            </div>
            <p className="text-[11px] text-[#6B574E] dark:text-stone-400 leading-relaxed">
              Setiap foto absensi atau bukti kegiatan yang Anda ambil otomatis tersimpan di galeri
              lokal perangkat ini dan dikirim ke pusat.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {displayPhotos.map((photo) => (
              <div
                key={photo.id}
                className="group rounded-2xl border border-[#EADFD7] dark:border-stone-800 bg-[#FBF7F4] dark:bg-stone-900 overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(photo)}
                  className="relative aspect-[4/3] w-full bg-stone-900 overflow-hidden cursor-pointer focus:outline-none"
                >
                  <img
                    src={photo.photoDataUrl}
                    alt={`${photo.poskoName} — ${photo.checkInDate}`}
                    className="w-full h-full object-cover"
                  />
                  <span
                    className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      photo.kind === 'activity_report'
                        ? 'bg-[#2B1D18]/85 text-white'
                        : 'bg-[#C23B26]/90 text-white'
                    }`}
                  >
                    {photo.kind === 'activity_report' ? 'Kegiatan' : 'Absensi'}
                  </span>
                </button>

                <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-bold text-[#2B1D18] dark:text-stone-100 truncate">
                      {photo.poskoName}
                    </div>
                    <div className="text-[10px] text-[#6B574E] dark:text-stone-400 tabular-nums truncate">
                      {photo.checkInDate} · {formatDistance(photo.distanceFromPoskoMeters)}
                    </div>
                    <div className="text-[10px] font-semibold inline-flex items-center gap-1">
                      <CheckCircle2
                        className={`w-3 h-3 shrink-0 ${
                          photo.syncedToAdminDrive ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      />
                      <span
                        className={
                          photo.syncedToAdminDrive ? 'text-emerald-800 dark:text-emerald-300' : 'text-[#6B574E] dark:text-stone-400'
                        }
                      >
                        {photo.syncedToAdminDrive ? 'Tersimpan di Google Drive' : 'Tersimpan Lokal'}
                      </span>
                    </div>
                  </div>

                  {pendingDeleteId === photo.id ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        disabled={deletingId === photo.id}
                        onClick={() => setPendingDeleteId(null)}
                        className="flex-1 min-h-[36px] px-2 text-[11px] font-semibold text-[#6B574E] dark:text-stone-200 bg-white dark:bg-stone-800 border border-[#EADFD7] dark:border-stone-700 rounded-xl cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === photo.id}
                        onClick={() => void handleConfirmDelete(photo.id)}
                        className="flex-1 min-h-[36px] px-2 text-[11px] font-bold text-white bg-[#C23B26] rounded-xl cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => downloadLocalActivityPhoto(photo)}
                        aria-label={`Unduh foto ${photo.poskoName}`}
                        className="flex-1 min-h-[38px] px-2 rounded-xl bg-white dark:bg-stone-800 hover:bg-[#FAF4E1] dark:hover:bg-stone-700 border border-[#EADFD7] dark:border-stone-700 text-[11px] font-semibold text-[#2B1D18] dark:text-stone-100 inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#C23B26]" />
                        <span>Unduh</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(photo.id)}
                        aria-label={`Hapus foto lokal ${photo.poskoName}`}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-white dark:bg-stone-800 hover:bg-red-50 dark:hover:bg-red-950/60 border border-[#EADFD7] dark:border-stone-700 text-[#6B574E] dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/85 p-4 flex items-center justify-center"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="w-full max-w-md bg-[#FFFDF9] dark:bg-stone-900 rounded-3xl overflow-hidden shadow-2xl border border-[#EADFD7] dark:border-stone-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#EADFD7] dark:border-stone-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#2B1D18] dark:text-stone-100 truncate">
                  {previewPhoto.poskoName}
                </div>
                <div className="text-[11px] text-[#6B574E] dark:text-stone-400 truncate">
                  {previewPhoto.officerName} · {previewPhoto.checkInDate}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                aria-label="Tutup foto"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#6B574E] dark:text-stone-400 hover:text-[#2B1D18] dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-black">
              <img
                src={previewPhoto.photoDataUrl}
                alt={`Foto ${previewPhoto.poskoName}`}
                className="w-full max-h-[60dvh] object-contain mx-auto"
              />
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="font-mono tabular-nums text-[11px] text-[#6B574E] dark:text-stone-400">
                Koordinat: {previewPhoto.lat.toFixed(6)}, {previewPhoto.lng.toFixed(6)} · Jarak{' '}
                {formatDistance(previewPhoto.distanceFromPoskoMeters)}
              </div>
              {previewPhoto.notes && (
                <p className="text-[#2B1D18] dark:text-stone-200 bg-[#FBF7F4] dark:bg-stone-800 border border-[#EADFD7] dark:border-stone-700 rounded-xl px-3 py-2">
                  {previewPhoto.notes}
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadLocalActivityPhoto(previewPhoto)}
                  className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Simpan ke Perangkat</span>
                </button>
                {isSafeHttpsUrl(previewPhoto.driveFileUrl) && (
                  <a
                    href={previewPhoto.driveFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-stone-800 border border-[#EADFD7] dark:border-stone-700 text-[#2B1D18] dark:text-stone-100 font-semibold inline-flex items-center gap-1"
                  >
                    <span>Drive</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
