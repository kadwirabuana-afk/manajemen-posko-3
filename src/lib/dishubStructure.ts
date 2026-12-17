import type {OrgOfficial, OrgUnitCode} from '../types/posko';

export interface OrgUnitDefinition {
  code: OrgUnitCode;
  label: string;
  sectionCode: string;
  parentUnitCode: OrgUnitCode | null;
  parentLeaderLabel: string;
  description: string;
}

export const ORG_UNIT_DEFINITIONS: OrgUnitDefinition[] = [
  {
    code: 'PIMPINAN',
    label: 'Pimpinan Dinas',
    sectionCode: 'Pimpinan',
    parentUnitCode: null,
    parentLeaderLabel: 'Pemerintah Provinsi Banten',
    description: 'Puncak hierarki Dinas Perhubungan Provinsi Banten.',
  },
  {
    code: 'FUNGSIONAL',
    label: 'Kelompok Jabatan Fungsional',
    sectionCode: 'A',
    parentUnitCode: 'PIMPINAN',
    parentLeaderLabel: 'Plt. Kepala Dinas',
    description: 'Kelompok Jabatan Fungsional langsung di bawah Plt. Kepala Dinas.',
  },
  {
    code: 'UMPEG',
    label: 'Sub Bagian Umum dan Kepegawaian',
    sectionCode: 'B',
    parentUnitCode: 'PIMPINAN',
    parentLeaderLabel: 'Sekretaris',
    description: 'Berada langsung di bawah Sekretaris Dinas.',
  },
  {
    code: 'PRASARANA',
    label: 'Bidang Prasarana dan Perlengkapan Jalan',
    sectionCode: 'C',
    parentUnitCode: 'PIMPINAN',
    parentLeaderLabel: 'Plt. Kepala Dinas',
    description: 'Bidang teknis prasarana dan perlengkapan keselamatan jalan.',
  },
  {
    code: 'LALIN',
    label: 'Bidang Lalu Lintas Jalan',
    sectionCode: 'D',
    parentUnitCode: 'PIMPINAN',
    parentLeaderLabel: 'Plt. Kepala Dinas',
    description: 'Bidang manajemen, rekayasa, dan bina keselamatan lalu lintas jalan.',
  },
  {
    code: 'ANGKUTAN',
    label: 'Bidang Angkutan dan Pengembangan Transportasi',
    sectionCode: 'E',
    parentUnitCode: 'PIMPINAN',
    parentLeaderLabel: 'Plt. Kepala Dinas',
    description: 'Bidang angkutan jalan dan pengembangan sistem transportasi.',
  },
  {
    code: 'HUBLA_UDARA_KA',
    label: 'Bidang Perhubungan Laut, Udara dan Perkeretaapian',
    sectionCode: 'F',
    parentUnitCode: 'PIMPINAN',
    parentLeaderLabel: 'Plt. Kepala Dinas',
    description: 'Bidang kepelabuhanan, ASDP, perhubungan udara, dan perkeretaapian.',
  },
  {
    code: 'UPTD',
    label: 'UPTD Pengelola Prasarana Perhubungan',
    sectionCode: 'G',
    parentUnitCode: 'PIMPINAN',
    parentLeaderLabel: 'Plt. Kepala Dinas',
    description: 'Unit Pelaksana Teknis Daerah Pengelola Prasarana Perhubungan.',
  },
];

export const ORG_UNIT_LABEL_MAP: Record<OrgUnitCode, string> = ORG_UNIT_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.code] = item.label;
    return acc;
  },
  {} as Record<OrgUnitCode, string>
);

export const VACANT_OFFICIAL_LABEL = 'Nama belum diisi';

