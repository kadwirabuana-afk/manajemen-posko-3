import {
  ACTIVITY_TASK_ROLES,
  PASSENGER_HUB_TYPES,
  isPassengerLocationType,
  type ActivityTaskRole,
  type Attendance,
  type Operation,
  type PassengerHubType,
  type PassengerLog,
  type Posko,
  type PoskoAssignment,
} from '../types/posko';
import type {BantenTrafficSnapshot} from './bantenTraffic';
import {
  computeLalinStatusRecap,
  extractTollVehicleTotal,
} from './operationalSummary';
import {
  getAssignmentRoles,
  getTodayDateString,
  getYesterdayDateString,
  isActivePresenceStatus,
  isBkoAssignment,
} from './validation';

export interface HubSummaryRow {
  hubType: PassengerHubType;
  arrivals: number;
  departures: number;
  totalPassengers: number;
  vehicleCount: number;
  yesterdayPassengers: number;
  deltaPassengers: number;
}

export interface DailyLeadershipReportData {
  reportDate: string;
  yesterdayDate: string;
  generatedAtLabel: string;
  operationName: string;
  operationPeriod: string;
  operationStatusLabel: string;
  activePoskoCount: number;
  totalPoskoCount: number;
  posPamCount: number;
  simpulCount: number;
  presentPoskoCount: number;
  attendanceRatioPct: number;
  todayAttendanceCount: number;
  activePresenceCount: number;
  restCount: number;
  izinCount: number;
  outsideRadiusCount: number;
  approvedCount: number;
  rejectedCount: number;
  assignedPersonnelCount: number;
  bkoPersonnelCount: number;
  multiRolePersonnelCount: number;
  roleBreakdown: Array<{role: ActivityTaskRole; count: number}>;
  hubRows: HubSummaryRow[];
  todayArrivals: number;
  todayDepartures: number;
  todayTotalPassengers: number;
  todayTotalVehicles: number;
  yesterdayTotalPassengers: number;
  deltaPassengersTotal: number;
  trafficLancarCount: number;
  trafficPadatCount: number;
  trafficMacetCount: number;
  congestedCorridors: Array<{name: string; level: string; delayMinutes: number}>;
  recentNotes: Array<{
    timeLabel: string;
    officerName: string;
    poskoName: string;
    note: string;
    verificationStatus: string;
  }>;
}

function getOperationStatusLabel(status?: Operation['status']): string {
  switch (status) {
    case 'active':
      return 'Aktif Berjalan';
    case 'planned':
      return 'Terjadwal';
    case 'completed':
      return 'Selesai';
    case 'archived':
      return 'Diarsipkan';
    default:
      return 'Aktif';
  }
}

