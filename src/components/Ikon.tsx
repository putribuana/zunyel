import type { ReactNode } from 'react';

const GAMBAR = {
  kotak: <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></>,
  bintang: <path d="M12 3.5l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6-5-2.9-5 2.9 1.2-5.6L4 9.3l5.6-.6z" />,
  reset: <><path d="M5 5v5h5" /><path d="M5.6 10A7.5 7.5 0 1 1 4.6 14" /></>,
  kamera: <><path d="M4 8h4l2-3h4l2 3h4v11H4z" /><circle cx="12" cy="13" r="3.4" /></>,
  galeri: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4 3.5 3 3-2.5 5 4" /></>,
  silang: <path d="M6 6l12 12M18 6L6 18" />,
  kembali: <path d="M10 6l-6 6 6 6M4.5 12H20" />,
  putar: <><path d="M4 9a8.5 8.5 0 0 1 15-1.5M20 15a8.5 8.5 0 0 1-15 1.5" /><path d="M19.5 3v4.8h-4.8M4.5 21v-4.8h4.8" /></>,
  layarPenuh: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  centang: <path d="M4.5 12.5l5 5 10-11" />,
} satisfies Record<string, ReactNode>;

export type NamaIkon = keyof typeof GAMBAR;

interface Props {
  nama: NamaIkon;
  /** Ukuran CSS. Bawaannya mengikuti ukuran ikon tombol. */
  ukuran?: string;
  tebal?: number;
}

export function Ikon({ nama, ukuran = 'var(--tombol-ikon)', tebal = 2.6 }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={tebal}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: 'none', width: ukuran, height: ukuran }}
    >
      {GAMBAR[nama]}
    </svg>
  );
}