// Master struktural tanpa NIP (aman untuk tampilan publik & picker non-admin).
// NIP disimpan terisolasi di /orgOfficials/{id}/private/nip dan hanya dimuat untuk Admin & Surat Tugas.
export const DEFAULT_DISHUB_OFFICIALS: OrgOfficial[] = [
  // PIMPINAN DINAS
  {
    id: 'plt-kepala-dinas',
    name: 'Endad Haryanto, SE., M.Si.',
    jabatan: 'Plt. Kepala Dinas',
    unit: 'Pimpinan Dinas',
    unitCode: 'PIMPINAN',
    atasanLangsung: 'Pemerintah Provinsi Banten',
    sortOrder: 10,
    isActive: true,
  },
  {
    id: 'sekretaris-dinas',
    name: 'Drs. Suska Deswiyanto',
    jabatan: 'Sekretaris',
    unit: 'Pimpinan Dinas',
    unitCode: 'PIMPINAN',
    atasanLangsung: 'Plt. Kepala Dinas',
    sortOrder: 20,
    isActive: true,
  },

  // A. Kelompok Jabatan Fungsional (di bawah Plt. Kepala Dinas)
  {
    id: 'fungsional-ahli-utama-madya',
    name: '',
    jabatan: 'Ahli Utama dan Ahli Madya',
    unit: 'Kelompok Jabatan Fungsional',
    unitCode: 'FUNGSIONAL',
    atasanLangsung: 'Plt. Kepala Dinas',
    sortOrder: 30,
    isActive: true,
  },

  // B. Sub Bagian Umum dan Kepegawaian (di bawah Sekretaris)
  {
    id: 'kasubag-umpeg',
    name: 'H. Tubagus Aan Andriawan, SE., M.Si.',
    jabatan: 'Kepala Sub Bagian Umum dan Kepegawaian',
    unit: 'Sub Bagian Umum dan Kepegawaian',
    unitCode: 'UMPEG',
    atasanLangsung: 'Sekretaris',
    sortOrder: 40,
    isActive: true,
  },
  {
    id: 'umpeg-perencana-muda',
    name: 'Teddy Hendra Pratama, S.STP., M.Si.',
    jabatan: 'Perencana Ahli Muda',
    unit: 'Sub Bagian Umum dan Kepegawaian',
    unitCode: 'UMPEG',
    atasanLangsung: 'Kepala Sub Bagian Umum dan Kepegawaian',
    sortOrder: 50,
    isActive: true,
  },
  {
    id: 'umpeg-arsiparis-pertama',
    name: 'Nurmawati, SE., M.M.',
    jabatan: 'Arsiparis Ahli Pertama',
    unit: 'Sub Bagian Umum dan Kepegawaian',
    unitCode: 'UMPEG',
    atasanLangsung: 'Kepala Sub Bagian Umum dan Kepegawaian',
    sortOrder: 60,
    isActive: true,
  },

  // C. Bidang Prasarana dan Perlengkapan Jalan (di bawah Plt. Kepala Dinas)
  {
    id: 'kabid-prasarana',
    name: '',
    jabatan: 'Kepala Bidang',
    unit: 'Bidang Prasarana dan Perlengkapan Jalan',
    unitCode: 'PRASARANA',
    atasanLangsung: 'Plt. Kepala Dinas',
    sortOrder: 70,
    isActive: true,
  },
  {
    id: 'kasi-perlengkapan-jalan',
    name: 'Rahmatullah, S.Kom.',
    jabatan: 'Kasi Perlengkapan Jalan',
    unit: 'Bidang Prasarana dan Perlengkapan Jalan',
    unitCode: 'PRASARANA',
    atasanLangsung: 'Kepala Bidang Prasarana dan Perlengkapan Jalan',
    sortOrder: 80,
    isActive: true,
  },
  {
    id: 'kasi-prasarana-jalan',
    name: 'Drs. Dani Hendra',
    jabatan: 'Kasi Prasarana Jalan',
    unit: 'Bidang Prasarana dan Perlengkapan Jalan',
    unitCode: 'PRASARANA',
    atasanLangsung: 'Kepala Bidang Prasarana dan Perlengkapan Jalan',
    sortOrder: 90,
    isActive: true,
  },
  {
    id: 'prasarana-analis-kebijakan',
    name: 'Yulius Anwar, ATD., M.T.',
    jabatan: 'Analis Kebijakan Ahli Muda',
    unit: 'Bidang Prasarana dan Perlengkapan Jalan',
    unitCode: 'PRASARANA',
    atasanLangsung: 'Kepala Bidang Prasarana dan Perlengkapan Jalan',
    sortOrder: 100,
    isActive: true,
  },

  // D. Bidang Lalu Lintas Jalan (di bawah Plt. Kepala Dinas)
  {
    id: 'kabid-lalin',
    name: 'Entis Basari Ilyas, S.Pd., M.M.',
    jabatan: 'Kepala Bidang',
    unit: 'Bidang Lalu Lintas Jalan',
    unitCode: 'LALIN',
    atasanLangsung: 'Plt. Kepala Dinas',
    sortOrder: 110,
    isActive: true,
  },
  {
    id: 'kasi-mrll',
    name: 'Ade Nuryasin, SE., M.Si.',
    jabatan: 'Kasi Manajemen dan Rekayasa Lalu Lintas',
    unit: 'Bidang Lalu Lintas Jalan',
    unitCode: 'LALIN',
    atasanLangsung: 'Kepala Bidang Lalu Lintas Jalan',
    sortOrder: 120,
    isActive: true,
  },
  {
    id: 'kasi-bina-keselamatan',
    name: 'Kholid, S.Ag., M.Si.',
    jabatan: 'Kasi Bina Keselamatan Lalu Lintas',
    unit: 'Bidang Lalu Lintas Jalan',
    unitCode: 'LALIN',
    atasanLangsung: 'Kepala Bidang Lalu Lintas Jalan',
    sortOrder: 130,
    isActive: true,
  },
  {
    id: 'lalin-analis-kebijakan',
    name: 'Imam Adi Pribadi, S.Sos., M.Si.',
    jabatan: 'Analis Kebijakan Ahli Muda',
    unit: 'Bidang Lalu Lintas Jalan',
    unitCode: 'LALIN',
    atasanLangsung: 'Kepala Bidang Lalu Lintas Jalan',
    sortOrder: 140,
    isActive: true,
  },

  // E. Bidang Angkutan dan Pengembangan Transportasi (di bawah Plt. Kepala Dinas)
  {
    id: 'kabid-angkutan',
    name: 'Verry Junanta, SE., M.Si.',
    jabatan: 'Kepala Bidang',
    unit: 'Bidang Angkutan dan Pengembangan Transportasi',
    unitCode: 'ANGKUTAN',
    atasanLangsung: 'Plt. Kepala Dinas',
    sortOrder: 150,
    isActive: true,
  },
  {
    id: 'kasi-angkutan-jalan',
    name: 'Aldi Mohamad Prinaldi, SE., M.M.',
    jabatan: 'Kasi Angkutan Jalan',
    unit: 'Bidang Angkutan dan Pengembangan Transportasi',
    unitCode: 'ANGKUTAN',
    atasanLangsung: 'Kepala Bidang Angkutan dan Pengembangan Transportasi',
    sortOrder: 160,
    isActive: true,
  },
  {
    id: 'kasi-pengembangan-transportasi',
    name: 'Erik Herlambang, ST., M.M.',
    jabatan: 'Kasi Pengembangan Transportasi',
    unit: 'Bidang Angkutan dan Pengembangan Transportasi',
    unitCode: 'ANGKUTAN',
    atasanLangsung: 'Kepala Bidang Angkutan dan Pengembangan Transportasi',
    sortOrder: 170,
    isActive: true,
  },
  {
    id: 'angkutan-pranata-komputer',
    name: '',
    jabatan: 'Pranata Komputer Ahli Muda',
    unit: 'Bidang Angkutan dan Pengembangan Transportasi',
    unitCode: 'ANGKUTAN',
    atasanLangsung: 'Kepala Bidang Angkutan dan Pengembangan Transportasi',
    sortOrder: 180,
    isActive: true,
  },

  // F. Bidang Perhubungan Laut, Udara dan Perkeretaapian (di bawah Plt. Kepala Dinas)
  {
    id: 'kabid-hubla-udara-ka',
    name: '',
    jabatan: 'Kepala Bidang',
    unit: 'Bidang Perhubungan Laut, Udara dan Perkeretaapian',
    unitCode: 'HUBLA_UDARA_KA',
    atasanLangsung: 'Plt. Kepala Dinas',
    sortOrder: 190,
    isActive: true,
  },
  {
    id: 'kasi-kepelabuhanan-asdp',
    name: 'Iman Wahyu, SE., M.Si',
    jabatan: 'Kasi Kepelabuhanan dan ASDP',
    unit: 'Bidang Perhubungan Laut, Udara dan Perkeretaapian',
    unitCode: 'HUBLA_UDARA_KA',
    atasanLangsung: 'Kepala Bidang Perhubungan Laut, Udara dan Perkeretaapian',
    sortOrder: 200,
    isActive: true,
  },
  {
    id: 'kasi-udara-perkeretaapian',
    name: 'Usep Herdiana, M.M.',
    jabatan: 'Kasi Perhubungan Udara dan Perkeretaapian',
    unit: 'Bidang Perhubungan Laut, Udara dan Perkeretaapian',
    unitCode: 'HUBLA_UDARA_KA',
    atasanLangsung: 'Kepala Bidang Perhubungan Laut, Udara dan Perkeretaapian',
    sortOrder: 210,
    isActive: true,
  },
  {
    id: 'hubla-analis-kebijakan',
    name: 'Opi Rafiun Najikh, S.Kom, M.Si',
    jabatan: 'Analis Kebijakan Ahli Muda',
    unit: 'Bidang Perhubungan Laut, Udara dan Perkeretaapian',
    unitCode: 'HUBLA_UDARA_KA',
    atasanLangsung: 'Kepala Bidang Perhubungan Laut, Udara dan Perkeretaapian',
    sortOrder: 220,
    isActive: true,
  },

  // G. UPTD Pengelola Prasarana Perhubungan (di bawah Plt. Kepala Dinas)
  {
    id: 'kepala-uptd',
    name: 'Bayu Adi Putranto, SE., M.M.',
    jabatan: 'Kepala UPTD',
    unit: 'UPTD Pengelola Prasarana Perhubungan',
    unitCode: 'UPTD',
    atasanLangsung: 'Plt. Kepala Dinas',
    sortOrder: 230,
    isActive: true,
  },
  {
    id: 'kasi-sarana-darat-uptd',
    name: '',
    jabatan: 'Kasi Sarana Perhubungan Darat dan Pengendalian Angkutan UPTD',
    unit: 'UPTD Pengelola Prasarana Perhubungan',
    unitCode: 'UPTD',
    atasanLangsung: 'Kepala UPTD Pengelola Prasarana Perhubungan',
    sortOrder: 240,
    isActive: true,
  },
  {
    id: 'kasi-prasarana-laut-udara-uptd',
    name: 'Sufriyanto Assagaf, S.E.',
    jabatan: 'Kasi Prasarana Perhubungan Laut dan Perhubungan Udara UPTD',
    unit: 'UPTD Pengelola Prasarana Perhubungan',
    unitCode: 'UPTD',
    atasanLangsung: 'Kepala UPTD Pengelola Prasarana Perhubungan',
    sortOrder: 250,
    isActive: true,
  },
  {
    id: 'kasubag-tu-uptd',
    name: 'Rahmat Gunawan, S.IP., S.Mn., M.M.',
    jabatan: 'Kasubag Tata Usaha',
    unit: 'UPTD Pengelola Prasarana Perhubungan',
    unitCode: 'UPTD',
    atasanLangsung: 'Kepala UPTD Pengelola Prasarana Perhubungan',
    sortOrder: 260,
    isActive: true,
  },
];

