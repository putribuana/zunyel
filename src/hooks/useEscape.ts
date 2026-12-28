import { useEffect } from 'react';
import { keLayar, type Layar } from './useLayar';

/** Tombol Esc menutup panel dan pindah ke layar tujuan. */
export function useEscape(tujuan: Layar) {
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.key === 'Escape') keLayar(tujuan);
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [tujuan]);
}
