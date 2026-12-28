# Zunyel

Zunyel adalah project yang aku buat untuk explore bagaimana benda sehari-hari bisa diubah menjadi interactive 3D objects yang bisa dimainkan langsung menggunakan tangan di depan kamera.

Aku mengembangkan browser-based game di mana pemain bisa melihat, menekan, dan menarik squishy 3D menggunakan hand gestures secara real-time. Bahkan, pemain juga bisa membuat squishy sendiri dari foto barang atau gambar pilihan mereka.

From real-world objects to squishy little things, all through your camera!

## Getting Started

**Requirements:** Node.js 22.12 atau lebih baru dan kamera.

```bash
npm install
npm run dev
```

Browser akan otomatis terbuka di [http://localhost:5173](http://localhost:5173) dan meminta izin camera access. Pilih **Izinkan** untuk mulai bermain.

Pada kunjungan berikutnya, kamera bisa langsung aktif selama izin akses masih tersimpan di browser.

**Windows users:** Kamu juga bisa menjalankan aplikasi dengan double-click `mulai.cmd`. Cara ini bisa menjadi alternatif jika PowerShell memblokir perintah `npm` karena pengaturan execution policy.

| **Command**       | **Kegunaan**                                                           |
| ----------------- | ---------------------------------------------------------------------- |
| `npm run dev`     | Menjalankan development server dengan hot reload.                      |
| `npm run build`   | Menjalankan type check dan membuat production build di folder `dist/`. |
| `npm run preview` | Menampilkan hasil production build.                                    |

Untuk camera access di luar localhost, aplikasi harus diakses melalui HTTPS.

## How to Play

Aku explore bagaimana gerakan tangan bisa diterjemahkan menjadi interaksi yang terasa lebih natural dengan objek 3D.

| **Interaction** | **Cara Bermain**                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Muncul          | Angkat satu tangan dengan telapak menghadap kamera.                                                                          |
| Squish          | Tutup jari untuk membuat squishy terlihat penyet.                                                                            |
| Stretch         | Dekatkan tangan kedua hingga menyentuh squishy, lalu gerakkan kedua tangan menjauh. Buka salah satu tangan untuk melepasnya. |
| Create Your Own | Pilih menu **Benda jadi Squishy**, lalu foto barang atau pilih gambar dari galeri.                                           |

**A little tip:** Pencahayaan dari depan membantu kamera membaca gerakan tangan dengan lebih akurat.

## Create Your Own Squishy

Salah satu fitur yang aku explore di Zunyel adalah kemampuan mengubah gambar benda menjadi playable squishy object.

Pemain bisa mengambil foto langsung menggunakan kamera atau memilih gambar dari galeri. Gambar tersebut kemudian diproses menjadi objek 3D yang bisa ditekan dan ditarik.

## Tech Stack

| **Bagian**                          | **Teknologi**                               |
| ----------------------------------- | ------------------------------------------- |
| Aplikasi                            | React, TypeScript, Vite, CSS Modules        |
| 3D Rendering                        | Three.js                                    |
| Hand Tracking & Object Segmentation | MediaPipe `@mediapipe/tasks-vision` 0.10.35 |

MediaPipe sengaja dikunci di versi 0.10.35. Pada versi 1.5.0, proses object segmentation membutuhkan sekitar 7 detik per ketukan pada laptop pengujian, dan paketnya mengirim usage statistics ke Google.

## Behind the Scenes

Ada beberapa technical considerations yang aku explore selama mengembangkan Zunyel:

- **3D Object Rendering:** Menggunakan Three.js untuk menampilkan dan mengatur interaksi objek squishy.
- **Hand Tracking:** Menggunakan MediaPipe untuk membaca posisi dan gerakan tangan secara real-time.
- **Object Segmentation:** Memisahkan objek dari background agar gambar bisa digunakan sebagai custom squishy.
- **Squishy Physics:** Mengatur respons objek ketika ditekan, diregangkan, dan dilepaskan.

Semua video, foto, dan gambar galeri diproses langsung di perangkat pemain. Model yang digunakan sudah tersedia secara lokal di `public/model`, jadi aplikasi tidak perlu mengunduh model dari website eksternal saat dimainkan.

## Project Structure

```text
public/
  model/          # Model hand tracking dan object segmentation

src/
  App.tsx         # Routing layar, kamera, dan hand tracking
  sections/       # Konten setiap layar dan panel
  components/     # Reusable components, termasuk Panggung
  mesin/          # Camera, hand tracking, 3D objects, squishy physics
  hooks/          # React hooks
  data/           # Daftar squishy dan tingkat kelembutan
  styles/         # Design tokens dan global styles
  assets/         # Logo dan gambar squishy
```

### Where to Make Changes

| **Ingin Mengubah**            | **File**                                        |
| ----------------------------- | ----------------------------------------------- |
| Warna dan ukuran              | `src/styles/tokens.css`                         |
| Daftar squishy                | `src/data/squishy.ts` dan `src/assets/squishy/` |
| Rasa empuk, penyet, dan melar | `src/mesin/badan.ts`                            |
| Aturan memegang dan menarik   | `src/mesin/panggung.ts`                         |

## Current Limitations

Beberapa hal yang perlu diperhatikan dari implementasi saat ini:

- Squishy menggunakan satu gambar sebagai tekstur pada objek berbentuk bantal 3D, sehingga bagian belakangnya menggunakan gambar yang sama.
- Kamera belum bisa mengukur tekanan fisik secara langsung. Tingkat squish diperkirakan berdasarkan seberapa rapat jari menutup.
- Hanya custom squishy terakhir yang disimpan di browser yang sama. Squishy tersebut akan muncul di posisi paling depan pada menu Koleksi Squishy.
