import { useSyncExternalStore } from 'react';

/** Sepuluh layar di kanvas desain. Nama layar dipakai sebagai alamat, mis. /#koleksi */
export const LAYAR = [
  'izin-kamera',
  'cari-tangan',
  'bermain',
  'tarik',
  'koleksi',
  'benda',
  'foto',
  'pilih-objek',
  'loading',
  'hasil',
] as const;

export type Layar = (typeof LAYAR)[number];

function baca(): Layar {
  const id = window.location.hash.slice(1);
  return LAYAR.find((l) => l === id) ?? 'izin-kamera';
}

function langganan(ubah: () => void) {
  window.addEventListener('hashchange', ubah);
  return () => window.removeEventListener('hashchange', ubah);
}

export function useLayar(): Layar {
  return useSyncExternalStore(langganan, baca);
}

/** Pindah layar. `ganti` membuat tombol Kembali melewati layar yang ditinggalkan. */
export function keLayar(layar: Layar, { ganti = false } = {}) {
  if (ganti) window.location.replace(`#${layar}`);
  else window.location.hash = layar;
}