export function buildDailyLeadershipReportData(params: {
  operation: Operation | null;
  poskos: Posko[];
  assignments: PoskoAssignment[];
  attendances: Attendance[];
  passengerLogs: PassengerLog[];
  bantenTraffic: BantenTrafficSnapshot;
  reportDate?: string;
}): DailyLeadershipReportData {
  const reportDate = params.reportDate || getTodayDateString();
  const yesterdayDate = getYesterdayDateString();
  const now = new Date();
  const generatedAtLabel = `${now.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })} · ${now.toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'})} WIB`;

  const activePoskos = params.poskos.filter((p) => p.isActive);
  const posPamCount = activePoskos.filter((p) => !isPassengerLocationType(p.type)).length;
  const simpulCount = activePoskos.filter((p) => isPassengerLocationType(p.type)).length;

  const todayAttendances = params.attendances.filter((a) => a.checkInDate === reportDate);
  const presentPoskoIds = new Set(
    todayAttendances
      .filter((a) => isActivePresenceStatus(a.dutyStatus))
      .map((a) => a.poskoId)
  );
  const presentPoskoCount = activePoskos.filter((p) => presentPoskoIds.has(p.id)).length;
  const attendanceRatioPct =
    activePoskos.length > 0
      ? Math.round((presentPoskoCount / activePoskos.length) * 100)
      : 0;

  let activePresenceCount = 0;
  let restCount = 0;
  let izinCount = 0;
  let outsideRadiusCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;

  for (const att of todayAttendances) {
    if (isActivePresenceStatus(att.dutyStatus)) activePresenceCount += 1;
    if (att.dutyStatus === 'Istirahat') restCount += 1;
    if (att.dutyStatus === 'Izin') izinCount += 1;
    if (!att.geofenceValid) outsideRadiusCount += 1;
    if (att.verificationStatus === 'Ditolak') {
      rejectedCount += 1;
    } else {
      approvedCount += 1;
    }
  }

  const todayLogs = params.passengerLogs.filter((l) => l.logDate === reportDate);
  const yesterdayLogs = params.passengerLogs.filter((l) => l.logDate === yesterdayDate);

  const hubRows: HubSummaryRow[] = PASSENGER_HUB_TYPES.map((hubType) => {
    const tLogs = todayLogs.filter((l) => l.hubType === hubType);
    const yLogs = yesterdayLogs.filter((l) => l.hubType === hubType);
    const arrivals = tLogs.reduce((acc, item) => acc + item.arrivals, 0);
    const departures = tLogs.reduce((acc, item) => acc + item.departures, 0);
    const isToll = hubType === 'Toll';
    const totalPassengers = isToll
      ? 0
      : tLogs.reduce((acc, item) => acc + item.totalPassengers, 0);
    const vehicleCount = isToll
      ? tLogs.reduce((acc, item) => acc + extractTollVehicleTotal(item), 0)
      : tLogs.reduce((acc, item) => acc + item.vehicleCount, 0);
    const yesterdayPassengers = isToll
      ? 0
      : yLogs.reduce((acc, item) => acc + item.totalPassengers, 0);
    return {
      hubType,
      arrivals,
      departures,
      totalPassengers,
      vehicleCount,
      yesterdayPassengers,
      deltaPassengers: totalPassengers - yesterdayPassengers,
    };
  });

  const todayArrivals = hubRows
    .filter((r) => r.hubType !== 'Toll')
    .reduce((s, r) => s + r.arrivals, 0);
  const todayDepartures = hubRows
    .filter((r) => r.hubType !== 'Toll')
    .reduce((s, r) => s + r.departures, 0);
  const todayTotalPassengers = hubRows.reduce((s, r) => s + r.totalPassengers, 0);
  const todayTotalVehicles = hubRows.reduce((s, r) => s + r.vehicleCount, 0);
  const yesterdayTotalPassengers = hubRows.reduce((s, r) => s + r.yesterdayPassengers, 0);

  const corridors = params.bantenTraffic.corridors || [];
  const lalinRecap = computeLalinStatusRecap({
    corridors,
    loading: params.bantenTraffic.loading,
  });
  const trafficLancarCount = lalinRecap.lancar;
  const trafficPadatCount = lalinRecap.padat;
  const trafficMacetCount = lalinRecap.macet;
  const congestedCorridors = corridors
    .filter((c) => c.level === 'Macet' || c.level === 'Padat')
    .map((c) => ({name: c.name, level: c.level, delayMinutes: c.delayMinutes}));

  const recentNotes = todayAttendances
    .filter((a) => (a.notes || '').trim() || (a.verificationNote || '').trim())
    .slice(0, 6)
    .map((a) => ({
      timeLabel: a.capturedAtIso
        ? new Date(a.capturedAtIso).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '--:--',
      officerName: a.officerName,
      poskoName: a.poskoName,
      note: a.notes || a.verificationNote || '-',
      verificationStatus: a.verificationStatus || 'Disetujui',
    }));

  const activeAssignments = params.assignments.filter((a) => a.isActive);
  const roleCounter = new Map<ActivityTaskRole, number>(
    ACTIVITY_TASK_ROLES.map((role) => [role, 0])
  );
  let bkoPersonnelCount = 0;
  let multiRolePersonnelCount = 0;

  for (const asg of activeAssignments) {
    const roles = getAssignmentRoles(asg);
    if (roles.length > 1) multiRolePersonnelCount += 1;
    if (isBkoAssignment(asg)) bkoPersonnelCount += 1;
    for (const r of roles) {
      if (r === 'Pengatur Lalu Lintas') {
        roleCounter.set('Petugas Gatur Lalin', (roleCounter.get('Petugas Gatur Lalin') || 0) + 1);
      } else if (r === 'Pendataan Penumpang') {
        roleCounter.set('Pengolah Data', (roleCounter.get('Pengolah Data') || 0) + 1);
      } else if (roleCounter.has(r as ActivityTaskRole)) {
        const typedRole = r as ActivityTaskRole;
        roleCounter.set(typedRole, (roleCounter.get(typedRole) || 0) + 1);
      }
    }
  }

  const roleBreakdown = ACTIVITY_TASK_ROLES.map((role) => ({
    role,
    count: roleCounter.get(role) || 0,
  }));

  return {
    reportDate,
    yesterdayDate,
    generatedAtLabel,
    operationName: params.operation?.name || 'Operasi Pengamanan Dishub Banten',
    operationPeriod: params.operation
      ? `${params.operation.startDate} s.d. ${params.operation.endDate}`
      : '-',
    operationStatusLabel: getOperationStatusLabel(params.operation?.status),
    activePoskoCount: activePoskos.length,
    totalPoskoCount: params.poskos.length,
    posPamCount,
    simpulCount,
    presentPoskoCount,
    attendanceRatioPct,
    todayAttendanceCount: todayAttendances.length,
    activePresenceCount,
    restCount,
    izinCount,
    outsideRadiusCount,
    approvedCount,
    rejectedCount,
    assignedPersonnelCount: activeAssignments.length,
    bkoPersonnelCount,
    multiRolePersonnelCount,
    roleBreakdown,
    hubRows,
    todayArrivals,
    todayDepartures,
    todayTotalPassengers,
    todayTotalVehicles,
    yesterdayTotalPassengers,
    deltaPassengersTotal: todayTotalPassengers - yesterdayTotalPassengers,
    trafficLancarCount,
    trafficPadatCount,
    trafficMacetCount,
    congestedCorridors,
    recentNotes,
  };
}

