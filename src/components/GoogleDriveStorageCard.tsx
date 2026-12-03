import React, {useRef, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudUpload,
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  DRIVE_FOLDER_NAME,
  formatDriveFileSize,
  type DrivePhotoFile,
} from '../lib/googleDrive';
import {isSafeHttpsUrl} from '../lib/validation';

interface GoogleDriveStorageCardProps {
  isConnected: boolean;
  isConnecting: boolean;
  driveFiles: DrivePhotoFile[];
  isLoadingFiles: boolean;
  isUploadingFile: boolean;
  deletingFileId: string | null;
  errorMessage: string | null;
  onConnectDrive: () => Promise<void>;
  onDisconnectDrive: () => void;
  onRefreshDriveFiles: () => Promise<void>;
  onUploadFile: (file: File) => Promise<void>;
  onDeleteDriveFile: (file: DrivePhotoFile) => Promise<void>;
}

export function GoogleDriveStorageCard({
  isConnected,
  isConnecting,
  driveFiles,
  isLoadingFiles,
  isUploadingFile,
  deletingFileId,
  errorMessage,
  onConnectDrive,
  onDisconnectDrive,
  onRefreshDriveFiles,
  onUploadFile,
  onDeleteDriveFile,
}: GoogleDriveStorageCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingDeleteFile, setPendingDeleteFile] = useState<DrivePhotoFile | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await onUploadFile(file);
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteFile) return;
    await onDeleteDriveFile(pendingDeleteFile);
    setPendingDeleteFile(null);
  };

  return (
    <section className="bg-white dark:bg-stone-900 border border-[#E2CFC3] dark:border-stone-800 rounded-3xl p-4 sm:p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              isConnected
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                : 'bg-[#FDF0EC] dark:bg-red-950/50 text-[#C23B26] dark:text-[#FF7861] border border-[#F3C5BA] dark:border-red-900/50'
            }`}
          >
            {isConnected ? <Cloud className="w-5 h-5" /> : <FolderOpen className="w-5 h-5" />}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-[#1C1917] dark:text-stone-100">
                Penyimpanan Google Drive Saya
              </h3>
              {isConnected && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-3 h-3" />
                  Terhubung
                </span>
              )}
            </div>
            <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              Semua foto absensi, bukti kegiatan, dan file yang diunggah disimpan langsung ke
              folder <span className="font-semibold text-[#1C1917] dark:text-stone-200">{DRIVE_FOLDER_NAME}</span> di
              Google Drive Anda.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          {!isConnected ? (
            <button
              type="button"
              disabled={isConnecting}
              onClick={() => void onConnectDrive()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2B1D18] dark:bg-stone-800 hover:bg-stone-800 dark:hover:bg-stone-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Cloud className="w-4 h-4 text-emerald-300" />
              <span>{isConnecting ? 'Menghubungkan...' : 'Hubungkan Google Drive'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isUploadingFile}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CloudUpload className="w-4 h-4" />
                <span>{isUploadingFile ? 'Mengunggah...' : 'Unggah File / Foto'}</span>
              </button>
              <button
                type="button"
                disabled={isLoadingFiles}
                onClick={() => void onRefreshDriveFiles()}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#FBF7F4] dark:bg-stone-800 hover:bg-[#EFE5DE] dark:hover:bg-stone-700 border border-[#E2CFC3] dark:border-stone-700 text-xs font-semibold text-[#1C1917] dark:text-stone-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#C23B26] ${isLoadingFiles ? 'animate-spin' : ''}`}
                />
                <span>Segarkan</span>
              </button>
              <button
                type="button"
                onClick={onDisconnectDrive}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-200 cursor-pointer"
              >
                Putuskan Sesi
              </button>
            </>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-2xl flex items-start gap-2 text-xs text-red-900 dark:text-red-200">
          <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
          <span className="leading-snug">{errorMessage}</span>
        </div>
      )}

      {isConnected && (
        <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-3">
          {pendingDeleteFile && (
            <div className="p-3.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-2xl space-y-2.5">
              <div className="text-xs font-bold text-red-950 dark:text-red-200">
                Konfirmasi Hapus dari Google Drive
              </div>
              <p className="text-xs text-red-900 dark:text-red-300 leading-relaxed">
                Hapus permanen file <span className="font-semibold">{pendingDeleteFile.name}</span>{' '}
                dari Google Drive Anda?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deletingFileId === pendingDeleteFile.id}
                  onClick={() => setPendingDeleteFile(null)}
                  className="flex-1 min-h-[42px] px-3 text-xs font-semibold text-stone-700 dark:text-stone-200 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingFileId === pendingDeleteFile.id}
                  onClick={() => void handleConfirmDelete()}
                  className="flex-1 min-h-[42px] px-3 text-xs font-bold text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  {deletingFileId === pendingDeleteFile.id ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#856358] dark:text-stone-400">
              Arsip File &amp; Foto Google Drive ({driveFiles.length})
            </div>

            {isLoadingFiles && driveFiles.length === 0 ? (
              <div className="p-4 text-center text-xs text-stone-500 dark:text-stone-400 bg-[#FBF7F4] dark:bg-stone-800/70 rounded-2xl">
                Memuat daftar file dan foto dari Google Drive...
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="p-4 text-center text-xs text-stone-500 dark:text-stone-400 bg-[#FBF7F4] dark:bg-stone-800/70 rounded-2xl">
                Belum ada file atau foto di folder Google Drive aplikasi. Ambil absensi foto atau
                klik &ldquo;Unggah File / Foto&rdquo; di atas.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                {driveFiles.map((file) => {
                  const isImage = Boolean(file.mimeType?.startsWith('image/'));
                  const createdLabel = file.createdTime
                    ? new Date(file.createdTime).toLocaleString('id-ID', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })
                    : '';
                  const sizeLabel = formatDriveFileSize(file.size);
                  const subtitle = [
                    file.appProperties?.officerName,
                    file.appProperties?.poskoName,
                    sizeLabel,
                    createdLabel,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#FBF7F4] dark:bg-stone-800/70 border border-[#E2CFC3] dark:border-stone-700"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-xl bg-white dark:bg-stone-900 border border-[#E2CFC3] dark:border-stone-700 flex items-center justify-center shrink-0 text-[#C23B26]">
                          {isImage ? (
                            <ImageIcon className="w-4 h-4" />
                          ) : (
                            <FileText className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#1C1917] dark:text-stone-100 truncate">
                            {file.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                            {subtitle || file.description || 'Tersimpan di Google Drive Anda'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isSafeHttpsUrl(file.webViewLink) && (
                          <a
                            href={file.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 text-[11px] font-semibold text-sky-800 dark:text-sky-300 inline-flex items-center gap-1"
                          >
                            <span>Buka</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={deletingFileId === file.id}
                          onClick={() => setPendingDeleteFile(file)}
                          aria-label={`Hapus ${file.name} dari Google Drive`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white dark:bg-stone-900 hover:bg-red-50 dark:hover:bg-red-950/60 border border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
