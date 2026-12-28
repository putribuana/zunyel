import { DiKamera } from '../components/Kamera';
import { Tombol } from '../components/Tombol';
import { cariSquishy } from '../data/squishy';
import { nyalakanKamera, type StatusKamera } from '../mesin/kamera';
import gaya from './IzinKamera.module.css';

const HIASAN = ['awan', 'hati', 'donat', 'bebek', 'bintang'] as const;

const PESAN: Record<StatusKamera, { judul: string; isi?: string; tombol?: string }> = {
  meminta: { judul: 'Izinkan kamera dulu, ya!', tombol: 'Nyalakan kamera' },
  menyala: { judul: 'Menyalakan kamera...' },
  hidup: { judul: 'Menyalakan kamera...' },
  ditolak: {
    judul: 'Kameranya masih diblokir',
    isi: 'Klik ikon di sebelah kiri alamat situs, izinkan Kamera, lalu coba lagi.',
    tombol: 'Coba lagi',
  },
  'tanpa-kamera': {
    judul: 'Kameranya belum ketemu',
    isi: 'Game ini perlu kamera. Colokkan kameranya, lalu coba lagi.',
    tombol: 'Coba lagi',
  },
  dipakai: {
    judul: 'Kameranya sedang dipakai',
    isi: 'Tutup aplikasi lain yang memakai kamera, seperti Zoom atau Meet, lalu coba lagi.',
    tombol: 'Coba lagi',
  },
  'tidak-aman': {
    judul: 'Kamera tidak bisa dibuka di sini',
    isi: 'Browser hanya mengizinkan kamera di localhost atau alamat yang diawali https.',
  },
  gagal: {
    judul: 'Kameranya terputus',
    isi: 'Pastikan kameranya terpasang, lalu coba lagi.',
    tombol: 'Coba lagi',
  },
};

/** Layar 1. Tampil selama kamera belum menyala, termasuk saat ada masalah. */
export function IzinKamera({ status }: { status: StatusKamera }) {
  const { judul, isi, tombol } = PESAN[status];

  return (
    <DiKamera>
      <div className={gaya.isi}>
        <div className={gaya.teks} role="status">
          <h2>{judul}</h2>
          {isi && <p>{isi}</p>}
          {tombol && (
            <Tombol ikon="kamera" warna="kuning" onClick={() => void nyalakanKamera()}>
              {tombol}
            </Tombol>
          )}
        </div>
        <div className={gaya.hiasan} aria-hidden="true">
          {HIASAN.map((id) => (
            <img key={id} className={gaya[id]} src={cariSquishy(id).gambar} alt="" draggable={false} />
          ))}
        </div>
      </div>
    </DiKamera>
  );
}
