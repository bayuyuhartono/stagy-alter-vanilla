# Alter by Stagy

Hand tracking dengan vanilla TypeScript (strict), Vite, MediaPipe Tasks Vision, PixiJS 8, dan pixi-filters 6.

## Gesture filter

Normal view memakai **Night Cinematic**: exposure gelap, warna muted, shadow dingin, dan vignette halus. Di dalam kotak tersedia **Cyberpunk**, **Analog 35mm**, **Y2K Digicam**, **Negative**, **Posterize**, dan **Pixel**. Blurry dan ASCII Terminal sudah dihapus.

Buat L dengan telunjuk dan jempol kedua tangan, dengan jari mengarah ke dalam dari dua sudut diagonal. Kotak mengikuti tangan dengan smoothing 30 ms dan toleransi kehilangan gesture 200 ms. Saat telunjuk dan jempol merapat, kotak ikut mengecil sampai nol pada ambang kontak snap tanpa sisa celah. Lepas gesture untuk kembali ke background Night Cinematic. Pilihan filter berupa teks di kanan bawah. Pixel menampilkan kamera dengan blok piksel 12px di dalam kotak; background tetap Night Cinematic.

Cyberpunk, Analog, dan Digicam memakai PixiJS. Negative menerapkan inversi RGB langsung pada frame (hasil setara `effectNegative`, tanpa ketergantungan CSS `-webkit-filter` legacy); Posterize menerapkan quantization midpoint Funky langsung pada piksel dengan 4 tingkat per channel agar efeknya lebih tegas (versi asli memakai 8). Background disalin dari kamera setiap frame lalu diberi grading Night Cinematic pada layer canvas terpisah. Efek Funky memakai operasi piksel CPU; tracking tetap membaca frame kamera asli.

Library Funky disimpan di `src/vendor/funky.js` sebagai referensi dengan lisensi MIT aslinya; source legacy tidak dimuat saat runtime. Algoritme Negative dan Posterize diterapkan oleh adapter modern, dan stream dimiliki aplikasi lewat `getUserMedia`. Preview background, overlay Funky, dan overlay Pixi sama-sama mirrored dengan `object-fit: cover`.

## Ganti filter dengan jentik

Pinch telunjuk dan jempol, lalu lepaskan di depan kamera untuk mengganti filter berurutan: Cyberpunk → Analog 35mm → Y2K Digicam → Negative → Posterize → Pixel → kembali ke Cyberpunk. Dekatkan ujung telunjuk dan jempol, lalu pisahkan; tidak perlu ditahan atau dilepas ke arah tertentu. Hint “Ready to switch” muncul saat kontak terbaca. Satu frame kontak cukup, dengan jendela pelepasan 350 ms dan toleransi hilang tracking 120 ms. Ada cooldown 850 ms untuk mencegah pergantian berulang. Setelah itu bentuk dua L lagi untuk melihat filter baru; tombol filter tetap bisa dipakai.

Deteksi ini perkiraan visual dari landmark, tanpa mikrofon. Jentikan yang tertutup tangan lain atau terlalu cepat untuk frame kamera bisa terlewat. Hint bahasa Inggris menampilkan filter yang terpilih. Tes memakai urutan landmark sintetis, bukan rekaman jentikan nyata.

## Jalankan

Gunakan Node.js 22.18+ (tes mengimpor TypeScript langsung lewat dukungan bawaan Node).

```sh
npm install
npm run dev
```

Buka URL localhost dari Vite, klik **Start camera**, lalu izinkan akses webcam. Buat gesture dengan dua tangan untuk memunculkan filter. Tombol stop melepas webcam.

```sh
npm run build
npm run preview
```

## Struktur

```text
src/
  main.ts                 # bootstrap aplikasi + CSS
  app/app.ts              # lifecycle aplikasi dan frame loop
  camera/stream.ts         # permintaan dan pelepasan webcam
  tracking/
    hand-tracker.ts       # inisialisasi MediaPipe, fallback GPU → CPU
    frame-gesture.ts      # deteksi bentuk L dan kotak
    snap-gesture.ts       # deteksi pinch untuk ganti efek
    types.ts              # tipe landmark dan area kotak
  effects/
    catalog.ts            # nama dan tipe filter
    pixi-renderer.ts      # renderer Pixi dan preset GPU
    funky-renderer.ts     # background Night Cinematic dan overlay CPU
    pixel-effects.ts      # inversi Negative dan quantization Posterize
  ui/dom.ts               # akses elemen DOM dengan tipe
  styles/main.css         # tampilan dan layout empat pojok
  vendor/                 # source Funky asli, deklarasi tipe, dan lisensi MIT
archive/effects/          # shader eksperimen lama, tidak diimpor aplikasi
scripts/prepare-assets.js # salin WASM yang sesuai versi dependency
tests/                   # regresi gesture/piksel dan preview browser
```

Semua kode aplikasi aktif memakai TypeScript. JavaScript pihak ketiga di `vendor`, shader lama di `archive`, script aset, dan tes yang sudah ada dipertahankan. Import antar-modul memakai path relatif; tidak memerlukan framework UI atau alias tambahan.

```sh
npm run typecheck
npm test
npm run build
```

Build menjalankan pemeriksaan tipe sebelum Vite. `npm run typecheck` memakai TypeScript strict tanpa menghasilkan file JavaScript. Ubah daftar filter di `effects/catalog.ts`, tombolnya di `index.html`, dan preset di `effects/pixi-renderer.ts` atau `effects/funky-renderer.ts`. Konfigurasi MediaPipe ada di `tracking/hand-tracker.ts`.

Model diunduh dari Google Storage saat tracking pertama dimulai, jadi perlu koneksi internet. WASM disajikan lokal dengan versi yang sesuai package. Video diproses di browser. Kamera membutuhkan localhost atau HTTPS; buka melalui HTTP IP LAN tidak cukup.

Referensi: [MediaPipe Hand Landmarker JavaScript API](https://developers.google.com/edge/api/mediapipe/js/tasks-vision.handlandmarker).

Tes render canvas di browser: buka `/tests/filter-preview.html` saat Vite berjalan. Halaman memakai frame sintetis tanpa akses webcam dan mengecek perubahan RGB serta clipping Negative/Posterize.
# stagy-alter-vanilla
