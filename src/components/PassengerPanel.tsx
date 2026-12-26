import React, {useMemo, useState} from 'react';
import {
  Bus,
  Download,
  Edit3,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Lock,
  MapPin,
  Plane,
  Plus,
  Route,
  Search,
  ShieldAlert,
  Ship,
  Sparkles,
  Train,
  Trash2,
} from 'lucide-react';
import {
  PASSENGER_HUB_TYPES,
  type Operation,
  type PassengerHubType,
  type PassengerLog,
  type Posko,
} from '../types/posko';
import {exportPassengerLogsToCsv} from '../lib/validation';
import {PassengerDailyChart} from './PassengerDailyChart';
import {PassengerExcelReportModal} from './PassengerExcelReportModal';
import {AnimatedCardButton, ScrollWordRevealTitle} from './MotionEffects';
import type {SmartImportInputMode} from './PassengerSmartImportSection';

interface PassengerPanelProps {
  logs: PassengerLog[];
  operationName: string;
  operation?: Operation | null;
  poskos?: Posko[];
  assignedPoskos?: Posko[];
  currentUserUid: string;
  isAdmin: boolean;
  canInput?: boolean;
  isLoading: boolean;
  onAddLog: () => void;
  onOpenSmartImport?: (mode?: SmartImportInputMode) => void;
  onEditLog: (log: PassengerLog) => void;
  onDeleteLog: (log: PassengerLog) => void;
  onOpenLeadershipReport?: () => void;
  onOpenKoordinasiReport?: () => void;
}

function HubBadgeIcon({type}: {type: PassengerHubType}) {
  switch (type) {
    case 'Stasiun':
      return <Train className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />;
    case 'Terminal':
      return <Bus className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />;
    case 'Pelabuhan':
      return <Ship className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />;
    case 'Bandara':
      return <Plane className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />;
    case 'Toll':
      return <Route className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0" />;
  }
}

