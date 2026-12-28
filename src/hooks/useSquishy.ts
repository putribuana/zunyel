import { useState } from 'react';
import { buatan, cariSquishy, ID_BUATAN, type Squishy } from '../data/squishy';

const KUNCI = 'zunyel-squishy';
const KUNCI_GAMBAR = 'zunyel-buatan';

function baca(kunci: string): string | null {
  try {
    return localStorage.getItem(kunci);
  } catch {
    return null; // Penyimpanan diblokir browser: pakai squishy bawaan.
  }
}

function bacaBuatan(): Squishy | null {
  const gambar = baca(KUNCI_GAMBAR);
  return gambar ? buatan(gambar) : null;
}

/** Squishy yang sedang dipakai, diingat di browser untuk kunjungan berikutnya. */
export function useSquishy() {
  /** Buatan terakhir pemain, tetap ada walau sedang memakai squishy lain. */
  const [buatanku, setBuatanku] = useState(bacaBuatan);
  const [squishy, setSquishy] = useState<Squishy>(() => {
    const id = baca(KUNCI);
    return (id === ID_BUATAN && buatanku) || cariSquishy(id);
  });

  const pilih = (baru: Squishy) => {
    setSquishy(baru);
    if (baru.id === ID_BUATAN) setBuatanku(baru);
    try {
      if (baru.id === ID_BUATAN) localStorage.setItem(KUNCI_GAMBAR, baru.gambar);
      localStorage.setItem(KUNCI, baru.id);
    } catch {
      // Tidak bisa disimpan, pilihan tetap berlaku selama halaman terbuka.
    }
  };

  return { squishy, buatanku, pilih };
}
