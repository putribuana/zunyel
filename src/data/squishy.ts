import awan from '../assets/squishy/awan.png';
import bebek from '../assets/squishy/bebek.png';
import bintang from '../assets/squishy/bintang.png';
import bola from '../assets/squishy/bola.png';
import bolu from '../assets/squishy/bolu.png';
import donat from '../assets/squishy/donat.png';
import hati from '../assets/squishy/hati.png';
import kucing from '../assets/squishy/kucing.png';
import marshmallow from '../assets/squishy/marshmallow.png';
import monster from '../assets/squishy/monster.png';
import stroberi from '../assets/squishy/stroberi.png';

export type Kategori = 'makanan' | 'hewan' | 'karakter' | 'benda';

export interface Squishy {
  id: string;
  nama: string;
  /** 1 = padat dan cepat kembali, 5 = sangat lembek dan lambat kembali. */
  lembut: 1 | 2 | 3 | 4 | 5;
  kategori: Kategori;
  gambar: string;
  /** Pantulan cahaya, 0 = doff, 1 = licin mengilap. */
  kilap?: number;
  /** Bayangan tambahan untuk gambar yang datar, seperti foto. */
  timbul?: number;
}

/** Koleksi siap pakai, urutannya sama dengan desain. */
export const KOLEKSI: Squishy[] = [
  { id: 'donat', nama: 'Donat', lembut: 4, kategori: 'makanan', gambar: donat, kilap: 0.55 },
  { id: 'marshmallow', nama: 'Marshmallow', lembut: 5, kategori: 'makanan', gambar: marshmallow, kilap: 0.08 },
  { id: 'bolu', nama: 'Kue bolu', lembut: 3, kategori: 'makanan', gambar: bolu, kilap: 0.1 },
  { id: 'stroberi', nama: 'Stroberi', lembut: 3, kategori: 'makanan', gambar: stroberi, kilap: 0.6 },
  { id: 'kucing', nama: 'Kucing bulat', lembut: 4, kategori: 'hewan', gambar: kucing, kilap: 0.12 },
  { id: 'bebek', nama: 'Bebek', lembut: 2, kategori: 'hewan', gambar: bebek, kilap: 0.6 },
  { id: 'awan', nama: 'Awan senyum', lembut: 5, kategori: 'karakter', gambar: awan, kilap: 0.08 },
  { id: 'monster', nama: 'Monster kecil', lembut: 3, kategori: 'karakter', gambar: monster, kilap: 0.2 },
  { id: 'bola', nama: 'Bola', lembut: 1, kategori: 'benda', gambar: bola, kilap: 0.7 },
  { id: 'bintang', nama: 'Bintang', lembut: 2, kategori: 'benda', gambar: bintang, kilap: 0.35 },
  { id: 'hati', nama: 'Hati', lembut: 4, kategori: 'benda', gambar: hati, kilap: 0.7 },
];

export const ID_BUATAN = 'buatan';

/** Hasil "Benda jadi Squishy" dari foto pemain. Yang terakhir tampil paling depan di koleksi. */
export const buatan = (gambar: string): Squishy => ({
  id: ID_BUATAN,
  nama: 'Buatanmu',
  lembut: 3,
  kategori: 'benda',
  gambar,
  kilap: 0.3,
  timbul: 0.55,
});

export const TAB: { id: 'semua' | Kategori; nama: string }[] = [
  { id: 'semua', nama: 'Semua' },
  { id: 'makanan', nama: 'Makanan' },
  { id: 'hewan', nama: 'Hewan' },
  { id: 'karakter', nama: 'Karakter' },
  { id: 'benda', nama: 'Benda' },
];

export function cariSquishy(id: string | null): Squishy {
  return KOLEKSI.find((s) => s.id === id) ?? KOLEKSI[0];
}
