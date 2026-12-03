# Panduan Deploy ke Firebase Hosting — PoskoLalin Dishub Banten

Konfigurasi `firebase.json` dan `.firebaserc` sudah disiapkan di proyek ini, mengarah ke output build Vite (`dist/`) serta database Firestore proyek **`gen-lang-client-0225998041`**.

Peta aplikasi ini memakai **Leaflet + OpenStreetMap/CARTO** (gratis penuh) serta lapisan kemacetan jalan *real-time* menggunakan **TomTom Traffic API gratis tanpa kartu kredit**.

> **Penting:** Jangan jalankan `firebase init` ulang dari awal karena berisiko menimpa `firestore.rules` atau mengubah target database bernama (`ai-studio-poskolalindishub-63c316ec-1493-48dc-901c-b25b728bec4b`).

---

## 1. Persiapan di Komputer Lokal

1. Unduh / *export* proyek ini ke komputer Anda, lalu buka terminal di folder utama proyek.
2. Pastikan sudah terpasang **Node.js** (v20+) dan **Firebase CLI**:
   ```bash
   npm install -g firebase-tools
   ```
3. Login ke akun Google yang memiliki akses ke project Firebase (`kadwirabuana@gmail.com` atau akun pengelola project):
   ```bash
   firebase login
   ```
4. Pasang dependensi proyek:
   ```bash
   npm install
   ```

---

## 2. Buat API Key TomTom Gratis (Tanpa Kartu Kredit) & Isi `.env`

1. Buka **[https://developer.tomtom.com/](https://developer.tomtom.com/)** lalu daftar/login gratis (bisa pakai akun Google — **tidak perlu kartu kredit**).
2. Di dashboard developer TomTom, buat atau salin **API Key** proyek Anda (pastikan akses **Traffic API** & **Routing API** aktif—secara bawaan sudah aktif pada key baru).
3. Buat file bernama **`.env`** di **folder paling luar proyek** (sejajar dengan `package.json`, `vite.config.ts`, dan `firebase.json`):
   ```env
   VITE_TOMTOM_API_KEY="MASUKKAN_API_KEY_TOMTOM_ANDA"
   ```
   *(Jika kuota gratis harian TomTom habis, lapisan kemacetan otomatis berhenti sementara tanpa pernah menagih biaya, sementara peta dasar Leaflet & laporan posko tetap tampil normal).*

---

## 3. Build & Deploy ke Firebase Hosting

1. Build aplikasi produksi ke folder `dist/`:
   ```bash
   npm run build
   ```
2. Deploy aplikasi web ke Firebase Hosting (di PowerShell pakai tanda kutip `"hosting"`):
   ```bash
   firebase deploy --only "hosting"
   ```
   *(Jika sekaligus ingin memperbarui aturan keamanan Firestore dari lokal, jalankan `firebase deploy` — file `firebase.json` sudah mengarah ke database bernama yang benar).*

Setelah selesai, Firebase CLI akan menampilkan URL aktif:
- `https://gen-lang-client-0225998041.web.app`
- `https://gen-lang-client-0225998041.firebaseapp.com`

---

## 4. Konfigurasi Wajib Setelah Deploy (Auth & Google Drive)

Agar Login Google dan sinkronisasi Google Drive berjalan di domain `.web.app`:

1. **Firebase Authentication → Settings → Authorized domains**
   Pastikan domain berikut terdaftar:
   - `gen-lang-client-0225998041.web.app`
   - `gen-lang-client-0225998041.firebaseapp.com`
2. **Google Cloud Console → OAuth 2.0 Client ID (Sinkronisasi Google Drive Admin)**
   Pada OAuth Client (`655114888149-...`), tambahkan URL Hosting di **Authorized JavaScript origins**:
   - `https://gen-lang-client-0225998041.web.app`

---

## 5. Cek Keamanan Sebelum Dipakai Publik

Sebelum membagikan link produksi secara luas, tinjau kembali `firestore.rules` di Firebase Console dan aktifkan pembatasan domain (*Domain Whitelisting*) pada API Key TomTom di dashboard TomTom Developer Portal agar kuota harian key Anda hanya terpakai oleh domain resmi Anda.
