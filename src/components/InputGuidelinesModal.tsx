import React, {useState} from 'react';
import {
  BookOpen,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ClipboardList,
  CloudRain,
  MessageSquare,
  ShieldCheck,
  Train,
  X,
} from 'lucide-react';

export type InputGuideSectionId = 'all' | 'absen' | 'simpul' | 'pjl_cuaca' | 'verifikasi';

interface InputGuidelinesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: InputGuideSectionId;
  activeOperationName?: string;
}

const SECTION_TABS: Array<{id: InputGuideSectionId; label: string}> = [
  {id: 'all', label: 'Semua (A–D)'},
  {id: 'absen', label: 'A. Absen Geotag'},
  {id: 'simpul', label: 'B. Data Simpul'},
  {id: 'pjl_cuaca', label: 'C. PJL & Chat'},
  {id: 'verifikasi', label: 'D. Cek Periode'},
];

export function InputGuidelinesModal({
  isOpen,
  onClose,
  initialSection = 'all',
  activeOperationName,
}: InputGuidelinesModalProps) {
  const [selectedSection, setSelectedSection] = useState<InputGuideSectionId>(initialSection);

  React.useEffect(() => {
    if (isOpen) {
      setSelectedSection(initialSection);
    }
  }, [isOpen, initialSection]);

  if (!isOpen) return null;

  const showSection = (id: Exclude<InputGuideSectionId, 'all'>) =>
    selectedSection === 'all' || selectedSection === id;

  return (
    <div
      className="fixed inset-0 z-[1300] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pedoman-input-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] bg-white dark:bg-[#18181D] text-slate-900 dark:text-stone-100 rounded-t-3xl sm:rounded-2xl border border-[#EADFD7] dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#2B1D18] dark:bg-[#111116] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#E55039] flex items-center justify-center shrink-0 shadow-xs">
              <BookOpen className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 id="pedoman-input-title" className="text-sm sm:text-base font-bold truncate">
                Pedoman Input Data Petugas
              </h2>
              <p className="text-[11px] text-white/75 truncate">
                PoskoLalin Dishub Banten
                {activeOperationName ? ` · ${activeOperationName}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Pedoman Input"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Quick Section Tabs */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#FAF4EB] dark:bg-[#1E1E25] border-b border-[#EADFD7] dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {SECTION_TABS.map((tab) => {
            const active = selectedSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedSection(tab.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-2xs'
                    : 'bg-white dark:bg-[#24242C] text-slate-700 dark:text-stone-300 border border-[#EADFD7] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-3.5 text-xs leading-relaxed">
          {/* Section A */}
          {showSection('absen') && (
            <section className="rounded-xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/25 p-3.5 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sky-950 dark:text-sky-200 text-[13px]">
                <Camera className="w-4 h-4 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
                <span>A. Tata Cara Absen Geotag &amp; Kehadiran Pos Pam / PJL / Simpul</span>
              </div>
              <ul className="space-y-1.5 text-slate-700 dark:text-stone-300 list-disc pl-4">
                <li>
                  <strong>Aktifkan GPS &amp; Kamera Perangkat:</strong> pastikan akurasi GPS sudah
                  terkunci sebelum mengambil foto geotag.
                </li>
                <li>
                  <strong>Aturan Lokasi Tugas:</strong> petugas <em>Pos Pam</em>, <em>Posko Simpul</em>,
                  dan <em>POS PJL</em> wajib check-in di dalam radius titik posko penugasan; petugas{' '}
                  <em>Patroli / Mobilisasi</em> memakai validasi koridor wilayah Banten dengan kamera
                  langsung (tanpa unggah galeri).
                </li>
                <li>
                  <strong>Status &amp; Regu Shift:</strong> pilih shift jaga yang aktif dan status
                  kehadiran yang sesuai (<em>Hadir</em>, <em>Pengaturan Lalin</em>,{' '}
                  <em>Patroli Jalur</em>, <em>Istirahat</em>, atau <em>Izin</em>).
                </li>
                <li>
                  <strong>Pembaharuan Lokasi:</strong> bila berpindah titik tugas saat patroli, tekan{' '}
                  <em>Perbarui GPS</em> pada kartu kehadiran Anda.
                </li>
              </ul>
            </section>
          )}

          {/* Section B */}
          {showSection('simpul') && (
            <section className="rounded-xl border border-orange-200 dark:border-orange-800/70 bg-orange-50/70 dark:bg-orange-950/25 p-3.5 space-y-2">
              <div className="flex items-center gap-2 font-bold text-orange-950 dark:text-orange-200 text-[13px]">
                <ClipboardList className="w-4 h-4 text-[#E55039] dark:text-orange-400 shrink-0" />
                <span>B. Ketentuan Pengisian Data Operasional &amp; Simpul</span>
              </div>
              <ul className="space-y-1.5 text-slate-700 dark:text-stone-300 list-disc pl-4">
                <li>
                  <strong>Satuan Angka per Moda:</strong>
                  <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-stone-900/70 border border-orange-200/70 dark:border-stone-700">
                      <span className="font-bold text-slate-900 dark:text-stone-100">
                        Terminal / Stasiun / Bandara:
                      </span>{' '}
                      Penumpang <em>Turun/Datang</em> &amp; <em>Naik/Berangkat</em> (jiwa) + armada
                      bus/KA/pesawat (unit).
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-stone-900/70 border border-orange-200/70 dark:border-stone-700">
                      <span className="font-bold text-slate-900 dark:text-stone-100">
                        Pelabuhan ASDP:
                      </span>{' '}
                      Pejalan kaki + penumpang dalam kendaraan (jiwa) serta kendaraan{' '}
                      <em>Roda 2</em> &amp; <em>Roda ≥ 4</em> (unit).
                    </div>
                    <div className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-stone-900/70 border border-orange-200/70 dark:border-stone-700 sm:col-span-2">
                      <span className="font-bold text-slate-900 dark:text-stone-100">
                        Gerbang Tol (Cikupa, Serang, Merak, dll.):
                      </span>{' '}
                      Isi volume <strong>Kendaraan Masuk &amp; Keluar (unit kendaraan)</strong> —
                      sistem otomatis memisahkannya dari hitungan penumpang jiwa.
                    </div>
                  </div>
                </li>
                <li>
                  <strong>Kelengkapan Field:</strong> pilih titik simpul resmi (atau penugasan Anda),
                  pastikan tanggal, shift, angka tidak negatif, dan nama petugas penginput terisi jelas.
                </li>
                <li>
                  <strong>Isi Cepat (Impor Teks/Screenshot/File):</strong> periksa kembali pratinjau
                  hasil pembacaan otomatis agar kolom <em>Masuk/Keluar</em> dan <em>R2/R4+</em> sesuai.
                </li>
              </ul>
            </section>
          )}

          {/* Section C */}
          {showSection('pjl_cuaca') && (
            <section className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/75 dark:bg-amber-950/25 p-3.5 space-y-2">
              <div className="flex items-center gap-2 font-bold text-amber-950 dark:text-amber-200 text-[13px]">
                <Train className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>C. Laporan POS PJL, Cuaca/Gelombang &amp; Chat Posko</span>
              </div>
              <ul className="space-y-1.5 text-slate-700 dark:text-stone-300 list-disc pl-4">
                <li>
                  <strong>Pelaporan Kereta Lewat (POS PJL):</strong> saat kereta melintas atau terjadi
                  antrean di perlintasan sebidang, kirim status{' '}
                  <span className="font-semibold text-amber-800 dark:text-amber-300">
                    Kereta Lewat
                  </span>{' '}
                  di Chat Posko agar ikon segitiga kuning PJL &amp; ticker peringatan aktif.
                </li>
                <li className="flex flex-col gap-0.5">
                  <span>
                    <strong className="inline-flex items-center gap-1">
                      <CloudRain className="w-3.5 h-3.5 text-sky-600 inline" />
                      Pantauan Cuaca &amp; Gelombang Laut:
                    </strong>{' '}
                    perhatikan peringatan hujan lebat (≥ 7,5 mm) dan gelombang tinggi (&gt; 1,5 m) di
                    lintasan Merak–Bakauheni, Ciwandan, atau wisata Anyer–Carita.
                  </span>
                </li>
                <li>
                  <strong className="inline-flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5 text-emerald-600 inline" />
                    Pemilihan Status Lalin di Chat Posko:
                  </strong>{' '}
                  gunakan label resmi (<em>Lancar</em>, <em>Ramai Lancar</em>, <em>Padat</em>,{' '}
                  <em>Macet</em>, <em>Rekayasa Lalin</em>, <em>Kejadian Darurat</em>) karena setiap
                  laporan posko terbaru ikut teragregasi pada rekap <strong>Lalin Banten</strong>.
                </li>
              </ul>
            </section>
          )}

          {/* Section D */}
          {showSection('verifikasi') && (
            <section className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/75 dark:bg-emerald-950/25 p-3.5 space-y-2">
              <div className="flex items-center gap-2 font-bold text-emerald-950 dark:text-emerald-200 text-[13px]">
                <CalendarCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>D. Cek Periode, Tanggal &amp; Verifikasi Sebelum Simpan / Rekap</span>
              </div>
              <ul className="space-y-1.5 text-slate-700 dark:text-stone-300 list-disc pl-4">
                <li>
                  <strong>Cek Operasi &amp; Tanggal Aktif:</strong> pastikan nama kegiatan di bilah
                  atas (mis. <em>Gatur Lalin Harian</em>, <em>Angkutan Lebaran</em>, atau{' '}
                  <em>Nataru</em>) serta tanggal laporan (<code>YYYY-MM-DD</code>) sudah benar.
                </li>
                <li>
                  <strong>Hindari Duplikasi Input Shift:</strong> satu simpul umumnya diisi satu kali
                  per shift (Shift I atau Shift II). Gunakan tombol <em>Ubah/Edit</em> jika ingin
                  memperbaiki angka yang sudah tersimpan pada shift tersebut.
                </li>
                <li>
                  <strong>Verifikasi Sebelum Buka Rekap / Ekspor:</strong> setelah menyimpan data,
                  periksa kartu <em>Simpul Data terisi</em> dan pilih kegiatan/rentang tanggal yang
                  sama saat membuka tab <strong>Penumpang &amp; Tol</strong>, mengunduh{' '}
                  <strong>Excel (.xlsx)</strong>, atau membuat <strong>Laporan Harian Pimpinan</strong>.
                </li>
              </ul>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-[#FAF4EB] dark:bg-[#1E1E25] border-t border-[#EADFD7] dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-stone-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Pastikan data valid sebelum kirim laporan posko.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#C23B26] hover:bg-[#A9311E] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Mengerti</span>
          </button>
        </div>
      </div>
    </div>
  );
}
