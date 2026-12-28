import type { ReactNode } from 'react';
import type { Layar } from '../hooks/useLayar';
import { Ikon, type NamaIkon } from './Ikon';
import gaya from './Tombol.module.css';

interface Props {
  children?: ReactNode;
  ikon?: NamaIkon;
  /** Layar tujuan. Kalau diisi, tombol menjadi tautan. */
  ke?: Layar;
  onClick?: () => void;
  warna?: 'putih' | 'kuning';
  /** `kecil` untuk tombol di header dan panel, `bulat` untuk tombol ikon saja. */
  ukuran?: 'biasa' | 'kecil' | 'bulat';
  /** Tombol paling menonjol di baris kontrol. */
  utama?: boolean;
  disabled?: boolean;
  /** Menandai panel milik tombol ini sedang terbuka. */
  terbuka?: boolean;
  label?: string;
  className?: string;
}

export function Tombol({
  children,
  ikon,
  ke,
  onClick,
  warna = 'putih',
  ukuran = 'biasa',
  utama,
  disabled,
  terbuka,
  label,
  className,
}: Props) {
  const kelas = [
    gaya.tombol,
    gaya[warna],
    ukuran !== 'biasa' && gaya[ukuran],
    utama && gaya.utama,
    terbuka && gaya.terbuka,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const isi = (
    <>
      {ikon && <Ikon nama={ikon} ukuran={ukuran === 'biasa' ? undefined : '21px'} />}
      {children}
    </>
  );

  if (ke && !disabled) {
    return (
      <a className={kelas} href={`#${ke}`} onClick={onClick} aria-label={label} aria-expanded={terbuka}>
        {isi}
      </a>
    );
  }
  return (
    <button className={kelas} type="button" onClick={onClick} disabled={disabled} aria-label={label}>
      {isi}
    </button>
  );
}
