import type { ReactNode } from 'react';
import gaya from './Pil.module.css';

interface Props {
  children: ReactNode;
  warna?: 'putih' | 'pink' | 'lime';
  /** Sudut bingkai kamera tempat pil menempel. */
  posisi: 'kiriAtas' | 'kananAtas' | 'kiriBawah' | 'info' | 'pesan' | 'petunjuk';
}

/** Tulisan keterangan berbentuk kapsul di atas area kamera. */
export function Pil({ children, warna = 'putih', posisi }: Props) {
  return <div className={`${gaya.pil} ${gaya[warna]} ${gaya[posisi]}`}>{children}</div>;
}