export function formatLeadershipWhatsAppText(data: DailyLeadershipReportData): string {
  const deltaSign = data.deltaPassengersTotal >= 0 ? '+' : '';
  const activeRoleSummary = data.roleBreakdown
    .filter((item) => item.count > 0)
    .map((item) => `${item.role} (${item.count})`)
    .join(', ');
  const lines: string[] = [
    '*LAPORAN HARIAN POSKO LALIN DISHUB PROVINSI BANTEN*',
    `Tanggal: ${data.reportDate} (${data.generatedAtLabel})`,
    `Kegiatan: *${data.operationName}*`,
    `Periode: ${data.operationPeriod} (${data.operationStatusLabel})`,
    '',
    '*1. KESIAPAN POSKO & KEHADIRAN SHIFT*',
    `• Posko Aktif: ${data.activePoskoCount} titik (${data.posPamCount} Pos Pam/Jalur, ${data.simpulCount} Simpul Transportasi)`,
    `• Penugasan Personel: ${data.assignedPersonnelCount} penugasan aktif${data.bkoPersonnelCount > 0 ? ` (termasuk ${data.bkoPersonnelCount} Petugas BKO)` : ''}`,
    ...(activeRoleSummary ? [`• Sebaran Peran Kegiatan: ${activeRoleSummary}`] : []),
    `• Cakupan Kehadiran Posko: ${data.presentPoskoCount}/${data.activePoskoCount} titik (${data.attendanceRatioPct}%)`,
    `• Total Absensi Masuk Hari Ini: ${data.todayAttendanceCount} laporan (Aktif Tugas: ${data.activePresenceCount}, Istirahat: ${data.restCount}, Izin: ${data.izinCount})`,
    `• Verifikasi Absen: ${data.approvedCount} Disetujui, ${data.rejectedCount} Ditolak · Luar Radius: ${data.outsideRadiusCount}`,
    '',
    '*2. REKAP PENUMPANG & ARMADA (5 SIMPUL BANTEN)*',
    `• Total Penumpang Hari Ini: *${data.todayTotalPassengers.toLocaleString('id-ID')}* org (Datang: ${data.todayArrivals.toLocaleString('id-ID')} | Berangkat: ${data.todayDepartures.toLocaleString('id-ID')})`,
    `• Perbandingan Kemarin (${data.yesterdayDate}): ${deltaSign}${data.deltaPassengersTotal.toLocaleString('id-ID')} org`,
    `• Total Armada / Kendaraan: *${data.todayTotalVehicles.toLocaleString('id-ID')}* unit`,
  ];

  for (const row of data.hubRows) {
    if (row.hubType === 'Toll') {
      lines.push(
        `  - ${row.hubType}: ${row.vehicleCount.toLocaleString('id-ID')} kend (Masuk: ${row.departures.toLocaleString('id-ID')} | Keluar: ${row.arrivals.toLocaleString('id-ID')})`
      );
    } else {
      lines.push(
        `  - ${row.hubType}: ${row.totalPassengers.toLocaleString('id-ID')} org (${row.vehicleCount.toLocaleString('id-ID')} armada)`
      );
    }
  }

  lines.push('');
  lines.push('*3. PANTAUAN ARUS LALU LINTAS BANTEN*');
  lines.push(
    `• Status Ruas: ${data.trafficLancarCount} Lancar · ${data.trafficPadatCount} Padat · ${data.trafficMacetCount} Macet`
  );
  if (data.congestedCorridors.length > 0) {
    for (const c of data.congestedCorridors) {
      lines.push(`  - [${c.level.toUpperCase()}] ${c.name} (+${c.delayMinutes} mnt)`);
    }
  } else {
    lines.push('  - Seluruh ruas pantauan utama Banten terpantau lancar.');
  }

  if (data.recentNotes.length > 0) {
    lines.push('');
    lines.push('*4. CATATAN LAPANGAN TERKINI*');
    for (const n of data.recentNotes.slice(0, 4)) {
      lines.push(`• [${n.timeLabel}] ${n.poskoName} (${n.officerName}): ${n.note}`);
    }
  }

  lines.push('');
  lines.push('_Dikirim dari PoskoLalin Dishub Provinsi Banten_');
  return lines.join('\n');
}
