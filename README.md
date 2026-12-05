# MediaPipe + Vite starter

Basic hand tracking dengan vanilla JavaScript, Vite, dan MediaPipe Tasks Vision.

## Jalankan

Gunakan Node.js 20.19+ atau 22.12+.

```sh
npm install
npm run dev
```

Buka URL localhost dari Vite, klik **Start camera**, lalu izinkan akses webcam. Angkat tangan supaya landmark terlihat. Mendukung sampai dua tangan dan tombol stop untuk melepas webcam.

```sh
npm run build
npm run preview
```

## Struktur

- `src/main.js`: load model, lifecycle kamera, inference, dan gambar landmark.
- `src/style.css`: kamera full screen dengan hint bahasa Inggris di kanan bawah.
- `scripts/prepare-assets.js`: salin WASM dari package terpasang ke `public/wasm` sebelum dev/build.

Mulai eksperimen dari `result.landmarks` (koordinat titik) dan `result.handedness` di `renderFrame()`. Sesuaikan `numHands` dan confidence di `loadModel()`.

Model diunduh dari Google Storage saat tracking pertama dimulai, jadi perlu koneksi internet. WASM disajikan lokal dengan versi yang sesuai package. Video diproses di browser. Kamera membutuhkan localhost atau HTTPS; buka melalui HTTP IP LAN tidak cukup.

Referensi: [MediaPipe Hand Landmarker JavaScript API](https://developers.google.com/edge/api/mediapipe/js/tasks-vision.handlandmarker).
