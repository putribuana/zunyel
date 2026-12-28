import { useSyncExternalStore } from 'react';

/** Harus sama dengan media query "ponsel" di styles/tokens.css. */
const PONSEL = '(max-width: 1024px) and (orientation: portrait)';
const media = window.matchMedia(PONSEL);

function langganan(ubah: () => void) {
  media.addEventListener('change', ubah);
  return () => media.removeEventListener('change', ubah);
}

/** true saat memakai tata letak ponsel, yang gambar dan sebagian teksnya berbeda. */
export function usePonsel(): boolean {
  return useSyncExternalStore(langganan, () => media.matches);
}
