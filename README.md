# MediaPipe + Vite starter

Hand tracking dengan vanilla JavaScript, Vite, MediaPipe Tasks Vision, PixiJS 8, dan pixi-filters 6.

## Gesture filter

Normal view memakai **Scramble** asli dari [43081j/funky](https://github.com/43081j/funky), yaitu `effectRandomOffset`. Di dalam kotak tersedia **Cyberpunk**, **Analog 35mm**, **Y2K Digicam**, **Negative**, **Posterize**, dan **Clean**. Blurry dan ASCII Terminal sudah dihapus.

Buat L dengan telunjuk dan jempol kedua tangan, dengan jari mengarah ke dalam dari dua sudut diagonal. Kotak mengikuti tangan dengan smoothing 30 ms dan toleransi kehilangan gesture 200 ms. Lepas gesture untuk kembali ke background Scramble. Pilihan filter berupa teks di kanan bawah. Clean menampilkan frame kamera asli tanpa efek di dalam kotak; background tetap Scramble.

Cyberpunk, Analog, dan Digicam memakai PixiJS. Negative menerapkan inversi RGB langsung pada frame (hasil setara `effectNegative`, tanpa ketergantungan CSS `-webkit-filter` legacy); Posterize menerapkan quantization midpoint Funky langsung pada piksel dengan 4 tingkat per channel agar efeknya lebih tegas (versi asli memakai 8). Background memakai handler `effectRandomOffset` asli, dibatasi 24 fps. Efek Funky memakai operasi piksel CPU; tracking tetap membaca frame kamera asli. Mode reduced motion menampilkan background video tanpa jitter Scramble.

Library Funky dibundel lokal di `src/vendor/funky.js` dengan lisensi MIT aslinya. Adapter tidak menjalankan constructor webcam legacy atau timer bawaan Funky: stream tetap dimiliki aplikasi lewat `getUserMedia` modern. Preview background, overlay Funky, dan overlay Pixi sama-sama mirrored dengan `object-fit: cover`.

## Ganti filter dengan jentik

Pinch telunjuk dan jempol, lalu lepaskan di depan kamera untuk mengganti filter berurutan: Cyberpunk → Analog 35mm → Y2K Digicam → Negative → Posterize → Clean → kembali ke Cyberpunk. Dekatkan ujung telunjuk dan jempol, lalu pisahkan; tidak perlu ditahan atau dilepas ke arah tertentu. Hint “Ready to switch” muncul saat kontak terbaca. Satu frame kontak cukup, dengan jendela pelepasan 350 ms dan toleransi hilang tracking 120 ms. Ada cooldown 850 ms untuk mencegah pergantian berulang. Setelah itu bentuk dua L lagi untuk melihat filter baru; tombol filter tetap bisa dipakai.

Deteksi ini perkiraan visual dari landmark, tanpa mikrofon. Jentikan yang tertutup tangan lain atau terlalu cepat untuk frame kamera bisa terlewat. Hint bahasa Inggris menampilkan filter yang terpilih. Tes memakai urutan landmark sintetis, bukan rekaman jentikan nyata.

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
- `src/pixi-filter.js`: renderer PixiJS, video texture, mask kotak, dan preset pixi-filters.
- `src/funky-filter.js`: adapter efek Funky untuk background dan filter kotak.
- `src/pixel-effects.js`: inversi RGB Negative dan quantization Posterize.
- `src/vendor/funky.js`: library Funky asli; lisensi di `src/vendor/LICENSE.funky`.
- `src/gesture.js`: deteksi bentuk L dan posisi kotak filter.
- `src/snap-gesture.js`: urutan kontak/lepas jari, pencocokan tangan, dan cooldown jentik.
- `src/anime-filter.js`: shader Anime lama yang disimpan sebagai referensi.
- `src/cyberpunk-filter.js`: versi shader Cyberpunk lama yang disimpan sebagai referensi.
- `src/shader-filter.js`: renderer WebGL lama yang disimpan sebagai referensi; renderer aktif memakai PixiJS.
- `src/style.css`: kamera full screen dengan hint bahasa Inggris di kanan bawah.
- `scripts/prepare-assets.js`: salin WASM dari package terpasang ke `public/wasm` sebelum dev/build.

Ubah preset filter di `src/pixi-filter.js`, dan aturan gesture di `src/gesture.js`. Sesuaikan `numHands` dan confidence di `loadModel()`. Jalankan `node --test` untuk mengecek logika gesture.

Model diunduh dari Google Storage saat tracking pertama dimulai, jadi perlu koneksi internet. WASM disajikan lokal dengan versi yang sesuai package. Video diproses di browser. Kamera membutuhkan localhost atau HTTPS; buka melalui HTTP IP LAN tidak cukup.

Referensi: [MediaPipe Hand Landmarker JavaScript API](https://developers.google.com/edge/api/mediapipe/js/tasks-vision.handlandmarker).

Tes render canvas di browser: buka `/tests/filter-preview.html` saat Vite berjalan. Halaman memakai frame sintetis tanpa akses webcam dan mengecek perubahan RGB serta clipping Negative/Posterize.
