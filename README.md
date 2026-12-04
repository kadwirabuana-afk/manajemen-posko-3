PoskoLalin Dishub Banten
Aplikasi manajemen posko, presensi petugas pengamanan jalur (kamera + geotag radius 50 meter), rekap personel real-time, peta lokasi posko, dan pemantauan arus NATARU (Natal & Tahun Baru) untuk Dinas Perhubungan Provinsi Banten.
Aplikasi berbahasa Indonesia, mobile-first (PWA + Android via Capacitor), warna tema `#E55039`.
Teknologi
React 19, TypeScript, Vite, Tailwind CSS 4
Firebase (Firestore, Hosting, Auth)
Capacitor (Android), vite-plugin-pwa
Leaflet / Google Maps untuk peta, ExcelJS untuk ekspor Excel
Menjalankan
```bash
bun install        # atau npm install
npm run dev        # http://localhost:3000
npm run lint       # pengecekan tipe (tsc --noEmit)
npm run build      # hasil di folder dist
```
Salin `.env.example` menjadi `.env` lalu isi sesuai kebutuhan. Panduan lengkap:
Deploy Firebase: `DEPLOY_FIREBASE.md`
Build APK Android: `BUILD_APK_ANDROID.md`
Aturan keamanan: `firestore.rules` (spesifikasi di `security_spec.md`)
Modul Data Penumpang & Kendaraan NATARU
Data dicatat per simpul, tanggal, dan shift pada koleksi `passengerLogs`. Periode NATARU: 24 Desember s.d. 1 Januari (Arus Natal 24-27 Des, Arus Tahun Baru 28 Des-1 Jan).
Satuan data (jangan dicampur)
Jenis	Satuan	Contoh
Kendaraan / angkutan	unit	bus, kereta, kendaraan gerbang tol, roda-2, roda >= 4
Penumpang / orang	jiwa	penumpang naik/turun terminal & stasiun, pejalan kaki dan penumpang dalam kendaraan ASDP
Kendaraan dan penumpang tidak boleh dijumlahkan menjadi satu total.
Pemetaan field per jenis simpul
Jenis simpul	`arrivals`	`departures`	`vehicleCount`	`totalPassengers`
Terminal	penumpang turun	penumpang naik	bus datang + bus berangkat	turun + naik
Stasiun	penumpang turun	penumpang naik	kereta datang + kereta berangkat	turun + naik
Gerbang Tol	kendaraan keluar	kendaraan masuk	keluar + masuk	0 (hanya kendaraan)
Pelabuhan (ASDP)	pejalan kaki	penumpang dalam kendaraan	roda-2 + roda >= 4	pejalan kaki + dalam kendaraan
Tambahan untuk Pelabuhan: field `direction` (`datang` atau `berangkat`). Kedatangan dan keberangkatan dicatat sebagai dua data terpisah pada shift yang sama.
Aturan pengisian
Kolom angka dimulai kosong, bukan 0. Angka 0 harus diketik bila memang tidak ada.
Tanggal laporan harus valid dan tidak boleh di masa depan.
Kombinasi kegiatan + nama simpul + tanggal + shift (+ arah untuk ASDP) hanya boleh satu data. Untuk mengubahnya, gunakan tombol edit.
Nama simpul pada pengecekan data ganda dicocokkan persis sama.
Catatan penting saat deploy
Aplikasi dan aturan Firestore harus di-deploy bersamaan. Aturan baru mengizinkan `totalPassengers = 0` untuk Gerbang Tol dan field `direction` untuk Pelabuhan. Salah satu saja menyebabkan penyimpanan data tol atau ASDP gagal.
Data gerbang tol lama masih menyimpan jumlah kendaraan di `totalPassengers`. Buka dan simpan ulang lewat tombol edit agar tercatat sebagai kendaraan, atau gunakan fungsi `splitPassengerAndVehicle` di `src/lib/passengerRules.ts` untuk menormalkan saat membaca.
Tab perbandingan NATARU 2025 vs 2026 mencocokkan nama simpul lewat alias (`src/lib/nataruComparisonData.ts`). Bila menambah simpul baru, tambahkan aliasnya.
Hal yang belum dikerjakan
Pesan sukses di `App.tsx` masih menulis "jiwa" untuk data tol.
Tab perbandingan belum menampilkan kolom masuk/keluar terpisah untuk ASDP (total tetap benar).
Jenis angkutan ASDP selain pejalan kaki, roda-2, dan roda >= 4 belum ada.
