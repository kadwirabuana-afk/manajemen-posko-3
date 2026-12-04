# Panduan Membuat File APK Android — PoskoLalin Dishub Banten

Proyek ini sudah disiapkan untuk dua jalur pembuatan `.apk` Android:

## Jalur A: PWABuilder (Paling Praktis, Tanpa Android Studio)
Aplikasi sudah dilengkapi **PWA Manifest**, **Service Worker**, serta ikon Android (`192x192`, `512x512`, `maskable`).

1. Gunakan URL **Firebase Hosting** aktif Anda:
   `https://gen-lang-client-0225998041.web.app/`
   *(Pastikan Anda sudah `npm run build && firebase deploy --only hosting` dengan `.env` berisi `VITE_TOMTOM_API_KEY` terlebih dahulu).*
2. Buka **https://www.pwabuilder.com** dan tempel URL tersebut.
3. Pilih **Package for Stores** → **Android** → **Generate Package** untuk mengunduh paket **APK** (Trusted Web Activity).
4. Kelebihan: Login Google (`Firebase Auth`), peta Leaflet + TomTom Traffic, kamera geotag 50m/100m, dan GPS bekerja penuh layaknya Chrome Android.

---

## Jalur B: Capacitor + Android Studio (Build Lokal dari Folder `android/`)
Proyek native Android sudah dibuat di folder `android/` lengkap dengan izin `CAMERA`, `ACCESS_FINE_LOCATION`, dan `ACCESS_COARSE_LOCATION`.

1. Unduh / *export* seluruh folder proyek terbaru ini ke komputer Anda.
2. Pastikan sudah terpasang **Node.js**, **Java JDK 21** (atau 17+), dan **Android Studio** (dengan Android SDK), serta file **`.env`** di folder root proyek berisi `VITE_TOMTOM_API_KEY`.
3. Jalankan perintah di terminal root proyek:
   ```bash
   npm install
   npm run cap:sync
   ```
4. Untuk langsung menghasilkan file **APK Debug** lewat terminal:
   ```bash
   cd android
   ./gradlew assembleDebug
   ```
   *(Di Windows PowerShell gunakan `.\gradlew.bat assembleDebug`)*
5. File APK akan tersimpan di:
   `android/app/build/outputs/apk/debug/app-debug.apk`
6. Atau buka di Android Studio untuk build APK Release bertanda tangan:
   ```bash
   npm run cap:open
   ```
   Lalu pilih menu **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

> **Catatan Firebase Auth pada APK Capacitor & PWA:**
> 1. APK Capacitor sudah dilengkapi login Google *native* Android (`@capgo/capacitor-social-login` + `signInWithCredential`).
> 2. Pastikan aplikasi Android sudah terdaftar di **Firebase Console → Project Settings (`gen-lang-client-0225998041`) → Your apps → Add app → Android** dengan:
>    - **Android package name**: `id.go.bantenprov.dishub.poskolalin`
>    - **SHA-1**: `CE:43:46:65:13:C1:5F:D8:1A:09:DD:06:D6:1F:D9:04:B3:9E:7D:07`
>    - **SHA-256**: `CE:DC:F9:5E:18:16:9B:08:ED:29:AC:BE:57:68:C0:E2:0A:DD:0F:C2:5A:0F:AB:33:8B:90:34:7D:73:8B:C2:85`
>    *(Opsional: unduh `google-services.json` dari project `gen-lang-client-0225998041` ke `android/app/google-services.json`)*
> 3. Setelah *export* proyek terbaru, jalankan `npm install`, `npm run cap:sync`, lalu di folder `android` jalankan `.\gradlew.bat assembleDebug`.


