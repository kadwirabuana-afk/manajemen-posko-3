import React, {useEffect, useMemo, useState} from 'react';
import {
  Calendar,
  Download,
  Edit3,
  FileCode2,
  Printer,
  RotateCcw,
  X,
} from 'lucide-react';
import type {
  Operation,
  PassengerLog,
  Posko,
  ShiftScheduleConfig,
} from '../types/posko';
import {
  buildPoskoKoordinasiReportModel,
  fetchAssetAsDataUrl,
  formatNum,
  formatNumOrDash,
  formatTimeDot,
  loadKoordinasiOverrides,
  makeOverrideKey,
  renderPoskoKoordinasiStandaloneHtml,
  saveKoordinasiOverrides,
  type KoordinasiOverridesMap,
  type KoordinasiShiftFilter,
  type KoordinasiShiftOverride,
  type KoordinasiTableModel,
} from '../lib/poskoKoordinasiReport';
import {getTodayDateString} from '../lib/validation';

interface PoskoKoordinasiReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: PassengerLog[];
  poskos?: Posko[];
  operation?: Operation | null;
  shiftConfig?: ShiftScheduleConfig | null;
}

const LEFT_LOGO_PATH = '/assets/logo-kemenhub-laporan.png';
const RIGHT_LOGO_PATH = '/assets/logo-banten-laporan.jpg';

function addDaysIso(iso: string, days: number): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return iso;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function EditableNumCell({
  value,
  editing,
  fallbackText,
  onChange,
  ariaLabel,
}: {
  value: number | null;
  editing: boolean;
  fallbackText: string;
  onChange: (next: number | null) => void;
  ariaLabel: string;
}) {
  if (!editing) {
    return <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{fallbackText}</td>;
  }
  return (
    <td className="border border-[#222] p-0.5 text-right bg-amber-50/60">
      <input
        type="number"
        min={0}
        aria-label={ariaLabel}
        value={value === null ? '' : String(value)}
        onChange={(e) => {
          const raw = e.target.value.trim();
          if (raw === '') {
            onChange(null);
            return;
          }
          const num = Math.max(0, Math.round(Number(raw)));
          onChange(Number.isFinite(num) ? num : null);
        }}
        className="w-full min-w-[46px] px-1 py-0.5 text-right text-[11px] bg-white border border-amber-300 rounded-sm text-[#111] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#C23B26]"
      />
    </td>
  );
}

