import React, {useMemo, useState} from 'react';
import {
  Camera,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  LocateFixed,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {ScrollWordRevealTitle} from './MotionEffects';
import {
  DUTY_STATUS_OPTIONS,
  KESATUAN_OPTIONS,
  SHIFT_OPTIONS,
  normalizeKesatuan,
  type Attendance,
  type AttendanceVerificationStatus,
  type DutyStatus,
  type Posko,
} from '../types/posko';
import {
  FIELD_LIMITS,
  exportAttendancesToCsv,
  formatDistance,
  isSafeHttpsUrl,
} from '../lib/validation';
import {inspectOfficialEmployeeId, normalizeOfficialIdDigits} from '../lib/employeeDirectory';
import {type DrivePhotoFile} from '../lib/googleDrive';

interface RecapPanelProps {
  poskos: Posko[];
  attendances: Attendance[];
  operationName: string;
  shiftOptions?: string[];
  isAdmin?: boolean;
  isDataProcessor?: boolean;
  coordinatorPoskoIds?: string[];
  currentUserUid?: string | null;
  isLoading: boolean;
  onFocusMap?: (lat: number, lng: number, label: string) => void;
  onUpdateStatus: (attendance: Attendance, nextStatus: DutyStatus) => Promise<void>;
  onRefreshGps: (attendance: Attendance) => Promise<void>;
  onDeleteAttendance: (attendance: Attendance) => void;
  onOpenCheckIn?: () => void;
  onOpenActivityPhoto?: () => void;
  updatingId: string | null;
  driveSection?: React.ReactNode;
  driveFiles?: DrivePhotoFile[];
  uploadingDriveId?: string | null;
  onUploadToDrive?: (attendance: Attendance) => Promise<void>;
  onVerifyAttendance?: (
    attendance: Attendance,
    status: AttendanceVerificationStatus,
    note: string
  ) => Promise<void>;
  onOpenLeadershipReport?: () => void;
  onOpenKoordinasiReport?: () => void;
}

function statusTextColor(status: DutyStatus): string {
  switch (status) {
    case 'Hadir':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Patroli Jalur':
      return 'text-sky-700 dark:text-sky-400';
    case 'Pengaturan Lalin':
      return 'text-blue-700 dark:text-blue-400';
    case 'Istirahat':
      return 'text-amber-700 dark:text-amber-400';
    case 'Izin':
      return 'text-red-700 dark:text-red-400';
    case 'Selesai Tugas':
      return 'text-slate-600 dark:text-stone-400';
  }
}

export function RecapPanel({
  poskos,
  attendances,
  operationName,
  shiftOptions = SHIFT_OPTIONS,
  isAdmin = true,
  isDataProcessor = false,
  coordinatorPoskoIds = [],
  currentUserUid = null,
  isLoading,
  onFocusMap,
  onUpdateStatus,
  onRefreshGps,
  onDeleteAttendance,
  onOpenCheckIn,
  onOpenActivityPhoto,
  updatingId,
  driveSection,
  driveFiles = [],
  uploadingDriveId = null,
  onUploadToDrive,
  onVerifyAttendance,
  onOpenLeadershipReport,
  onOpenKoordinasiReport,
}: RecapPanelProps) {
  const isCoordinator = coordinatorPoskoIds.length > 0;
  const canViewPoskoRecap = isAdmin || isDataProcessor || isCoordinator;
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPoskoFilter, setSelectedPoskoFilter] = useState<string>('ALL');
  const [selectedShiftFilter, setSelectedShiftFilter] = useState<string>('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('ALL');
  const [previewAttendance, setPreviewAttendance] = useState<Attendance | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyDraftStatus, setVerifyDraftStatus] =
    useState<AttendanceVerificationStatus>('Disetujui');
  const [verifyDraftNote, setVerifyDraftNote] = useState('');

  const driveFileByAttendanceId = useMemo(() => {
    const map = new Map<string, DrivePhotoFile>();
    for (const file of driveFiles) {
      const attId = file.appProperties?.attendanceId;
      if (attId && !map.has(attId)) {
        map.set(attId, file);
      }
    }
    return map;
  }, [driveFiles]);

  const visibleRecapPoskos = useMemo(() => {
    if (isAdmin || isDataProcessor) return poskos;
    if (coordinatorPoskoIds.length > 0) {
      return poskos.filter((p) => coordinatorPoskoIds.includes(p.id));
    }
    return poskos;
  }, [poskos, isAdmin, isDataProcessor, coordinatorPoskoIds]);

  const poskoRecaps = useMemo(() => {
    return visibleRecapPoskos.map((posko) => {
      const items = attendances.filter((a) => a.poskoId === posko.id);
      const aktif = items.filter((a) =>
        ['Hadir', 'Patroli Jalur', 'Pengaturan Lalin'].includes(a.dutyStatus)
      ).length;
      const patroli = items.filter(
        (a) => a.dutyStatus === 'Patroli Jalur' || a.dutyStatus === 'Pengaturan Lalin'
      ).length;
      const istirahat = items.filter((a) => a.dutyStatus === 'Istirahat').length;
      const izin = items.filter((a) => a.dutyStatus === 'Izin').length;
      const selesai = items.filter((a) => a.dutyStatus === 'Selesai Tugas').length;
      const pct =
        posko.targetPersonnel > 0
          ? Math.min(100, Math.round((aktif / posko.targetPersonnel) * 100))
          : 0;

      return {
        posko,
        totalLogged: items.length,
        aktif,
        patroli,
        istirahat,
        izin,
        selesai,
        pct,
      };
    });
  }, [visibleRecapPoskos, attendances]);

  const kesatuanRecaps = useMemo(() => {
    return KESATUAN_OPTIONS.map((unit) => {
      const unitItems = attendances.filter((a) => normalizeKesatuan(a.kesatuan) === unit);
      const aktif = unitItems.filter((a) =>
        ['Hadir', 'Patroli Jalur', 'Pengaturan Lalin'].includes(a.dutyStatus)
      ).length;
      return {
        unit,
        total: unitItems.length,
        aktif,
      };
    }).filter((row) => row.total > 0);
  }, [attendances]);

  const filteredAttendances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = normalizeOfficialIdDigits(searchQuery);
    return attendances.filter((a) => {
      if (selectedPoskoFilter !== 'ALL' && a.poskoId !== selectedPoskoFilter) return false;
      if (selectedShiftFilter !== 'ALL' && a.shift !== selectedShiftFilter) return false;
      if (selectedStatusFilter !== 'ALL' && a.dutyStatus !== selectedStatusFilter) return false;
      if (q) {
        const cleanAttId = normalizeOfficialIdDigits(a.nrp || '');
        const hay =
          `${a.officerName} ${a.nrp} ${cleanAttId} ${a.pangkat} ${a.poskoName} ${a.kesatuan}`.toLowerCase();
        if (!hay.includes(q) && !(qDigits && cleanAttId.includes(qDigits))) return false;
      }
      return true;
    });
  }, [attendances, searchQuery, selectedPoskoFilter, selectedShiftFilter, selectedStatusFilter]);

  const validRadiusCount = useMemo(
    () => attendances.filter((a) => a.geofenceValid).length,
    [attendances]
  );
  const latestStatus = attendances[0]?.dutyStatus || 'Belum Absen';

  return (
    <div className="space-y-6">
      {/* Section 1: Ringkasan Personal (Petugas) atau Rekapitulasi per Posko (Admin/Pengolah Data/Koordinator Pos) */}
      {!canViewPoskoRecap ? (
        <section className="bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <ScrollWordRevealTitle
                as="h2"
                text="Absensi Kamera Geotag Saya"
                className="text-base font-semibold text-slate-900 dark:text-stone-100"
              />
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                Rekam kehadiran memakai kamera perangkat dengan verifikasi radius Posko, koridor patroli,
                atau absensi mobile wilayah Banten.
              </p>
            </div>
            {(onOpenCheckIn || onOpenActivityPhoto) && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onOpenActivityPhoto && (
                  <button
                    type="button"
                    onClick={onOpenActivityPhoto}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#C23B26] dark:text-[#FF8A75] bg-[#FDF0EC] dark:bg-[#C23B26]/15 hover:bg-[#FADFD6] dark:hover:bg-[#C23B26]/25 border border-[#C23B26]/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Kirim Foto Kegiatan
                  </button>
                )}
                {onOpenCheckIn && (
                  <button
                    type="button"
                    onClick={onOpenCheckIn}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#C23B26] dark:hover:bg-[#A9311E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    Ambil Absensi Geotag
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-stone-800">
            <div className="p-4">
              <div className="text-xs text-slate-500 dark:text-stone-400">Total Absensi Saya</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100 mt-1">
                {attendances.length}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500 dark:text-stone-400">Sesuai Radius / Mobile</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {validRadiusCount}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-slate-500 dark:text-stone-400">Status Tugas Terakhir</div>
              <div className="text-base font-semibold text-slate-900 dark:text-stone-100 mt-1.5">{latestStatus}</div>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <ScrollWordRevealTitle
                as="h2"
                text="Rekapitulasi Kehadiran per Posko Dishub Banten"
                className="text-base font-semibold text-slate-900 dark:text-stone-100"
              />
              <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                {isAdmin
                  ? 'Perbandingan target kekuatan personel terhadap petugas aktif di lapangan.'
                  : isDataProcessor
                    ? 'Akses baca penuh Pengolah Data untuk rekapitulasi & unduh CSV seluruh posko.'
                    : 'Peran Koordinator Pos: pantau dan verifikasi absensi anggota di posko penugasan Anda.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs text-slate-500 dark:text-stone-400 font-mono tabular-nums">
                {visibleRecapPoskos.length} Posko
              </span>
              {onOpenActivityPhoto && (
                <button
                  type="button"
                  onClick={onOpenActivityPhoto}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#C23B26] dark:text-[#FF8A75] bg-[#FDF0EC] dark:bg-[#C23B26]/15 hover:bg-[#FADFD6] dark:hover:bg-[#C23B26]/25 border border-[#C23B26]/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Foto Kegiatan
                </button>
              )}
              {onOpenCheckIn && (
                <button
                  type="button"
                  onClick={onOpenCheckIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#C23B26] dark:hover:bg-[#A9311E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Absensi Geotag
                </button>
              )}
            </div>
          </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-slate-100 dark:bg-stone-800 rounded" />
            ))}
          </div>
        ) : poskoRecaps.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-stone-400">
            Belum ada Posko pengamanan terdaftar pada operasi ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-stone-800 bg-slate-50 dark:bg-stone-950/60 text-xs font-semibold text-slate-600 dark:text-stone-300">
                  <th className="py-2.5 px-4">Posko & Koridor</th>
                  <th className="py-2.5 px-3 text-right">Target</th>
                  <th className="py-2.5 px-3 text-right">Aktif Jalur</th>
                  <th className="py-2.5 px-3 text-right">Patroli/Lalin</th>
                  <th className="py-2.5 px-3 text-right">Istirahat</th>
                  <th className="py-2.5 px-3 text-right">Izin</th>
                  <th className="py-2.5 px-3 text-right">Selesai</th>
                  <th className="py-2.5 px-4 w-44">Capaian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-stone-800 text-sm">
                {poskoRecaps.map((row) => (
                  <tr key={row.posko.id} className="hover:bg-slate-50/80 dark:hover:bg-stone-800/50 transition-colors">
                    <td className="py-3 px-4">
                      {onFocusMap ? (
                        <button
                          type="button"
                          onClick={() => onFocusMap(row.posko.lat, row.posko.lng, row.posko.name)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 dark:text-stone-100 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors">
                            {row.posko.code} — {row.posko.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-stone-400">
                            {row.posko.type} · {row.posko.corridor} · Radius {row.posko.radiusMeters}m
                          </div>
                        </button>
                      ) : (
                        <div className="text-left">
                          <div className="font-medium text-slate-900 dark:text-stone-100">
                            {row.posko.code} — {row.posko.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-stone-400">
                            {row.posko.type} · {row.posko.corridor} · Radius {row.posko.radiusMeters}m
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-stone-300">
                      {row.posko.targetPersonnel}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {row.aktif}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400">
                      {row.patroli}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      {row.istirahat}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-red-700 dark:text-red-400">
                      {row.izin}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-stone-400">
                      {row.selesai}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 bg-slate-100 dark:bg-stone-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              row.pct >= 80
                                ? 'bg-emerald-600'
                                : row.pct >= 50
                                  ? 'bg-sky-600'
                                  : 'bg-amber-600'
                            }`}
                            style={{width: `${row.pct}%`}}
                          />
                        </div>
                        <span className="text-xs font-mono tabular-nums font-medium text-slate-700 dark:text-stone-300 w-9 text-right">
                          {row.pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Kesatuan / Bidang Dishub summary strip */}
        {kesatuanRecaps.length > 0 && (
          <div className="px-5 py-3 bg-slate-50 dark:bg-stone-950/60 border-t border-slate-200 dark:border-stone-800 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-stone-300">
            <span className="font-semibold text-slate-700 dark:text-stone-200">Rekap Bidang / Unsur:</span>
            {kesatuanRecaps.map((k) => (
              <span key={k.unit} className="inline-flex items-center gap-1.5">
                <span>{k.unit}:</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-stone-100">
                  {k.aktif} aktif
                </span>
                <span className="text-slate-400">/</span>
                <span className="font-mono tabular-nums">{k.total} tercatat</span>
              </span>
            ))}
          </div>
        )}
      </section>
      )}

      {driveSection}

      {/* Section 2: Tabel Absensi Kamera Geotag Real-Time */}
      <section className="bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <ScrollWordRevealTitle
              as="h2"
              text={
                canViewPoskoRecap
                  ? 'Daftar Absensi Kamera Geotag & Koordinat Petugas Real-Time'
                  : 'Riwayat Absensi Kamera Geotag Saya'
              }
              className="text-base font-semibold text-slate-900 dark:text-stone-100"
            />
            <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
              Verifikasi bukti foto kamera geotag, kesesuaian radius posko, koridor patroli, atau
              absensi mobile wilayah Banten serta status kirim ke Drive &amp; Sheet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenKoordinasiReport && (
              <button
                type="button"
                onClick={onOpenKoordinasiReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4E89] hover:bg-[#163D6C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileCode2 className="w-4 h-4" />
                Laporan Posko Koordinasi
              </button>
            )}
            {isAdmin && onOpenLeadershipReport && (
              <button
                type="button"
                onClick={onOpenLeadershipReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                Laporan Pimpinan (PDF/WA)
              </button>
            )}
            <button
              type="button"
              onClick={() => exportAttendancesToCsv(filteredAttendances, operationName)}
              disabled={filteredAttendances.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-stone-200 bg-white dark:bg-stone-800 hover:bg-slate-50 dark:hover:bg-stone-700 border border-slate-300 dark:border-stone-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Ekspor CSV ({filteredAttendances.length})
            </button>
          </div>
        </div>

        {/* Filters Toolbar */}
        <div className="p-4 border-b border-slate-200 dark:border-stone-800 bg-slate-50/70 dark:bg-stone-950/60 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama petugas, NIP, jabatan, atau posko..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-stone-800 border border-slate-300 dark:border-stone-700 text-slate-900 dark:text-stone-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <select
            aria-label="Filter Posko"
            value={selectedPoskoFilter}
            onChange={(e) => setSelectedPoskoFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-slate-300 dark:border-stone-700 text-slate-900 dark:text-stone-100 rounded-lg"
          >
            <option value="ALL">Semua Posko</option>
            {poskos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Shift"
            value={selectedShiftFilter}
            onChange={(e) => setSelectedShiftFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-slate-300 dark:border-stone-700 text-slate-900 dark:text-stone-100 rounded-lg"
          >
            <option value="ALL">Semua Shift</option>
            {shiftOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Status Tugas"
            value={selectedStatusFilter}
            onChange={(e) => setSelectedStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-slate-300 dark:border-stone-700 text-slate-900 dark:text-stone-100 rounded-lg"
          >
            <option value="ALL">Semua Status</option>
            {DUTY_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 bg-slate-100 dark:bg-stone-800 rounded" />
            ))}
          </div>
        ) : filteredAttendances.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700 dark:text-stone-300">
              Belum ada data absensi yang sesuai filter
            </p>
            <p className="text-xs text-slate-500 dark:text-stone-400">
              Klik tombol Catat Absensi untuk merekam foto kamera geotag dan koordinat petugas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-stone-800 bg-slate-50 dark:bg-stone-950/60 text-xs font-semibold text-slate-600 dark:text-stone-300">
                  <th className="py-2.5 px-4">Foto Geotag</th>
                  <th className="py-2.5 px-3">Petugas & Bidang</th>
                  <th className="py-2.5 px-3">Posko & Shift</th>
                  <th className="py-2.5 px-3">Status Tugas</th>
                  <th className="py-2.5 px-3">Koordinat & Radius</th>
                  <th className="py-2.5 px-3">Catatan</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-stone-800 text-sm">
                {filteredAttendances.map((att) => {
                  const isBusy = updatingId === att.id;
                  const isFinished = att.dutyStatus === 'Selesai Tugas';
                  const isOwnRecord = Boolean(currentUserUid && att.recordedByUid === currentUserUid);
                  const isCoordinatorForRow = coordinatorPoskoIds.includes(att.poskoId);
                  const canMutateRow = isAdmin || isOwnRecord || isCoordinatorForRow;
                  const canVerifyRow = Boolean(onVerifyAttendance && (isAdmin || isCoordinatorForRow));
                  const isMobileAtt = att.validationMode === 'mobile_banten';
                  const isPatrolAtt = att.validationMode === 'patrol_corridor';
                  const movedMeters =
                    typeof att.distanceMovedMeters === 'number' && att.distanceMovedMeters > 0
                      ? Math.round(att.distanceMovedMeters)
                      : 0;
                  const updatedTime = att.updatedAt?.toDate
                    ? att.updatedAt.toDate().toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '--:--';

                  return (
                    <tr key={att.id} className="hover:bg-slate-50/80 dark:hover:bg-stone-800/50 transition-colors align-top">
                      <td className="py-3 px-4">
                        {att.photoDataUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewAttendance(att)}
                            className="group relative w-16 h-12 rounded-md overflow-hidden border border-slate-300 dark:border-stone-700 bg-slate-100 dark:bg-stone-800 block"
                            title="Perbesar foto geotag"
                          >
                            <img
                              src={att.photoDataUrl}
                              alt={`Geotag ${att.officerName}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          </button>
                        ) : isSafeHttpsUrl(att.driveFileUrl) ? (
                          <a
                            href={att.driveFileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-16 h-12 rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 flex flex-col items-center justify-center text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100"
                            title="Buka foto di Google Drive Admin"
                          >
                            <Cloud className="w-4 h-4" />
                            <span className="text-[10px] font-semibold mt-0.5">Drive</span>
                          </a>
                        ) : (
                          <div className="w-16 h-12 rounded-md border border-slate-200 dark:border-stone-700 bg-slate-50 dark:bg-stone-800 flex items-center justify-center text-slate-400">
                            <Camera className="w-4 h-4" />
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-900 dark:text-stone-100">
                          {att.pangkat ? `${att.pangkat} ` : ''}
                          {att.officerName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                          {att.kesatuan}
                          {(() => {
                            const idMeta = inspectOfficialEmployeeId(att.nrp || '');
                            if (!idMeta.normalizedId) return null;
                            return ` · ${idMeta.idKind === 'PPPK' ? 'NI PPPK' : 'NIP'} ${idMeta.normalizedId}`;
                          })()}
                        </div>
                        {att.attendanceTaskRole && (
                          <div className="mt-1">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                              Tugas: {att.attendanceTaskRole}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800 dark:text-stone-200">{att.poskoName}</div>
                        <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                          {att.shift} · {att.checkInDate} ({updatedTime})
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        {isFinished || !canMutateRow ? (
                          <span className={`inline-flex items-center gap-1 text-xs font-semibold ${statusTextColor(att.dutyStatus)}`}>
                            {isFinished && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {att.dutyStatus}
                          </span>
                        ) : (
                          <select
                            aria-label={`Ubah status ${att.officerName}`}
                            disabled={isBusy}
                            value={att.dutyStatus}
                            onChange={(e) =>
                              onUpdateStatus(att, e.target.value as DutyStatus)
                            }
                            className={`px-2 py-1 text-xs font-semibold bg-white dark:bg-stone-800 border border-slate-300 dark:border-stone-700 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-600 ${statusTextColor(
                              att.dutyStatus
                            )}`}
                          >
                            {DUTY_STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        )}

                        {/* Verification Status Badge (Default: Disetujui) */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {att.verificationStatus === 'Ditolak' ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 dark:bg-red-950/70 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800">
                              <XCircle className="w-3 h-3" />
                              Ditolak
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <ShieldCheck className="w-3 h-3" />
                              Disetujui
                            </span>
                          )}
                          {isMobileAtt && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                              Mobile / Bergerak
                            </span>
                          )}
                          {isPatrolAtt && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              Patroli Koridor
                            </span>
                          )}
                          {((!att.geofenceValid && !isPatrolAtt && !isMobileAtt) ||
                            att.dutyStatus === 'Izin') && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              {att.dutyStatus === 'Izin' ? 'Perlu Cek Izin' : 'Luar Radius'}
                            </span>
                          )}
                        </div>
                        {att.verificationNote && (
                          <div className="text-[11px] text-slate-600 dark:text-stone-400 mt-1 italic line-clamp-2 max-w-[180px]">
                            “{att.verificationNote}”
                          </div>
                        )}
                        {canVerifyRow && (
                          <div className="mt-1.5">
                            {verifyingId === att.id ? (
                              <div className="p-2 bg-slate-50 dark:bg-stone-800 border border-slate-200 dark:border-stone-700 rounded-lg space-y-1.5 w-48">
                                <select
                                  aria-label="Status verifikasi absensi"
                                  value={verifyDraftStatus}
                                  onChange={(e) =>
                                    setVerifyDraftStatus(
                                      e.target.value as AttendanceVerificationStatus
                                    )
                                  }
                                  className="w-full px-2 py-1 text-[11px] font-semibold bg-white dark:bg-stone-900 border border-slate-300 dark:border-stone-700 text-slate-900 dark:text-stone-100 rounded"
                                >
                                  <option value="Disetujui">Disetujui (Default)</option>
                                  <option value="Ditolak">Ditolak</option>
                                </select>
                                <input
                                  type="text"
                                  maxLength={FIELD_LIMITS.notesMax}
                                  value={verifyDraftNote}
                                  onChange={(e) => setVerifyDraftNote(e.target.value)}
                                  placeholder="Catatan verifikasi (mis: patroli jalur)"
                                  className="w-full px-2 py-1 text-[11px] bg-white dark:bg-stone-900 border border-slate-300 dark:border-stone-700 text-slate-900 dark:text-stone-100 rounded"
                                />
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={async () => {
                                      await onVerifyAttendance!(
                                        att,
                                        verifyDraftStatus,
                                        verifyDraftNote
                                      );
                                      setVerifyingId(null);
                                    }}
                                    className="px-2 py-1 text-[10px] font-bold text-white bg-sky-700 hover:bg-sky-800 rounded cursor-pointer"
                                  >
                                    Simpan
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setVerifyingId(null)}
                                    className="px-2 py-1 text-[10px] font-medium text-slate-600 dark:text-stone-300 bg-white dark:bg-stone-900 border border-slate-300 dark:border-stone-700 rounded cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setVerifyingId(att.id);
                                  setVerifyDraftStatus(att.verificationStatus || 'Disetujui');
                                  setVerifyDraftNote(att.verificationNote || '');
                                }}
                                className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:text-sky-900 underline cursor-pointer"
                              >
                                Verifikasi / Catatan
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        {onFocusMap ? (
                          <button
                            type="button"
                            onClick={() => onFocusMap(att.lat, att.lng, att.officerName)}
                            className="text-left hover:text-sky-700 dark:hover:text-sky-400 transition-colors cursor-pointer"
                            title="Fokuskan koordinat petugas di peta"
                          >
                            <div className="font-mono tabular-nums text-xs text-slate-800 dark:text-stone-200">
                              {att.lat.toFixed(6)}, {att.lng.toFixed(6)}
                            </div>
                            <div className="text-[11px] flex items-center gap-1 mt-0.5 flex-wrap">
                              {isMobileAtt ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                  Absensi Mobile / Bergerak
                                </span>
                              ) : isPatrolAtt ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  Patroli Koridor
                                </span>
                              ) : (
                                <span
                                  className={`font-medium ${
                                    att.geofenceValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                                  }`}
                                >
                                  {formatDistance(att.distanceFromPoskoMeters)} (
                                  {att.geofenceValid ? 'Sesuai Radius' : 'Luar Radius'})
                                </span>
                              )}
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-500 dark:text-stone-400">±{Math.round(att.accuracyMeters)}m</span>
                            </div>
                            {isPatrolAtt && att.patrolCorridorName && (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate max-w-[210px] mt-0.5">
                                {att.patrolCorridorName} ({formatDistance(att.distanceFromPoskoMeters)} dr Posko)
                              </div>
                            )}
                            {movedMeters > 0 && (
                              <div className="text-[11px] text-sky-700 dark:text-sky-400 font-medium mt-0.5">
                                Pergerakan GPS: {formatDistance(movedMeters)}
                              </div>
                            )}
                          </button>
                        ) : (
                          <div className="text-left">
                            <div className="font-mono tabular-nums text-xs text-slate-800 dark:text-stone-200">
                              {att.lat.toFixed(6)}, {att.lng.toFixed(6)}
                            </div>
                            <div className="text-[11px] flex items-center gap-1 mt-0.5 flex-wrap">
                              {isMobileAtt ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                  Absensi Mobile / Bergerak
                                </span>
                              ) : isPatrolAtt ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  Patroli Koridor
                                </span>
                              ) : (
                                <span
                                  className={`font-medium ${
                                    att.geofenceValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                                  }`}
                                >
                                  {formatDistance(att.distanceFromPoskoMeters)} (
                                  {att.geofenceValid ? 'Sesuai Radius' : 'Luar Radius'})
                                </span>
                              )}
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-500 dark:text-stone-400">±{Math.round(att.accuracyMeters)}m</span>
                            </div>
                            {isPatrolAtt && att.patrolCorridorName && (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate max-w-[210px] mt-0.5">
                                {att.patrolCorridorName} ({formatDistance(att.distanceFromPoskoMeters)} dr Posko)
                              </div>
                            )}
                            {movedMeters > 0 && (
                              <div className="text-[11px] text-sky-700 dark:text-sky-400 font-medium mt-0.5">
                                Pergerakan GPS: {formatDistance(movedMeters)}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 max-w-[190px]">
                        <p className="text-xs text-slate-600 dark:text-stone-400 line-clamp-2">{att.notes || '—'}</p>
                        {att.photoDataUrl || isSafeHttpsUrl(att.driveFileUrl) ? (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            {isSafeHttpsUrl(att.driveFileUrl) ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <Cloud className="w-2.5 h-2.5" />
                                Drive OK
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                Belum di Drive
                              </span>
                            )}
                          </div>
                        ) : null}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1 flex-wrap justify-end">
                          {(() => {
                            if (isSafeHttpsUrl(att.driveFileUrl)) {
                              return (
                                <a
                                  href={att.driveFileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Buka foto di Google Drive Admin"
                                  className="px-2 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-md inline-flex items-center gap-1"
                                >
                                  <Cloud className="w-3.5 h-3.5" />
                                  <span>Drive</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              );
                            }
                            if (!isAdmin || !att.photoDataUrl) return null;
                            const driveFile = driveFileByAttendanceId.get(att.id);
                            if (driveFile) {
                              return isSafeHttpsUrl(driveFile.webViewLink) ? (
                                <a
                                  href={driveFile.webViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Buka foto di Google Drive"
                                  className="px-2 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 rounded-md inline-flex items-center gap-1"
                                >
                                  <Cloud className="w-3.5 h-3.5" />
                                  <span>Drive</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="px-2 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-md inline-flex items-center gap-1">
                                  <Cloud className="w-3.5 h-3.5" />
                                  <span>Drive</span>
                                </span>
                              );
                            }
                            if (!onUploadToDrive) return null;
                            const isUploadingDrive = uploadingDriveId === att.id;
                            return (
                              <button
                                type="button"
                                disabled={isUploadingDrive}
                                onClick={() => void onUploadToDrive(att)}
                                title="Simpan foto ke Google Drive"
                                className="px-2 py-1 text-[11px] font-semibold text-stone-700 dark:text-stone-200 hover:text-[#1C1917] bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 disabled:opacity-50 rounded-md inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CloudUpload className="w-3.5 h-3.5 text-[#E55039]" />
                                <span>{isUploadingDrive ? 'Unggah...' : 'Drive'}</span>
                              </button>
                            );
                          })()}
                          {onFocusMap && (
                            <button
                              type="button"
                              onClick={() => onFocusMap(att.lat, att.lng, att.officerName)}
                              title="Lihat di Peta"
                              className="p-1.5 text-slate-600 dark:text-stone-400 hover:text-sky-700 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-md transition-colors cursor-pointer"
                            >
                              <MapPin className="w-4 h-4" />
                            </button>
                          )}
                          {!isFinished && canMutateRow && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onRefreshGps(att)}
                              title="Perbarui Koordinat GPS"
                              className="p-1.5 text-slate-600 dark:text-stone-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                            >
                              <LocateFixed className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onDeleteAttendance(att)}
                              title="Hapus Catatan"
                              className="p-1.5 text-slate-500 dark:text-stone-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Geotag Photo Preview Modal */}
      {previewAttendance && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 rounded-xl max-w-lg w-full overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-stone-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Bukti Foto Geotag · {previewAttendance.officerName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  {previewAttendance.poskoName} · {previewAttendance.shift}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAttendance(null)}
                className="p-1.5 text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center">
              <img
                src={previewAttendance.photoDataUrl}
                alt={`Geotag ${previewAttendance.officerName}`}
                referrerPolicy="no-referrer"
                className="max-h-[60vh] w-full object-contain"
              />
            </div>
            <div className="p-4 text-xs text-slate-600 dark:text-stone-300 space-y-1.5">
              <div className="flex items-center justify-between">
                <span>Koordinat Geotag:</span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-stone-100">
                  {previewAttendance.lat.toFixed(6)}, {previewAttendance.lng.toFixed(6)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Validasi Lokasi:</span>
                {previewAttendance.validationMode === 'mobile_banten' ? (
                  <span className="font-semibold inline-flex items-center gap-1 text-sky-700 dark:text-sky-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Absensi Mobile / Bergerak (Wilayah Banten)
                  </span>
                ) : previewAttendance.validationMode === 'patrol_corridor' ? (
                  <span className="font-semibold inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Patroli Koridor
                    {previewAttendance.patrolCorridorName
                      ? ` · ${previewAttendance.patrolCorridorName}`
                      : ''}
                  </span>
                ) : (
                  <span
                    className={`font-semibold inline-flex items-center gap-1 ${
                      previewAttendance.geofenceValid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {previewAttendance.geofenceValid ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5" />
                    )}
                    {formatDistance(previewAttendance.distanceFromPoskoMeters)} (
                    {previewAttendance.geofenceValid ? 'Sesuai Radius' : 'Di Luar Radius'})
                  </span>
                )}
              </div>
              {previewAttendance.attendanceTaskRole && (
                <div className="flex items-center justify-between gap-2">
                  <span>Tugas Saat Absen:</span>
                  <span className="font-semibold text-slate-900 dark:text-stone-100">
                    {previewAttendance.attendanceTaskRole}
                  </span>
                </div>
              )}
              {typeof previewAttendance.distanceMovedMeters === 'number' &&
                previewAttendance.distanceMovedMeters > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span>Pergerakan Awal–Akhir:</span>
                    <span className="font-semibold text-sky-700 dark:text-sky-400">
                      {formatDistance(previewAttendance.distanceMovedMeters)}
                    </span>
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
