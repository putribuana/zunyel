# Zunyel

Game web yang menaruh squishy 3D di tangan asli pemain lewat kamera. Squishy penyet saat tangan menutup, dan melar saat ditarik dengan dua tangan.

## Menjalankan

Butuh Node.js 22.12 atau lebih baru dan sebuah kamera.

```bash
npm install
npm run dev
```

Browser terbuka sendiri di http://localhost:5173 dan langsung meminta kamera. Pilih **Izinkan**. Pada kunjungan berikutnya kamera menyala tanpa bertanya, selama izinnya disimpan browser.

Di Windows bisa juga klik dua kali `mulai.cmd`. Cara ini tetap jalan walau PowerShell menolak `npm` dengan pesan "running scripts is disabled on this system".

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Mode pengembangan, halaman ikut berubah saat file disimpan |
| `npm run build` | Cek tipe lalu buat versi jadi di folder `dist` |
| `npm run preview` | Buka hasil `npm run build` |

Di luar localhost, browser hanya mengizinkan kamera lewat alamat `https`.

## Hosting

Situsnya ada di Vercel, proyek `zunyel`. Untuk memperbarui, jalankan dari folder ini:

```bash
npx vercel@latest --prod
```

Yang diunggah hanya file di daftar `.vercelignore`.

## Cara bermain

- **Muncul:** angkat satu tangan dengan telapak menghadap kamera.
- **Penyet:** tutup jari. Bisa juga tekan squishy dengan mouse, sentuhan, atau tombol spasi.
- **Melar:** dekatkan tangan kedua sampai menyentuh squishy, lalu jauhkan. Buka salah satu tangan untuk melepas.
- **Buat sendiri:** tekan Benda jadi Squishy, lalu foto barangnya atau pilih gambar.

Cahaya dari depan membuat tangan lebih mudah terbaca.

## Teknologi

| Bagian | Dipakai |
| --- | --- |
| Tampilan | React, TypeScript, Vite, CSS Modules |
| 3D | Three.js |
| Pelacak tangan dan pemotong barang | MediaPipe `@mediapipe/tasks-vision` 0.10.35 |

Versi MediaPipe sengaja dikunci di 0.10.35. Pada 1.5.0, pemotong barangnya butuh sekitar 7 detik per ketukan di laptop uji, dan paketnya mengirim statistik pemakaian ke Google.

Video, foto, dan gambar galeri hanya diproses di perangkat pemain. Modelnya ada di `public/model`, jadi game tidak mengunduh apa pun dari situs lain.

## Struktur folder

```
public/model/     model pelacak tangan dan pemotong barang
src/
  App.tsx         memilih layar sesuai alamat, kamera, dan tangan
  sections/       isi tiap layar dan panel
  components/     bagian yang dipakai berulang, termasuk Panggung (video + squishy)
  mesin/          kamera, pelacak tangan, bentuk 3D, dan gerak squishy
  hooks/          penghubung React
  data/           daftar squishy dan tingkat kelembutan
  styles/         tokens.css (warna, ukuran) dan global.css
  assets/         logo dan gambar squishy
```

| Ingin mengubah | Buka |
| --- | --- |
| Warna dan ukuran | `src/styles/tokens.css` |
| Daftar squishy | `src/data/squishy.ts`, gambar transparan persegi di `src/assets/squishy/` |
| Rasa empuk, penyet, melar | `src/mesin/badan.ts` |
| Aturan memegang dan menarik | `src/mesin/panggung.ts` |

## Batasan

- Squishy berbentuk bantal 3D dari satu gambar, jadi sisi belakangnya memakai gambar yang sama.
- Kamera tidak bisa mengukur tekanan. Kuatnya penyet ditebak dari seberapa rapat jari menutup.
- Hanya squishy buatan terakhir yang disimpan, di browser yang sama. Kartunya ada paling depan di Koleksi Squishy.