// NIP default resmi yang HANYA digabungkan untuk Admin & pencetakan Surat Tugas.
export const DEFAULT_DISHUB_OFFICIAL_NIPS: Record<string, string> = {
  'plt-kepala-dinas': '197304032001121003',
};

export function getOfficialDisplayName(official: Pick<OrgOfficial, 'name'>): string {
  const trimmed = String(official.name || '').trim();
  return trimmed ? trimmed : VACANT_OFFICIAL_LABEL;
}

export function getFullJabatanLabel(official: Pick<OrgOfficial, 'jabatan' | 'unit' | 'unitCode'>): string {
  const jab = String(official.jabatan || '').trim();
  if (jab === 'Kepala Bidang' && official.unit.startsWith('Bidang ')) {
    return `Kepala ${official.unit}`;
  }
  if (jab === 'Kepala UPTD' && official.unit.startsWith('UPTD ')) {
    return `Kepala ${official.unit}`;
  }
  return jab;
}

export function formatOfficialNameWithJabatan(
  official: Pick<OrgOfficial, 'name' | 'jabatan' | 'unit' | 'unitCode'>
): string {
  const displayName = getOfficialDisplayName(official);
  const fullJabatan = getFullJabatanLabel(official);
  return `${displayName} - ${fullJabatan}`;
}