export function PassengerPanel({
  logs,
  operationName,
  operation,
  poskos = [],
  assignedPoskos = [],
  currentUserUid,
  isAdmin,
  canInput = false,
  isLoading,
  onAddLog,
  onOpenSmartImport,
  onEditLog,
  onDeleteLog,
  onOpenLeadershipReport,
  onOpenKoordinasiReport,
}: PassengerPanelProps) {
  const [hubFilter, setHubFilter] = useState<'ALL' | PassengerHubType>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);

  const hubSummary = useMemo(() => {
    return PASSENGER_HUB_TYPES.map((type) => {
      const items = logs.filter((l) => l.hubType === type);
      const arrivals = items.reduce((s, l) => s + l.arrivals, 0);
      const departures = items.reduce((s, l) => s + l.departures, 0);
      const total = items.reduce((s, l) => s + l.totalPassengers, 0);
      const vehicles = items.reduce((s, l) => s + l.vehicleCount, 0);
      return {type, count: items.length, arrivals, departures, total, vehicles};
    });
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (hubFilter !== 'ALL' && log.hubType !== hubFilter) return false;
      if (q) {
        const hay =
          `${log.hubName} ${log.hubType} ${log.reporterName} ${log.logDate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, hubFilter, searchQuery]);

  const assignedIdSet = useMemo(
    () => new Set(assignedPoskos.map((p) => p.id)),
    [assignedPoskos]
  );

  return (
    <div className="space-y-5">
      {!isAdmin && canInput && (
        assignedPoskos.length > 0 ? (
          <section className="p-3.5 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 rounded-xl flex items-start gap-2.5 text-xs text-sky-900 dark:text-sky-200">
            <MapPin className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Lokasi Penugasan Anda: </span>
              <span>
                {assignedPoskos.map((p) => `${p.name} (${p.type})`).join(', ')}.
              </span>{' '}
              <span className="text-sky-700 dark:text-sky-300">
                Pengisian data hanya dapat dilakukan di lokasi penugasan tersebut.
              </span>
            </div>
          </section>
        ) : (
          <section className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Lokasi Penugasan Belum Ditetapkan Admin. </span>
              <span>
                Anda belum dapat mengisi data penumpang sampai Admin Posko menetapkan nama/NIP Anda
                pada lokasi Pos/Simpul penugasan.
              </span>
            </div>
          </section>
        )
      )}

      {/* 5-Hub Breakdown Cards: Stasiun, Terminal, Pelabuhan, Bandara, Toll */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {hubSummary.map((hub, idx) => {
          const isSelected = hubFilter === hub.type;
          const leftLabel =
            hub.type === 'Toll'
              ? 'Keluar'
              : hub.type === 'Pelabuhan'
                ? 'Pejalan Kaki'
                : hub.type === 'Stasiun'
                  ? 'Turun'
                  : 'Turun';
          const rightLabel =
            hub.type === 'Toll'
              ? 'Masuk'
              : hub.type === 'Pelabuhan'
                ? 'Dlm Kend.'
                : hub.type === 'Stasiun'
                  ? 'Naik'
                  : 'Naik';

          return (
            <AnimatedCardButton
              key={hub.type}
              index={idx}
              type="button"
              onClick={() => setHubFilter(isSelected ? 'ALL' : hub.type)}
              className={`text-left bg-white dark:bg-[#1E1E24] border rounded-xl p-4 transition-colors space-y-2 cursor-pointer ${
                isSelected
                  ? 'border-sky-700 dark:border-sky-500 ring-1 ring-sky-700 dark:ring-sky-500 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <HubBadgeIcon type={hub.type} />
                  {hub.type}
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {hub.count} laporan
                </span>
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {hub.total.toLocaleString('id-ID')}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">{leftLabel}</span>
                  <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {hub.arrivals.toLocaleString('id-ID')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[11px]">{rightLabel}</span>
                  <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                    {hub.departures.toLocaleString('id-ID')}
                  </span>
                </div>
              </div>
            </AnimatedCardButton>
          );
        })}
      </section>

      {/* Daily Passenger Chart per Reporting Point */}
      <PassengerDailyChart logs={filteredLogs} />

      {/* Passenger Logs Table */}
      <section className="bg-white dark:bg-[#1E1E24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <ScrollWordRevealTitle
              as="h2"
              text="Data Jumlah Penumpang Harian (Terminal, Bandara, Pelabuhan, Toll & Stasiun)"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pantauan real-time pergerakan penumpang &amp; kendaraan harian (diisi oleh Pengolah Data
              serta petugas yang ditugaskan di Terminal, Stasiun, Pelabuhan, atau Toll).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsExcelModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Rekap & Cetak Format Excel (.xlsx)
            </button>
            {onOpenKoordinasiReport && (
              <button
                type="button"
                onClick={onOpenKoordinasiReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#1D4E89] hover:bg-[#163D6C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Laporan Posko Koordinasi (Multi-Hari)
              </button>
            )}
            {isAdmin && onOpenLeadershipReport && (
              <button
                type="button"
                onClick={onOpenLeadershipReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#C23B26] hover:bg-[#A9311E] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Laporan Pimpinan (PDF/WA)
              </button>
            )}
            <button
              type="button"
              onClick={() => exportPassengerLogsToCsv(filteredLogs, operationName)}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#24242C] hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor CSV ({filteredLogs.length})
            </button>
            {canInput && (
              <>
                {onOpenSmartImport && (
                  <button
                    type="button"
                    disabled={!isAdmin && assignedPoskos.length === 0}
                    title={
                      !isAdmin && assignedPoskos.length === 0
                        ? 'Lokasi penugasan belum ditetapkan oleh Admin Posko'
                        : 'Isi data otomatis dari File (Excel/PDF/DOCX/CSV), Screenshot, atau Copy-Paste Teks'
                    }
                    onClick={() => onOpenSmartImport('file')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/70 border border-sky-200 dark:border-sky-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Impor File / Screenshot / Teks
                  </button>
                )}
                <button
                  type="button"
                  disabled={!isAdmin && assignedPoskos.length === 0}
                  title={
                    !isAdmin && assignedPoskos.length === 0
                      ? 'Lokasi penugasan belum ditetapkan oleh Admin Posko'
                      : 'Input data penumpang di lokasi penugasan'
                  }
                  onClick={onAddLog}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {!isAdmin && assignedPoskos.length === 0 ? (
                    <Lock className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Input Data Penumpang
                </button>
              </>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#16161B] flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama simpul atau petugas pengambil data..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <select
            aria-label="Filter Simpul Transportasi"
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value as 'ALL' | PassengerHubType)}
            className="px-3 py-2 text-sm bg-white dark:bg-[#24242C] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-lg"
          >
            <option value="ALL">Semua Simpul (5 Moda)</option>
            {PASSENGER_HUB_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 bg-slate-100 dark:bg-slate-800 rounded" />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Belum ada data penumpang harian tercatat
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Petugas data penumpang atau Admin dapat mencatat jumlah penumpang Stasiun, Terminal,
              Pelabuhan, Bandara, atau Toll melalui tombol Input Data Penumpang.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16161B] text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-4">Tanggal & Shift</th>
                  <th className="py-2.5 px-3">Simpul Transportasi</th>
                  <th className="py-2.5 px-3 text-right">Turun / Keluar / PK</th>
                  <th className="py-2.5 px-3 text-right">Naik / Masuk / Dlm Kend.</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-3 text-right">Armada / R2-R4</th>
                  <th className="py-2.5 px-3">Petugas Pengambil Data</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredLogs.map((log) => {
                  const canEdit =
                    isAdmin ||
                    (canInput &&
                      log.recordedByUid === currentUserUid &&
                      assignedIdSet.has(log.poskoId));
                  const canDelete = isAdmin || (canInput && log.recordedByUid === currentUserUid);
                  const hasSplitVeh =
                    log.vehiclesIn !== undefined || log.vehiclesOut !== undefined;
                  const hasAsdpVeh =
                    log.asdpRoda2 !== undefined || log.asdpRoda4 !== undefined;

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                          {log.logDate}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{log.shift}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                          <HubBadgeIcon type={log.hubType} />
                          <span>{log.hubName}</span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{log.hubType}</div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                        {log.arrivals.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400 font-medium">
                        {log.departures.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                        {log.totalPassengers.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <div>{log.vehicleCount.toLocaleString('id-ID')}</div>
                        {log.hubType === 'Pelabuhan' && hasAsdpVeh && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            R2: {(log.asdpRoda2 ?? 0).toLocaleString('id-ID')} · R≥4:{' '}
                            {(log.asdpRoda4 ?? 0).toLocaleString('id-ID')}
                          </div>
                        )}
                        {(log.hubType === 'Terminal' ||
                          log.hubType === 'Stasiun' ||
                          log.hubType === 'Bandara') &&
                          hasSplitVeh && (
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">
                              Dtg: {(log.vehiclesIn ?? 0).toLocaleString('id-ID')} · Brkt:{' '}
                              {(log.vehiclesOut ?? 0).toLocaleString('id-ID')}
                            </div>
                          )}
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-slate-900 dark:text-slate-100 font-medium">
                          {log.reporterName}
                        </div>
                        {log.notes && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 max-w-[180px]">
                            {log.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onEditLog(log)}
                              title="Koreksi / ubah data penumpang"
                              aria-label="Koreksi data penumpang"
                              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-md cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteLog(log)}
                              title="Hapus data penumpang"
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          {!canEdit && !canDelete && (
                            <span className="text-xs text-slate-400 dark:text-slate-600">—</span>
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

      <PassengerExcelReportModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        logs={logs}
        operation={operation}
        poskos={poskos}
        initialHubType={hubFilter === 'ALL' ? undefined : hubFilter}
      />
    </div>
  );
}