function KoordinasiTableView({
  table,
  editing,
  onEditCell,
}: {
  table: KoordinasiTableModel;
  editing: boolean;
  onEditCell: (
    locationId: string,
    dateIso: string,
    shiftKey: 'shift1' | 'shift2',
    field: keyof KoordinasiShiftOverride,
    next: number | null
  ) => void;
}) {
  const thCls =
    'border border-[#222] px-1.5 py-1 text-center align-middle font-bold bg-[#eef1f5] text-[#111]';
  const thNumCls =
    'border border-[#222] px-1 py-0.5 text-center align-middle text-[9px] font-normal bg-[#eef1f5] text-[#111]';
  const tdCls = 'border border-[#222] px-1.5 py-1 text-center align-middle text-[#111]';

  if (table.kind === 'ferry-pax') {
    const t = table.totals;
    return (
      <figure className="mb-5 break-inside-avoid">
        <figcaption className="text-center font-bold text-[12.5px] leading-snug mb-1.5 text-[#111]">
          <div>{table.captionLine1}</div>
          <div>{table.captionLine2}</div>
        </figcaption>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11.5px] text-[#111]">
            <thead>
              <tr>
                <th rowSpan={3} className={thCls}>NO</th>
                <th colSpan={3} className={thCls}>PERIODE WAKTU</th>
                <th colSpan={2} className={thCls}>KAPAL OPERASI</th>
                <th colSpan={3} className={thCls}>PENUMPANG</th>
              </tr>
              <tr>
                <th rowSpan={2} className={thCls}>HARI</th>
                <th rowSpan={2} className={thCls}>TANGGAL</th>
                <th rowSpan={2} className={thCls}>WAKTU (WIB)</th>
                <th rowSpan={2} className={thCls}>Ro-Ro</th>
                <th rowSpan={2} className={thCls}>Trip</th>
                <th rowSpan={2} className={thCls}>Pejalan Kaki</th>
                <th rowSpan={2} className={thCls}>Dalam Kendaraan</th>
                <th rowSpan={2} className={thCls}>Total PNP</th>
              </tr>
              <tr />
              <tr>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                  <th key={n} className={thNumCls}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.days.map((day) =>
                day.shifts.map((sh, sIdx) => (
                  <tr key={`${day.dateIso}-${sh.shiftKey}`}>
                    {sIdx === 0 && (
                      <>
                        <td rowSpan={day.shifts.length} className={tdCls}>{day.no}</td>
                        <td rowSpan={day.shifts.length} className={tdCls}>{day.dayName}</td>
                        <td rowSpan={day.shifts.length} className={`${tdCls} whitespace-nowrap`}>{day.dateDisplay}</td>
                      </>
                    )}
                    <td className={`${tdCls} whitespace-nowrap`}>{sh.timeLabel}</td>
                    <EditableNumCell
                      value={sh.roRo}
                      editing={editing}
                      fallbackText={formatNum(sh.roRo)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Ro-Ro`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'roRo', v)}
                    />
                    <EditableNumCell
                      value={sh.trip}
                      editing={editing}
                      fallbackText={formatNum(sh.trip)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Trip`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'trip', v)}
                    />
                    <EditableNumCell
                      value={sh.pejalanKaki}
                      editing={editing}
                      fallbackText={formatNum(sh.pejalanKaki)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Pejalan Kaki`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'pejalanKaki', v)}
                    />
                    <EditableNumCell
                      value={sh.dalamKendaraan}
                      editing={editing}
                      fallbackText={formatNum(sh.dalamKendaraan)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Dalam Kendaraan`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'dalamKendaraan', v)}
                    />
                    <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">
                      {formatNum(sh.totalPnp, false)}
                    </td>
                  </tr>
                ))
              )}
              <tr className="font-bold">
                <td colSpan={4} className={tdCls}>JUMLAH</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNum(t.roRo, false)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNum(t.trip, false)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNum(t.pejalanKaki, false)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNum(t.dalamKendaraan, false)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNum(t.totalPnp, false)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </figure>
    );
  }

  if (table.kind === 'ferry-veh') {
    const t = table.totals;
    return (
      <figure className="mb-5 break-inside-avoid">
        <figcaption className="text-center font-bold text-[12.5px] leading-snug mb-1.5 text-[#111]">
          <div>{table.captionLine1}</div>
          <div>{table.captionLine2}</div>
        </figcaption>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11.5px] text-[#111]">
            <thead>
              <tr>
                <th rowSpan={3} className={thCls}>NO</th>
                <th colSpan={3} className={thCls}>PERIODE WAKTU</th>
                <th colSpan={6} className={thCls}>KENDARAAN (Unit)</th>
              </tr>
              <tr>
                <th rowSpan={2} className={thCls}>HARI</th>
                <th rowSpan={2} className={thCls}>TANGGAL</th>
                <th rowSpan={2} className={thCls}>WAKTU (WIB)</th>
                <th rowSpan={2} className={thCls}>RODA-2 DAN SEJENISNYA</th>
                <th rowSpan={2} className={thCls}>Roda 4</th>
                <th rowSpan={2} className={thCls}>Bus</th>
                <th rowSpan={2} className={thCls}>Truk</th>
                <th rowSpan={2} className={thCls}>JUMLAH KEND. R4/LBH (6+7+8)</th>
                <th rowSpan={2} className={thCls}>Total Kendaraan</th>
              </tr>
              <tr />
              <tr>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <th key={n} className={thNumCls}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.days.map((day) =>
                day.shifts.map((sh, sIdx) => (
                  <tr key={`${day.dateIso}-${sh.shiftKey}`}>
                    {sIdx === 0 && (
                      <>
                        <td rowSpan={day.shifts.length} className={tdCls}>{day.no}</td>
                        <td rowSpan={day.shifts.length} className={tdCls}>{day.dayName}</td>
                        <td rowSpan={day.shifts.length} className={`${tdCls} whitespace-nowrap`}>{day.dateDisplay}</td>
                      </>
                    )}
                    <td className={`${tdCls} whitespace-nowrap`}>{sh.timeLabel}</td>
                    <EditableNumCell
                      value={sh.roda2}
                      editing={editing}
                      fallbackText={formatNumOrDash(sh.roda2)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Roda 2`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'roda2', v)}
                    />
                    <EditableNumCell
                      value={sh.roda4}
                      editing={editing}
                      fallbackText={formatNumOrDash(sh.roda4)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Roda 4`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'roda4', v)}
                    />
                    <EditableNumCell
                      value={sh.bus}
                      editing={editing}
                      fallbackText={formatNumOrDash(sh.bus)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Bus`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'bus', v)}
                    />
                    <EditableNumCell
                      value={sh.truk}
                      editing={editing}
                      fallbackText={formatNumOrDash(sh.truk)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Truk`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'truk', v)}
                    />
                    <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">
                      {formatNumOrDash(sh.totalR4Lbh)}
                    </td>
                    <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">
                      {formatNumOrDash(sh.totalKend)}
                    </td>
                  </tr>
                ))
              )}
              <tr className="font-bold">
                <td colSpan={4} className={tdCls}>JUMLAH</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.roda2)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.roda4)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.bus)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.truk)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.totalR4Lbh)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.totalKend)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </figure>
    );
  }

  if (table.kind === 'terminal' || table.kind === 'bandara') {
    const isBandara = table.kind === 'bandara';
    const t = table.totals;
    return (
      <figure className="mb-5 break-inside-avoid">
        <figcaption className="text-center font-bold text-[12.5px] leading-snug mb-1 text-[#111]">
          <div>{table.captionLine1}</div>
          <div>{table.captionLine2}</div>
        </figcaption>
        {table.unitLabel && (
          <div className="text-right text-[11px] font-medium mb-0.5 text-[#111]">
            {table.unitLabel}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11.5px] text-[#111]">
            <thead>
              <tr>
                <th rowSpan={3} className={thCls}>NO</th>
                <th colSpan={3} className={thCls}>PERIODE WAKTU</th>
                <th colSpan={4} className={thCls}>JUMLAH</th>
              </tr>
              <tr>
                <th rowSpan={2} className={thCls}>HARI</th>
                <th rowSpan={2} className={thCls}>TANGGAL</th>
                <th rowSpan={2} className={thCls}>WAKTU (WIB)</th>
                <th colSpan={2} className={thCls}>{isBandara ? 'PESAWAT' : 'BIS'}</th>
                <th colSpan={2} className={thCls}>PENUMPANG</th>
              </tr>
              <tr>
                <th className={thCls}>{isBandara ? 'DATANG' : 'BUS DATANG'}</th>
                <th className={thCls}>{isBandara ? 'BERANGKAT' : 'BIS BERANGKAT'}</th>
                <th className={thCls}>TURUN</th>
                <th className={thCls}>NAIK</th>
              </tr>
              <tr>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <th key={n} className={thNumCls}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.days.map((day) =>
                day.shifts.map((sh, sIdx) => (
                  <tr key={`${day.dateIso}-${sh.shiftKey}`}>
                    {sIdx === 0 && (
                      <>
                        <td rowSpan={day.shifts.length} className={tdCls}>{day.no}</td>
                        <td rowSpan={day.shifts.length} className={tdCls}>{day.dayName}</td>
                        <td rowSpan={day.shifts.length} className={`${tdCls} whitespace-nowrap`}>{day.dateDisplay}</td>
                      </>
                    )}
                    <td className={`${tdCls} whitespace-nowrap`}>{sh.timeLabel}</td>
                    <EditableNumCell
                      value={sh.vehIn}
                      editing={editing}
                      fallbackText={formatNum(sh.vehIn)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Datang`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'vehIn', v)}
                    />
                    <EditableNumCell
                      value={sh.vehOut}
                      editing={editing}
                      fallbackText={formatNum(sh.vehOut)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Berangkat`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'vehOut', v)}
                    />
                    <EditableNumCell
                      value={sh.paxTurun}
                      editing={editing}
                      fallbackText={formatNum(sh.paxTurun)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Turun`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'paxTurun', v)}
                    />
                    <EditableNumCell
                      value={sh.paxNaik}
                      editing={editing}
                      fallbackText={formatNum(sh.paxNaik)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Naik`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'paxNaik', v)}
                    />
                  </tr>
                ))
              )}
              <tr className="font-bold">
                <td colSpan={4} className={tdCls}>JUMLAH</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.vehIn)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.vehOut)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.paxTurun)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.paxNaik)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </figure>
    );
  }

  if (table.kind === 'stasiun') {
    const t = table.totals;
    return (
      <figure className="mb-5 break-inside-avoid">
        <figcaption className="text-center font-bold text-[12.5px] leading-snug mb-1.5 text-[#111]">
          <div>{table.captionLine1}</div>
          <div>{table.captionLine2}</div>
        </figcaption>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11.5px] text-[#111]">
            <thead>
              <tr>
                <th rowSpan={3} className={thCls}>NO</th>
                <th colSpan={3} className={thCls}>PERIODE WAKTU</th>
                <th colSpan={4} className={thCls}>JUMLAH</th>
              </tr>
              <tr>
                <th rowSpan={2} className={thCls}>HARI</th>
                <th rowSpan={2} className={thCls}>TANGGAL</th>
                <th rowSpan={2} className={thCls}>WAKTU (WIB)</th>
                <th colSpan={2} className={thCls}>{table.vehicleGroupLabel || 'KERETA API'}</th>
                <th colSpan={2} className={thCls}>PENUMPANG</th>
              </tr>
              <tr>
                <th className={thCls}>DATANG</th>
                <th className={thCls}>BERANGKAT</th>
                <th className={thCls}>NAIK</th>
                <th className={thCls}>TURUN</th>
              </tr>
              <tr>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <th key={n} className={thNumCls}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.days.map((day) =>
                day.shifts.map((sh, sIdx) => (
                  <tr key={`${day.dateIso}-${sh.shiftKey}`}>
                    {sIdx === 0 && (
                      <>
                        <td rowSpan={day.shifts.length} className={tdCls}>{day.no}</td>
                        <td rowSpan={day.shifts.length} className={tdCls}>{day.dayName}</td>
                        <td rowSpan={day.shifts.length} className={`${tdCls} whitespace-nowrap`}>{day.dateDisplay}</td>
                      </>
                    )}
                    <td className={`${tdCls} whitespace-nowrap`}>{sh.timeLabel}</td>
                    <EditableNumCell
                      value={sh.vehIn}
                      editing={editing}
                      fallbackText={formatNum(sh.vehIn)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} KA Datang`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'vehIn', v)}
                    />
                    <EditableNumCell
                      value={sh.vehOut}
                      editing={editing}
                      fallbackText={formatNum(sh.vehOut)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} KA Berangkat`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'vehOut', v)}
                    />
                    <EditableNumCell
                      value={sh.paxNaik}
                      editing={editing}
                      fallbackText={formatNum(sh.paxNaik)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Naik`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'paxNaik', v)}
                    />
                    <EditableNumCell
                      value={sh.paxTurun}
                      editing={editing}
                      fallbackText={formatNum(sh.paxTurun)}
                      ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Turun`}
                      onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'paxTurun', v)}
                    />
                  </tr>
                ))
              )}
              <tr className="font-bold">
                <td colSpan={4} className={tdCls}>JUMLAH</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.vehIn)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.vehOut)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.paxNaik)}</td>
                <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.paxTurun)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </figure>
    );
  }

  // Toll
  const t = table.totals;
  return (
    <figure className="mb-5 break-inside-avoid">
      <figcaption className="text-center font-bold text-[12.5px] leading-snug mb-1.5 text-[#111]">
        <div>{table.captionLine1}</div>
        <div>{table.captionLine2}</div>
      </figcaption>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11.5px] text-[#111]">
          <thead>
            <tr>
              <th rowSpan={2} className={thCls}>NO</th>
              <th colSpan={3} className={thCls}>PERIODE WAKTU</th>
              <th colSpan={2} className={thCls}>KENDARAAN MASUK DAN KELUAR</th>
              <th rowSpan={2} className={thCls}>JUMLAH</th>
            </tr>
            <tr>
              <th className={thCls}>HARI</th>
              <th className={thCls}>TANGGAL</th>
              <th className={thCls}>WAKTU (WIB)</th>
              <th className={thCls}>KELUAR</th>
              <th className={thCls}>MASUK</th>
            </tr>
            <tr>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <th key={n} className={thNumCls}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.days.map((day) =>
              day.shifts.map((sh, sIdx) => (
                <tr key={`${day.dateIso}-${sh.shiftKey}`}>
                  {sIdx === 0 && (
                    <>
                      <td rowSpan={day.shifts.length} className={tdCls}>{day.no}</td>
                      <td rowSpan={day.shifts.length} className={tdCls}>{day.dayName}</td>
                      <td rowSpan={day.shifts.length} className={`${tdCls} whitespace-nowrap`}>{day.dateDisplay}</td>
                    </>
                  )}
                  <td className={`${tdCls} whitespace-nowrap`}>{sh.timeLabel}</td>
                  <EditableNumCell
                    value={sh.tollOut}
                    editing={editing}
                    fallbackText={formatNum(sh.tollOut)}
                    ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Keluar`}
                    onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'tollOut', v)}
                  />
                  <EditableNumCell
                    value={sh.tollIn}
                    editing={editing}
                    fallbackText={formatNum(sh.tollIn)}
                    ariaLabel={`${table.captionLine1} ${day.dateDisplay} ${sh.shiftKey} Masuk`}
                    onChange={(v) => onEditCell(table.locationId, day.dateIso, sh.shiftKey, 'tollIn', v)}
                  />
                  <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">
                    {formatNumOrDash(sh.tollTotal)}
                  </td>
                </tr>
              ))
            )}
            <tr className="font-bold">
              <td colSpan={4} className={tdCls}>JUMLAH</td>
              <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.tollOut)}</td>
              <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.tollIn)}</td>
              <td className="border border-[#222] px-1.5 py-1 text-right tabular-nums">{formatNumOrDash(t.tollTotal)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function PoskoKoordinasiReportModal({
  isOpen,
  onClose,
  logs,
  poskos = [],
  operation,
  shiftConfig,
}: PoskoKoordinasiReportModalProps) {
  const today = getTodayDateString();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [headerDate, setHeaderDate] = useState(today);
  const [shiftFilter, setShiftFilter] = useState<KoordinasiShiftFilter>('shift1');
  const [showBothShiftRowsPerDay, setShowBothShiftRowsPerDay] = useState(true);
  const [shift1TimeRange, setShift1TimeRange] = useState('08.00 - 20.00');
  const [shift2TimeRange, setShift2TimeRange] = useState('20.00 - 08.00');
  const [editing, setEditing] = useState(false);
  const [customFootnote, setCustomFootnote] = useState(
    'Catatan : Data lalu lintas kendaraan di Gerbang Tol dilaporkan sesuai rekap shift petugas dan PT. Astra Infra Toll Road.'
  );
  const [overrides, setOverrides] = useState<KoordinasiOverridesMap>({});
  const [busyAction, setBusyAction] = useState<'html' | 'print' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setOverrides(loadKoordinasiOverrides());
    const nowToday = getTodayDateString();
    const defaultStart = nowToday;
    setStartDate(defaultStart);
    setEndDate(defaultStart);
    setHeaderDate(nowToday);
    if (shiftConfig) {
      setShift1TimeRange(
        `${formatTimeDot(shiftConfig.shift1Start)} - ${formatTimeDot(shiftConfig.shift1End)}`
      );
      setShift2TimeRange(
        `${formatTimeDot(shiftConfig.shift2Start)} - ${formatTimeDot(shiftConfig.shift2End)}`
      );
    }
  }, [isOpen, shiftConfig]);

  const model = useMemo(
    () =>
      buildPoskoKoordinasiReportModel({
        logs,
        poskos,
        operation,
        shiftConfig,
        startDate,
        endDate,
        headerDate,
        shiftFilter,
        showBothShiftRowsPerDay,
        shift1TimeRange,
        shift2TimeRange,
        overrides,
        customFootnote,
      }),
    [
      logs,
      poskos,
      operation,
      shiftConfig,
      startDate,
      endDate,
      headerDate,
      shiftFilter,
      showBothShiftRowsPerDay,
      shift1TimeRange,
      shift2TimeRange,
      overrides,
      customFootnote,
    ]
  );

  if (!isOpen) return null;

  const hasOverrides = Object.keys(overrides).length > 0;

  const applyPresetDays = (days: number) => {
    const anchor = endDate || getTodayDateString();
    setStartDate(addDaysIso(anchor, -(days - 1)));
    setEndDate(anchor);
    setHeaderDate(anchor);
  };

  const applyOperationPeriod = () => {
    if (operation?.startDate && operation?.endDate) {
      setStartDate(operation.startDate);
      setEndDate(operation.endDate);
      setHeaderDate(operation.endDate);
    } else {
      const logDates = logs.map((l) => l.logDate).filter(Boolean).sort();
      if (logDates.length > 0) {
        setStartDate(logDates[0]);
        setEndDate(logDates[logDates.length - 1]);
        setHeaderDate(logDates[logDates.length - 1]);
      }
    }
  };

  const handleEditCell = (
    locationId: string,
    dateIso: string,
    shiftKey: 'shift1' | 'shift2',
    field: keyof KoordinasiShiftOverride,
    next: number | null
  ) => {
    const key = makeOverrideKey(locationId, dateIso, shiftKey);
    setOverrides((prev) => {
      const nextMap: KoordinasiOverridesMap = {
        ...prev,
        [key]: {
          ...(prev[key] || {}),
          [field]: next,
        },
      };
      saveKoordinasiOverrides(nextMap);
      return nextMap;
    });
  };

  const handleResetOverrides = () => {
    setOverrides({});
    saveKoordinasiOverrides({});
  };

  const handleDownloadHtml = async () => {
    setBusyAction('html');
    try {
      const [leftLogoSrc, rightLogoSrc] = await Promise.all([
        fetchAssetAsDataUrl(LEFT_LOGO_PATH),
        fetchAssetAsDataUrl(RIGHT_LOGO_PATH),
      ]);
      const html = renderPoskoKoordinasiStandaloneHtml(model, {leftLogoSrc, rightLogoSrc});
      const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = model.meta.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrintPdf = async () => {
    setBusyAction('print');
    try {
      const [leftLogoSrc, rightLogoSrc] = await Promise.all([
        fetchAssetAsDataUrl(LEFT_LOGO_PATH),
        fetchAssetAsDataUrl(RIGHT_LOGO_PATH),
      ]);
      const html = renderPoskoKoordinasiStandaloneHtml(model, {leftLogoSrc, rightLogoSrc});

      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.setAttribute('aria-hidden', 'true');
      document.body.appendChild(iframe);

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (doc && iframe.contentWindow) {
        doc.open();
        doc.write(html);
        doc.close();
        window.setTimeout(() => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } finally {
            window.setTimeout(() => {
              document.body.removeChild(iframe);
            }, 1500);
          }
        }, 250);
      } else {
        document.body.removeChild(iframe);
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] bg-slate-900/65 dark:bg-black/80 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white dark:bg-[#1E1E24] border-0 sm:border sm:border-[#EADFD7] dark:sm:border-[#32323D] rounded-none sm:rounded-2xl w-full max-w-6xl h-[100dvh] sm:h-auto sm:max-h-[94vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 pb-3 pt-safe sm:py-3.5 border-b border-[#EADFD7] dark:border-[#32323D] bg-[#FAF4EB] dark:bg-[#23232B] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#2B1D18] dark:bg-[#C23B26] text-amber-300 dark:text-white flex items-center justify-center shrink-0">
              <FileCode2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#2B1D18] dark:text-stone-100 truncate">
                Laporan Harian Posko Koordinasi (Multi-Hari)
              </h2>
              <p className="text-[11px] text-[#6B574E] dark:text-stone-400 truncate">
                Format resmi Penyeberangan, Terminal, Stasiun KA &amp; Pintu Tol — siap cetak F4/PDF atau unduh HTML.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border cursor-pointer whitespace-nowrap ${
                editing
                  ? 'bg-amber-100 border-amber-400 text-amber-950'
                  : 'bg-white dark:bg-[#18181D] border-[#EADFD7] dark:border-[#3A3A47] text-[#2B1D18] dark:text-stone-100 hover:bg-stone-50 dark:hover:bg-[#2A2A35]'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editing ? 'Selesai Edit' : 'Isi / Edit Rincian'}</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleDownloadHtml()}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{busyAction === 'html' ? 'Menyiapkan...' : 'Unduh HTML'}</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handlePrintPdf()}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#2B1D18] dark:bg-[#C23B26] hover:bg-stone-800 dark:hover:bg-[#A9311E] disabled:opacity-60 rounded-xl cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{busyAction === 'print' ? 'Memproses...' : 'Cetak / PDF (F4)'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup laporan posko koordinasi"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#6B574E] dark:text-stone-400 hover:bg-white dark:hover:bg-[#2A2A35] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Multi-day & Shift Controls Toolbar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 dark:bg-[#17171D] border-b border-slate-200 dark:border-[#32323D] space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-stone-300 mr-1">
              <Calendar className="w-3.5 h-3.5 text-[#C23B26]" />
              <span>Preset Rentang:</span>
            </span>
            <button
              type="button"
              onClick={() => applyPresetDays(1)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                model.meta.dayCount === 1
                  ? 'bg-[#C23B26] text-white border-[#C23B26]'
                  : 'bg-white dark:bg-[#23232B] text-slate-700 dark:text-stone-200 border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100'
              }`}
            >
              1 Hari
            </button>
            <button
              type="button"
              onClick={() => applyPresetDays(3)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                model.meta.dayCount === 3
                  ? 'bg-[#C23B26] text-white border-[#C23B26]'
                  : 'bg-white dark:bg-[#23232B] text-slate-700 dark:text-stone-200 border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100'
              }`}
            >
              3 Hari
            </button>
            <button
              type="button"
              onClick={() => applyPresetDays(7)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg border cursor-pointer ${
                model.meta.dayCount === 7
                  ? 'bg-[#C23B26] text-white border-[#C23B26]'
                  : 'bg-white dark:bg-[#23232B] text-slate-700 dark:text-stone-200 border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100'
              }`}
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={applyOperationPeriod}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border bg-white dark:bg-[#23232B] text-slate-700 dark:text-stone-200 border-slate-300 dark:border-[#3A3A47] hover:bg-slate-100 cursor-pointer"
            >
              Seluruh Periode Operasi
            </button>

            <span className="ml-auto text-[11px] font-mono text-slate-600 dark:text-stone-300">
              Terpilih: <strong>{model.meta.dayCount} Hari</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400 mb-0.5">
                Tanggal Mulai
              </label>
              <input
                type="date"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (endDate && val > endDate) setEndDate(val);
                }}
                className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-[#23232B] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400 mb-0.5">
                Tanggal Selesai
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => {
                  const val = e.target.value;
                  setEndDate(val);
                  if (startDate && val < startDate) setStartDate(val);
                }}
                className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-[#23232B] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400 mb-0.5">
                Shift Laporan
              </label>
              <select
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value as KoordinasiShiftFilter)}
                className="w-full px-2 py-1.5 text-xs font-semibold bg-white dark:bg-[#23232B] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-900 dark:text-stone-100"
              >
                <option value="shift1">Shift I</option>
                <option value="shift2">Shift II</option>
                <option value="both">Semua Shift (I &amp; II)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400 mb-0.5">
                Jam Shift I
              </label>
              <input
                type="text"
                value={shift1TimeRange}
                onChange={(e) => setShift1TimeRange(e.target.value)}
                placeholder="08.00 - 20.00"
                className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-[#23232B] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400 mb-0.5">
                Jam Shift II
              </label>
              <input
                type="text"
                value={shift2TimeRange}
                onChange={(e) => setShift2TimeRange(e.target.value)}
                placeholder="20.00 - 08.00"
                className="w-full px-2 py-1.5 text-xs font-mono bg-white dark:bg-[#23232B] border border-slate-300 dark:border-[#3A3A47] rounded-lg text-slate-900 dark:text-stone-100"
              />
            </div>

            <div className="flex flex-col justify-end gap-1">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-stone-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showBothShiftRowsPerDay}
                  onChange={(e) => setShowBothShiftRowsPerDay(e.target.checked)}
                  className="accent-[#C23B26]"
                />
                <span>2 baris shift/hari</span>
              </label>
              {hasOverrides && (
                <button
                  type="button"
                  onClick={handleResetOverrides}
                  className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 text-[10px] font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Koreksi</span>
                </button>
              )}
            </div>
          </div>

          {editing && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-amber-900 dark:text-amber-200">
              <span>
                Mode edit aktif: klik angka pada tabel untuk mengisi rincian opsional seperti{' '}
                <strong>Ro-Ro, Trip, Roda 4, Bus, Truk</strong> (tersimpan otomatis di perangkat ini).
              </span>
            </div>
          )}
        </div>

        {/* Official White Paper Preview */}
        <div className="flex-1 overflow-auto p-3 sm:p-6 bg-[#e9ebee] dark:bg-[#101015]">
          <main className="mx-auto max-w-[900px] bg-white text-[#111] p-4 sm:p-8 shadow-md border border-slate-300 font-[Arial,Helvetica,sans-serif]">
            {/* KOP */}
            <table className="w-full border-collapse">
              <tbody>
                <tr>
                  <td className="border border-[#222] p-2 text-center align-middle w-[104px]">
                    <img
                      src={LEFT_LOGO_PATH}
                      alt="Logo Perhubungan"
                      className="h-[54px] sm:h-[72px] w-auto mx-auto object-contain"
                    />
                  </td>
                  <td className="border border-[#222] p-2 text-center align-middle text-[13px] sm:text-[16px] font-bold leading-snug text-[#111]">
                    <div>{model.meta.titleLine1}</div>
                    <div>{model.meta.titleLine2}</div>
                    <div>{model.meta.titleLine3}</div>
                  </td>
                  <td className="border border-[#222] p-2 text-center align-middle w-[104px]">
                    <img
                      src={RIGHT_LOGO_PATH}
                      alt="Logo Provinsi Banten"
                      className="h-[54px] sm:h-[72px] w-auto mx-auto object-contain"
                    />
                  </td>
                </tr>
              </tbody>
            </table>

            {/* INFO TABLE */}
            <table className="w-full border-collapse -mt-[1px] text-[12.5px] sm:text-[13.5px] text-[#111]">
              <tbody>
                <tr>
                  <td className="border border-[#222] px-2 py-1 text-left font-medium w-[30%]">
                    HARI/TANGGAL
                  </td>
                  <td className="border border-[#222] px-2 py-1 text-left">
                    {model.meta.hariTanggalLabel}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#222] px-2 py-1 text-left font-medium">SHIFT</td>
                  <td className="border border-[#222] px-2 py-1 text-left">
                    {model.meta.shiftLabel}
                  </td>
                </tr>
                <tr>
                  <td className="border border-[#222] px-2 py-1 text-left font-medium">WAKTU</td>
                  <td className="border border-[#222] px-2 py-1 text-left">
                    {model.meta.waktuLabel}
                  </td>
                </tr>
              </tbody>
            </table>

            <p className="text-[13.5px] leading-relaxed my-3 text-[#111]">
              {model.meta.introText}
            </p>

            {/* I. DATA ANGKUTAN PENYEBERANGAN */}
            <h2 className="text-[14.5px] font-bold underline mt-6 mb-2.5 text-[#111]">
              I. DATA ANGKUTAN PENYEBERANGAN
            </h2>
            {model.ferryPaxTables.map((table) => (
              <KoordinasiTableView
                key={table.id}
                table={table}
                editing={editing}
                onEditCell={handleEditCell}
              />
            ))}
            {model.ferryVehTables.map((table) => (
              <KoordinasiTableView
                key={table.id}
                table={table}
                editing={editing}
                onEditCell={handleEditCell}
              />
            ))}

            {/* II. DATA TERMINAL */}
            <h2 className="text-[14.5px] font-bold underline mt-6 mb-2.5 text-[#111]">
              II. DATA TERMINAL
            </h2>
            {model.terminalTables.map((table) => (
              <KoordinasiTableView
                key={table.id}
                table={table}
                editing={editing}
                onEditCell={handleEditCell}
              />
            ))}

            {/* III. DATA STASIUN ANGKUTAN KERETA API */}
            <h2 className="text-[14.5px] font-bold underline mt-6 mb-2.5 text-[#111]">
              III. DATA STASIUN ANGKUTAN KERETA API
            </h2>
            {model.stasiunTables.map((table) => (
              <KoordinasiTableView
                key={table.id}
                table={table}
                editing={editing}
                onEditCell={handleEditCell}
              />
            ))}

            {/* IV. DATA PINTU TOL */}
            <h2 className="text-[14.5px] font-bold underline mt-6 mb-2.5 text-[#111]">
              IV. DATA PINTU TOL
            </h2>
            <p className="text-[13px] mb-2 text-[#111]">{model.meta.tollIntroText}</p>
            {model.tollTables.map((table) => (
              <KoordinasiTableView
                key={table.id}
                table={table}
                editing={editing}
                onEditCell={handleEditCell}
              />
            ))}

            {/* V. DATA BANDARA (only when logs exist) */}
            {model.bandaraTables.length > 0 && (
              <>
                <h2 className="text-[14.5px] font-bold underline mt-6 mb-2.5 text-[#111]">
                  V. DATA BANDARA
                </h2>
                {model.bandaraTables.map((table) => (
                  <KoordinasiTableView
                    key={table.id}
                    table={table}
                    editing={editing}
                    onEditCell={handleEditCell}
                  />
                ))}
              </>
            )}

            {/* Footnote */}
            {editing ? (
              <div className="mt-4 space-y-1">
                <label className="block text-[10px] font-bold uppercase text-slate-600">
                  Catatan Kaki Laporan
                </label>
                <input
                  type="text"
                  value={customFootnote}
                  onChange={(e) => setCustomFootnote(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs italic border border-amber-300 bg-amber-50/50 rounded-sm text-[#111]"
                />
              </div>
            ) : (
              model.meta.footnote && (
                <p className="text-[12.5px] italic mt-3 text-[#111]">{model.meta.footnote}</p>
              )
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
