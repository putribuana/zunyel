import type { ReactNode } from 'react';
import { Tombol } from './Tombol';
import gaya from './Kontrol.module.css';

/** Baris tombol di bawah kamera. */
export function BarisTombol({ children, kolom }: { children: ReactNode; kolom: 1 | 2 | 3 }) {
  return (
    <nav className={`${gaya.baris} ${gaya[`kolom${kolom}`]}`} aria-label="Kontrol">
      {children}
    </nav>
  );
}

interface Props {
  /** Tidak diisi berarti belum ada squishy yang bisa direset. */
  onReset?: () => void;
  pilihanTerbuka?: boolean;
}

/** Tiga tombol utama yang selalu ada di tempat yang sama. */
export function KontrolUtama({ onReset, pilihanTerbuka }: Props) {
  return (
    <BarisTombol kolom={3}>
      <Tombol
        ke={pilihanTerbuka ? 'bermain' : 'benda'}
        ikon="kotak"
        warna="kuning"
        utama
        terbuka={pilihanTerbuka}
        className={gaya.lebar}
      >
        Benda jadi Squishy
      </Tombol>
      <Tombol ke="koleksi" ikon="bintang">
        Koleksi Squishy
      </Tombol>
      <Tombol ikon="reset" onClick={onReset} disabled={!onReset}>
        Reset Bentuk
      </Tombol>
    </BarisTombol>
  );
}
