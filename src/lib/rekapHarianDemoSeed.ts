import {Timestamp} from 'firebase/firestore';
import type {PassengerLog} from '../types/posko';
import {
  REKAP_POS_REGISTRY,
  getWibTodayDateString,
  shiftIsoDate,
} from './rekapHarianPosConfig';

/**
 * DATA UJI COBA (Seed Terpisah)
 * ------------------------------------------------------------------------
 * Untuk menonaktifkan / menghapus data uji coba secara permanen dari aplikasi:
 * 1) Ubah `REKAP_DEMO_SEED_ENABLED` di bawah menjadi `false`, ATAU
 * 2) Hapus file `src/lib/rekapHarianDemoSeed.ts` dan hapus pemanggilannya di
 *    `src/components/RekapHarianPosPage.tsx`.
 * Selain itu, data Firestore nyata (`passengerLogs`) selalu otomatis
 * mengalahkan/menggantikan data uji coba per pos dan tanggal bila sudah tersedia.
 */
export const REKAP_DEMO_SEED_ENABLED = true;

export const REKAP_DEMO_STORAGE_KEY = 'dishub_rekap_pos_demo_seed_active';

interface DemoSeedRowSpec {
  posId: string;
  yesterdayTotal: number;
  yesterdayTimeWib: string;
  todayTotal: number | null;
  todayTimeWib: string | null;
  yesterdayR2?: number;
  yesterdayR4?: number;
  todayR2?: number;
  todayR4?: number;
}

const DEMO_SEED_SPECS: DemoSeedRowSpec[] = [
  {
    posId: 'stasiun-merak',
    yesterdayTotal: 6840,
    yesterdayTimeWib: '17:45',
    todayTotal: 7530,
    todayTimeWib: '09:10',
  },
  {
    posId: 'stasiun-serang',
    yesterdayTotal: 9120,
    yesterdayTimeWib: '20:35', // Shift II
    todayTotal: 8760,
    todayTimeWib: '09:42',
  },
  {
    posId: 'stasiun-rangkasbitung',
    yesterdayTotal: 7410,
    yesterdayTimeWib: '19:25',
    todayTotal: 8390,
    todayTimeWib: '10:15',
  },
  {
    posId: 'terminal-terpadu-merak',
    yesterdayTotal: 5230,
    yesterdayTimeWib: '22:15', // Shift II
    todayTotal: 6140,
    todayTimeWib: '11:05',
  },
  {
    posId: 'terminal-pakupatan',
    yesterdayTotal: 4860,
    yesterdayTimeWib: '18:10',
    todayTotal: 4510,
    todayTimeWib: '11:30',
  },
  {
    posId: 'terminal-kadu-agung',
    yesterdayTotal: 2140,
    yesterdayTimeWib: '21:40', // Shift II
    todayTotal: 2395,
    todayTimeWib: '12:20',
  },
  {
    posId: 'terminal-labuan',
    yesterdayTotal: 1680,
    yesterdayTimeWib: '16:50',
    todayTotal: 1590,
    todayTimeWib: '13:05',
  },
  {
    posId: 'terminal-poris-plawad',
    yesterdayTotal: 8970,
    yesterdayTimeWib: '23:00', // Shift II
    todayTotal: 9840,
    todayTimeWib: '14:10',
  },
  {
    posId: 'terminal-kadu-banen',
    yesterdayTotal: 1320,
    yesterdayTimeWib: '15:30',
    todayTotal: null, // Belum input hari ini
    todayTimeWib: null,
  },
  {
    posId: 'toll-astra-infra',
    yesterdayTotal: 42680,
    yesterdayTimeWib: '22:45', // Shift II
    todayTotal: 47350,
    todayTimeWib: '14:55',
  },
  {
    posId: 'pelabuhan-merak-asdp',
    yesterdayTotal: 19450,
    yesterdayTimeWib: '21:15', // Shift II
    todayTotal: 22180,
    todayTimeWib: '13:40',
    yesterdayR2: 1420,
    yesterdayR4: 4860,
    todayR2: 1680,
    todayR4: 5490,
  },
];

function buildWibTimestamp(dateStr: string, timeHm: string): Timestamp {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeHm.split(':').map(Number);
  // WIB = UTC+7, jadi konversi ke UTC dengan mengurangi 7 jam
  const utcMs = Date.UTC(y, m - 1, d, hh - 7, mm, 0);
  return Timestamp.fromMillis(utcMs);
}

export function isRekapDemoSeedPreferred(): boolean {
  if (!REKAP_DEMO_SEED_ENABLED) return false;
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(REKAP_DEMO_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setRekapDemoSeedPreferred(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REKAP_DEMO_STORAGE_KEY, active ? '1' : '0');
  } catch {
    // Abaikan kegagalan storage
  }
}

export function buildRekapDemoLogs(todayDate: string = getWibTodayDateString()): PassengerLog[] {
  if (!REKAP_DEMO_SEED_ENABLED) return [];
  const yesterdayDate = shiftIsoDate(todayDate, -1);
  const result: PassengerLog[] = [];

  for (const spec of DEMO_SEED_SPECS) {
    const pos = REKAP_POS_REGISTRY.find((p) => p.id === spec.posId);
    if (!pos) continue;

    const makeEntry = (
      dateStr: string,
      total: number,
      timeHm: string,
      r2?: number,
      r4?: number
    ): PassengerLog => {
      const hour = Number(timeHm.split(':')[0] || 8);
      const isShift1 = hour >= 8 && hour < 20;
      const ts = buildWibTimestamp(dateStr, timeHm);
      const halfA = Math.round(total * 0.52);
      const halfB = total - halfA;
      const isPelabuhan = pos.moda === 'Pelabuhan';

      return {
        id: `demo-rekap-${pos.id}-${dateStr}`,
        operationId: 'demo-nataru-2026-2027',
        poskoId: pos.id,
        poskoName: pos.name,
        hubType: pos.moda,
        hubName: pos.name,
        logDate: dateStr,
        shift: isShift1 ? 'Shift 1 (08.00–20.00 WIB)' : 'Shift 2 (20.00–08.00 WIB)',
        arrivals: pos.unit === 'penumpang' ? halfA : 0,
        departures: pos.unit === 'penumpang' ? halfB : 0,
        totalPassengers: pos.unit === 'penumpang' ? total : 0,
        vehicleCount: isPelabuhan ? (r2 || 0) + (r4 || 0) : pos.unit === 'kendaraan' ? total : 0,
        vehiclesIn: pos.unit === 'kendaraan' ? halfA : 0,
        vehiclesOut: pos.unit === 'kendaraan' ? halfB : 0,
        asdpRoda2: isPelabuhan ? r2 || 0 : 0,
        asdpRoda4: isPelabuhan ? r4 || 0 : 0,
        reporterName: isShift1 ? pos.shift1Officer : pos.shift2Officer,
        recordedByUid: 'demo-seed',
        isPublished: true,
        notes: 'DATA UJI COBA — Simulasi Nataru 2026/2027',
        createdAt: ts,
        updatedAt: ts,
      };
    };

    result.push(
      makeEntry(
        yesterdayDate,
        spec.yesterdayTotal,
        spec.yesterdayTimeWib,
        spec.yesterdayR2,
        spec.yesterdayR4
      )
    );
    if (spec.todayTotal !== null && spec.todayTimeWib !== null) {
      result.push(
        makeEntry(todayDate, spec.todayTotal, spec.todayTimeWib, spec.todayR2, spec.todayR4)
      );
    }
  }

  return result;
}