export function mergeOrgOfficials(
  firestoreOfficials: OrgOfficial[],
  privateNipsById: Record<string, string>,
  includePrivateNip: boolean
): OrgOfficial[] {
  const byId = new Map<string, OrgOfficial>();

  // Selalu mulai dari baseline master bawaan jika koleksi Firestore belum di-seed lengkap
  DEFAULT_DISHUB_OFFICIALS.forEach((item) => {
    const privateNip = includePrivateNip
      ? privateNipsById[item.id] ?? DEFAULT_DISHUB_OFFICIAL_NIPS[item.id] ?? ''
      : undefined;
    byId.set(item.id, {
      ...item,
      ...(includePrivateNip ? {nip: privateNip} : {}),
    });
  });

  firestoreOfficials.forEach((docItem) => {
    const privateNip = includePrivateNip
      ? privateNipsById[docItem.id] ?? docItem.nip ?? DEFAULT_DISHUB_OFFICIAL_NIPS[docItem.id] ?? ''
      : undefined;
    byId.set(docItem.id, {
      ...docItem,
      ...(includePrivateNip ? {nip: privateNip} : {nip: undefined}),
    });
  });

  return Array.from(byId.values()).sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.jabatan.localeCompare(b.jabatan, 'id');
  });
}

export interface OrgUnitTreeGroup {
  unit: OrgUnitDefinition;
  officials: OrgOfficial[];
}

export function groupOfficialsByUnit(officials: OrgOfficial[]): OrgUnitTreeGroup[] {
  return ORG_UNIT_DEFINITIONS.map((unitDef) => ({
    unit: unitDef,
    officials: officials
      .filter((o) => o.unitCode === unitDef.code)
      .sort((a, b) => a.sortOrder - b.sortOrder),
  }));
}
