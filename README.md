# MediaPipe + Vite starter

Basic hand tracking dengan vanilla JavaScript, Vite, dan MediaPipe Tasks Vision.

## Gesture filter

Pilih **Cyberpunk** atau **Anime** lewat kontrol teks di kanan bawah. Cyberpunk menjadi pilihan awal: neon cyan–magenta, outline bercahaya, RGB split, scanline, glitch horizontal, dan grid hologram. Filter Anime tetap tersedia dengan shader yang sama seperti versi sebelumnya. Pergantian filter tidak mematikan webcam.

Buat bentuk L dengan jempol dan telunjuk di kedua tangan, lipat jari lainnya. Posisikan di dua sudut diagonal (kiri atas dan kanan bawah, atau sebaliknya), dengan jari mengarah ke dalam kotak. Area di antara sudut tangan mendapat efek anime bernuansa Naruto: cel-shading empat tingkat, outline Sobel tebal, hatch manga pada bayangan, api chakra oranye, speed lines, dan partikel bergerak dengan cadence animasi 12 fps (tracking tangan tetap real-time). Bagian luar tetap video asli. Efek ini stilisasi kamera real-time, bukan model AI yang mengubah wajah menjadi karakter. Gerakkan tangan untuk mengubah ukuran, lalu lepas gesture untuk menghilangkan filter. Gunakan pencahayaan yang cukup dan pastikan kedua tangan terlihat utuh.

Posisi kotak memakai smoothing 30 ms dan toleransi kehilangan gesture 200 ms. Efek memakai shader WebGL pada GPU tanpa membaca piksel tiap frame. Browser perlu mendukung WebGL; preferensi reduced motion menghentikan animasi kedua filter. Hint menampilkan jumlah tangan dan bentuk L yang terdeteksi. Preview dan overlay sama-sama mirrored dan memakai `object-fit: cover` agar tetap sejajar saat layar berubah ukuran.

## Jalankan

Gunakan Node.js 20.19+ atau 22.12+.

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

- `src/main.js`: load model, lifecycle kamera, inference, dan render area filter.
- `src/gesture.js`: deteksi bentuk L dan posisi kotak filter.
- `src/anime-filter.js`: shader cel-shading, outline, dan animasi chakra.
- `src/cyberpunk-filter.js`: shader neon, hologram, dan glitch.
- `src/shader-filter.js`: renderer WebGL bersama dan lifecycle resource GPU.
- `src/style.css`: kamera full screen dengan hint bahasa Inggris di kanan bawah.
- `scripts/prepare-assets.js`: salin WASM dari package terpasang ke `public/wasm` sebelum dev/build.

Ubah efek di `fragmentSource` dalam `src/anime-filter.js` dan aturan gesture di `src/gesture.js`. Sesuaikan `numHands` dan confidence di `loadModel()`. Jalankan `node --test` untuk mengecek logika gesture.

Model diunduh dari Google Storage saat tracking pertama dimulai, jadi perlu koneksi internet. WASM disajikan lokal dengan versi yang sesuai package. Video diproses di browser. Kamera membutuhkan localhost atau HTTPS; buka melalui HTTP IP LAN tidak cukup.

Referensi: [MediaPipe Hand Landmarker JavaScript API](https://developers.google.com/edge/api/mediapipe/js/tasks-vision.handlandmarker).
