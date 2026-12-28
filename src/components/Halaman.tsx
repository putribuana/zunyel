import type { ReactNode } from 'react';
import logo from '../assets/logo.svg';
import { Bintang } from './Bintang';
import { Tombol } from './Tombol';
import gaya from './Halaman.module.css';

function gantiLayarPenuh() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}

interface Props {
  children: ReactNode;
  /** Tampilkan tombol Layar penuh (hanya desktop, dan kalau browser mendukung). */
  layarPenuh?: boolean;
  /** Panel koleksi terbuka: di layar pendek panelnya pindah ke samping kamera. */
  berpanel?: boolean;
}

/** Kerangka yang sama di semua layar: latar cyan, bintang, dan logo. */
export function Halaman({ children, layarPenuh, berpanel }: Props) {
  return (
    <div className={berpanel ? `${gaya.halaman} ${gaya.berpanel}` : gaya.halaman}>
      <Bintang />
      <header className={gaya.header}>
        <h1 className={gaya.logo}>
          <img src={logo} alt="Zunyel" />
        </h1>
        {layarPenuh && document.fullscreenEnabled && (
          <Tombol ikon="layarPenuh" className={gaya.layarPenuh} onClick={gantiLayarPenuh}>
            Layar penuh
          </Tombol>
        )}
      </header>
      {children}
    </div>
  );
}
