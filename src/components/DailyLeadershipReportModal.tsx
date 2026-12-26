import React, {useMemo, useState} from 'react';
import {Check, Copy, FileCode2, FileText, Printer, X} from 'lucide-react';
import type {
  Attendance,
  Operation,
  PassengerLog,
  Posko,
  PoskoAssignment,
} from '../types/posko';
import type {BantenTrafficSnapshot} from '../lib/bantenTraffic';
import {
  buildDailyLeadershipReportData,
  formatLeadershipWhatsAppText,
} from '../lib/leadershipReport';
import {getTodayDateString} from '../lib/validation';

interface DailyLeadershipReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  operation: Operation | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  attendances: Attendance[];
  passengerLogs: PassengerLog[];
  bantenTraffic: BantenTrafficSnapshot;
  onOpenKoordinasiReport?: () => void;
}

export function DailyLeadershipReportModal({
  isOpen,
  onClose,
  operation,
  poskos,
  assignments,
  attendances,
  passengerLogs,
  bantenTraffic,
  onOpenKoordinasiReport,
}: DailyLeadershipReportModalProps) {
  const [reportDate, setReportDate] = useState(getTodayDateString());
  const [copied, setCopied] = useState(false);

  const reportData = useMemo(
    () =>
      buildDailyLeadershipReportData({
        operation,
        poskos,
        assignments,
        attendances,
        passengerLogs,
        bantenTraffic,
        reportDate,
      }),
    [operation, poskos, assignments, attendances, passengerLogs, bantenTraffic, reportDate]
  );

  const whatsappText = useMemo(
    () => formatLeadershipWhatsAppText(reportData),
    [reportData]
  );

  if (!isOpen) return null;

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = whatsappText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-[#1E1E24] border-0 sm:border sm:border-[#EADFD7] dark:sm:border-[#32323D] rounded-none sm:rounded-2xl w-full max-w-4xl h-[100dvh] sm:h-auto sm:max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Action Header */}
        <div className="px-4 sm:px-6 pb-3.5 pt-safe sm:py-4 border-b border-[#EADFD7] dark:border-[#32323D] bg-[#FAF4EB] dark:bg-[#23232B] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#C23B26] text-white flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#2B1D18] dark:text-stone-100 truncate">
                Laporan Ringkas Harian Pimpinan
              </h2>
              <p className="text-[11px] sm:text-xs text-[#6B574E] dark:text-stone-400 truncate">
                Siap tempel ke WhatsApp pimpinan atau simpan sebagai PDF (A4).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Tanggal laporan pimpinan"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="px-2.5 py-2 text-xs font-mono bg-white dark:bg-[#18181D] border border-[#EADFD7] dark:border-[#3A3A47] rounded-xl text-[#2B1D18] dark:text-stone-100"
            />
            {onOpenKoordinasiReport && (
              <button
                type="button"
                onClick={onOpenKoordinasiReport}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#1D4E89] hover:bg-[#163D6C] rounded-xl cursor-pointer whitespace-nowrap"
              >
                <FileCode2 className="w-4 h-4" />
                Format Multi-Hari HTML
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopyWhatsApp()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Teks WhatsApp Disalin!' : 'Salin Teks WhatsApp'}
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#2B1D18] dark:bg-[#C23B26] hover:bg-stone-800 dark:hover:bg-[#A9311E] rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup laporan pimpinan"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#6B574E] dark:text-stone-400 hover:text-[#2B1D18] dark:hover:text-stone-100 hover:bg-white dark:hover:bg-[#2A2A35] rounded-xl cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Report Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-stone-50 dark:bg-[#141418]">
          <div
            id="leadership-print-report"
            className="bg-white border border-[#EADFD7] rounded-2xl p-5 sm:p-7 space-y-6 text-[#2B1D18] shadow-sm"
          >
            {/* Official Kop */}
            <div className="border-b-2 border-[#2B1D18] pb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#C23B26]">
                  Dinas Perhubungan Provinsi Banten · PoskoLalin
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-[#2B1D18] mt-0.5">
                  LAPORAN SITUASI HARIAN POSKO PENGAMANAN
                </h3>
                <div className="text-xs text-[#6B574E] mt-1">
                  Kegiatan: <strong className="text-[#2B1D18]">{reportData.operationName}</strong> (
                  {reportData.operationPeriod} · {reportData.operationStatusLabel})
                </div>
              </div>
              <div className="text-left sm:text-right text-xs text-[#6B574E]">
                <div>
                  Tanggal Data:{' '}
                  <strong className="font-mono text-[#2B1D18]">{reportData.reportDate}</strong>
                </div>
                <div className="mt-0.5">Dicetak: {reportData.generatedAtLabel}</div>
              </div>
            </div>

            {/* Section 1: KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-[#FAF4EB] border border-[#EADFD7]">
                <div className="text-[11px] font-semibold text-[#6B574E]">Posko Aktif</div>
                <div className="text-xl font-extrabold text-[#2B1D18] font-mono mt-0.5">
                  {reportData.activePoskoCount}/{reportData.totalPoskoCount}
                </div>
                <div className="text-[11px] text-[#6B574E]">
                  {reportData.posPamCount} Pos Pam · {reportData.simpulCount} Simpul
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF4EB] border border-[#EADFD7]">
                <div className="text-[11px] font-semibold text-[#6B574E]">Rasio Kehadiran</div>
                <div className="text-xl font-extrabold text-[#17692F] font-mono mt-0.5">
                  {reportData.attendanceRatioPct}%
                </div>
                <div className="text-[11px] text-[#6B574E]">
                  {reportData.presentPoskoCount}/{reportData.activePoskoCount} titik hadir ·{' '}
                  {reportData.todayAttendanceCount} absen
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF4EB] border border-[#EADFD7]">
                <div className="text-[11px] font-semibold text-[#6B574E]">Total Penumpang</div>
                <div className="text-xl font-extrabold text-[#C23B26] font-mono mt-0.5">
                  {reportData.todayTotalPassengers.toLocaleString('id-ID')}
                </div>
                <div className="text-[11px] text-[#6B574E]">
                  {reportData.deltaPassengersTotal >= 0 ? '+' : ''}
                  {reportData.deltaPassengersTotal.toLocaleString('id-ID')} vs kemarin
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF4EB] border border-[#EADFD7]">
                <div className="text-[11px] font-semibold text-[#6B574E]">Total Armada</div>
                <div className="text-xl font-extrabold text-[#2B1D18] font-mono mt-0.5">
                  {reportData.todayTotalVehicles.toLocaleString('id-ID')}
                </div>
                <div className="text-[11px] text-[#6B574E]">
                  Macet: {reportData.trafficMacetCount} · Padat: {reportData.trafficPadatCount}
                </div>
              </div>
            </div>

            {/* Section 2: Attendance & Verification Summary */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B574E]">
                1. Kesiapan & Verifikasi Absensi Petugas
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                <div className="px-3 py-2 rounded-lg border border-[#EADFD7]">
                  <span className="text-[#6B574E] block">Aktif Tugas</span>
                  <strong className="font-mono text-sm text-[#17692F]">
                    {reportData.activePresenceCount}
                  </strong>
                </div>
                <div className="px-3 py-2 rounded-lg border border-[#EADFD7]">
                  <span className="text-[#6B574E] block">Istirahat / Izin</span>
                  <strong className="font-mono text-sm text-[#2B1D18]">
                    {reportData.restCount} / {reportData.izinCount}
                  </strong>
                </div>
                <div className="px-3 py-2 rounded-lg border border-[#EADFD7]">
                  <span className="text-[#6B574E] block">Luar Radius</span>
                  <strong className="font-mono text-sm text-amber-700">
                    {reportData.outsideRadiusCount}
                  </strong>
                </div>
                <div className="px-3 py-2 rounded-lg border border-[#EADFD7]">
                  <span className="text-[#6B574E] block">Disetujui Admin</span>
                  <strong className="font-mono text-sm text-emerald-700">
                    {reportData.approvedCount}
                  </strong>
                </div>
                <div className="px-3 py-2 rounded-lg border border-[#EADFD7]">
                  <span className="text-[#6B574E] block">Ditolak Admin</span>
                  <strong className="font-mono text-sm text-red-700">
                    {reportData.rejectedCount}
                  </strong>
                </div>
              </div>

              <div className="pt-2">
                <div className="text-[11px] font-bold text-[#6B574E] mb-1.5">
                  Sebaran Penugasan Berdasarkan Peran ({reportData.assignedPersonnelCount} penugasan aktif
                  {reportData.bkoPersonnelCount > 0
                    ? ` · ${reportData.bkoPersonnelCount} Petugas BKO`
                    : ''}
                  ):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {reportData.roleBreakdown.map((item) => (
                    <div
                      key={item.role}
                      className="px-2.5 py-1.5 rounded-lg bg-[#FAF4EB] border border-[#EADFD7] flex items-center justify-between gap-2"
                    >
                      <span className="text-[#2B1D18] truncate">{item.role}</span>
                      <strong className="font-mono text-[#C23B26]">{item.count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 3: 5-Hub Passenger Table */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B574E]">
                2. Rekap Penumpang & Armada per Simpul Transportasi
              </h4>
              <div className="overflow-x-auto border border-[#EADFD7] rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#FAF4EB] text-[#6B574E]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Jenis Simpul</th>
                      <th className="px-3 py-2 font-semibold text-right">Datang</th>
                      <th className="px-3 py-2 font-semibold text-right">Berangkat</th>
                      <th className="px-3 py-2 font-semibold text-right">Total Penumpang</th>
                      <th className="px-3 py-2 font-semibold text-right">Armada</th>
                      <th className="px-3 py-2 font-semibold text-right">Selisih Kemarin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EADFD7]">
                    {reportData.hubRows.map((row) => (
                      <tr key={row.hubType}>
                        <td className="px-3 py-2 font-semibold text-[#2B1D18]">{row.hubType}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {row.arrivals.toLocaleString('id-ID')}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {row.departures.toLocaleString('id-ID')}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold">
                          {row.totalPassengers.toLocaleString('id-ID')}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {row.vehicleCount.toLocaleString('id-ID')}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-semibold ${
                            row.deltaPassengers > 0
                              ? 'text-emerald-700'
                              : row.deltaPassengers < 0
                                ? 'text-red-700'
                                : 'text-stone-500'
                          }`}
                        >
                          {row.deltaPassengers > 0 ? '+' : ''}
                          {row.deltaPassengers.toLocaleString('id-ID')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#FAF4EB] font-bold">
                    <tr>
                      <td className="px-3 py-2">TOTAL PROVINSI BANTEN</td>
                      <td className="px-3 py-2 text-right font-mono">
                        {reportData.todayArrivals.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {reportData.todayDepartures.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-[#C23B26]">
                        {reportData.todayTotalPassengers.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {reportData.todayTotalVehicles.toLocaleString('id-ID')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {reportData.deltaPassengersTotal > 0 ? '+' : ''}
                        {reportData.deltaPassengersTotal.toLocaleString('id-ID')}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Section 4: Traffic & Field Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-[#EADFD7] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B574E]">
                  3. Pantauan Arus Lalu Lintas Banten
                </h4>
                <div className="text-xs text-[#2B1D18]">
                  Lancar: <strong>{reportData.trafficLancarCount}</strong> · Padat:{' '}
                  <strong className="text-amber-700">{reportData.trafficPadatCount}</strong> ·
                  Macet: <strong className="text-red-700">{reportData.trafficMacetCount}</strong>
                </div>
                {reportData.congestedCorridors.length > 0 ? (
                  <ul className="space-y-1 text-xs text-stone-700">
                    {reportData.congestedCorridors.map((c) => (
                      <li key={c.name} className="flex items-start gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            c.level === 'Macet'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.level}
                        </span>
                        <span>
                          {c.name} (+{c.delayMinutes} mnt)
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-emerald-700">
                    Seluruh koridor arteri dan tol utama Banten terpantau lancar.
                  </p>
                )}
              </div>

              <div className="p-3.5 rounded-xl border border-[#EADFD7] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B574E]">
                  4. Catatan Lapangan Terkini
                </h4>
                {reportData.recentNotes.length > 0 ? (
                  <ul className="space-y-1.5 text-xs text-stone-700">
                    {reportData.recentNotes.map((n, idx) => (
                      <li key={`${n.timeLabel}-${idx}`}>
                        <span className="font-mono font-bold text-[#2B1D18]">[{n.timeLabel}]</span>{' '}
                        <strong>{n.poskoName}</strong> ({n.officerName}): {n.note}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-stone-500">
                    Belum ada catatan kendala atau arahan lapangan pada tanggal ini.
                  </p>
                )}
              </div>
            </div>

            {/* Section 5: WhatsApp Text Preview (Hidden on Print) */}
            <div className="print:hidden space-y-2 pt-2 border-t border-[#EADFD7]">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#6B574E]">
                Pratinjau Format Teks WhatsApp Pimpinan
              </h4>
              <pre className="p-3.5 rounded-xl bg-stone-900 text-stone-100 text-[11px] font-mono whitespace-pre-wrap leading-relaxed max-h-56 overflow-y-auto">
                {whatsappText}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
