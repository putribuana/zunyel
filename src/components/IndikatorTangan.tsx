import { usePelacak } from '../hooks/usePelacak';
import { pelacak } from '../mesin/pelacak';
import { Pil } from './Pil';
import gaya from './IndikatorTangan.module.css';

const TEKS = ['Mencari tangan', '1 tangan terdeteksi', '2 tangan terdeteksi'];

/** Satu titik untuk tiap tangan, menyala saat tangan itu terlihat kamera. */
export function IndikatorTangan({ jumlah }: { jumlah: 0 | 1 | 2 }) {
  const status = usePelacak();

  return (
    <Pil posisi="kiriAtas">
      {status === 'gagal' ? (
        <button type="button" className={gaya.ulang} onClick={pelacak.cobaLagi}>
          Pelacak tangan gagal. Coba lagi
        </button>
      ) : (
        <>
          <span className={gaya.titik} aria-hidden="true">
            <span className={jumlah > 0 ? gaya.nyala : undefined} />
            <span className={jumlah > 1 ? gaya.nyala : undefined} />
          </span>
          <span role="status">{status === 'memuat' ? 'Menyiapkan pelacak tangan' : TEKS[jumlah]}</span>
        </>
      )}
    </Pil>
  );
}
