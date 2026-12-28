/** Titik per sisi pada jaring squishy. */
export const JARING = 57;
const HALUS = 114; // Kisi untuk menghitung jarak ke tepi, dua kali lebih rapat dari jaring.
const TEKSTUR = 512;

export interface Bantal {
  tekstur: HTMLCanvasElement;
  /** Posisi asal sisi depan (z positif), x, y, z berurutan. Badan muat di -0,5 sampai 0,5. */
  asal: Float32Array;
  uv: Float32Array;
  indeks: Uint16Array;
}

/**
 * Menggembungkan gambar transparan menjadi badan 3D seperti bantal: makin jauh
 * dari tepi, makin tebal. Lubang donat dan gagang mug ikut terbentuk.
 */
export function buatBantal(gambar: CanvasImageSource): Bantal {
  const tekstur = document.createElement('canvas');
  tekstur.width = tekstur.height = TEKSTUR;
  tekstur.getContext('2d')!.drawImage(gambar, 0, 0, TEKSTUR, TEKSTUR);

  const kecil = document.createElement('canvas');
  kecil.width = kecil.height = HALUS;
  const c = kecil.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(tekstur, 0, 0, HALUS, HALUS);
  const piksel = c.getImageData(0, 0, HALUS, HALUS).data;
  const isi = new Float32Array(HALUS * HALUS);
  for (let i = 0; i < isi.length; i++) isi[i] = piksel[i * 4 + 3] / 255;

  const tinggi = lembutkan(tebal(jarakTepi(isi)));
  const asal = new Float32Array(JARING * JARING * 3);
  const uv = new Float32Array(JARING * JARING * 2);
  const ada = new Uint8Array(JARING * JARING);
  for (let r = 0; r < JARING; r++) {
    for (let k = 0; k < JARING; k++) {
      const i = r * JARING + k;
      const u = k / (JARING - 1);
      const v = r / (JARING - 1);
      const px = u * HALUS - 0.5;
      const py = v * HALUS - 0.5;
      asal[i * 3] = u - 0.5;
      asal[i * 3 + 1] = 0.5 - v;
      asal[i * 3 + 2] = contoh(tinggi, px, py);
      uv[i * 2] = u;
      uv[i * 2 + 1] = 1 - v;
      ada[i] = adaIsi(isi, px, py) ? 1 : 0;
    }
  }

  // Petak yang seluruhnya kosong tidak perlu digambar.
  const indeks: number[] = [];
  for (let r = 0; r < JARING - 1; r++) {
    for (let k = 0; k < JARING - 1; k++) {
      const a = r * JARING + k;
      const b = a + 1;
      const d = a + JARING;
      const e = d + 1;
      if (ada[a] || ada[b] || ada[d] || ada[e]) indeks.push(a, d, b, b, d, e);
    }
  }
  return { tekstur, asal, uv, indeks: new Uint16Array(indeks) };
}

function adaIsi(isi: Float32Array, px: number, py: number) {
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  for (let y = y0 - 1; y <= y0 + 2; y++) {
    for (let x = x0 - 1; x <= x0 + 2; x++) {
      if (x >= 0 && y >= 0 && x < HALUS && y < HALUS && isi[y * HALUS + x] > 0.02) return true;
    }
  }
  return false;
}

/** Jarak tiap piksel ke tepi terdekat, dalam satuan kisi. */
function jarakTepi(isi: Float32Array) {
  const n = HALUS;
  const d = new Float32Array(n * n);
  for (let i = 0; i < d.length; i++) d[i] = isi[i] > 0.5 ? 1e6 : 0;
  const cek = (i: number, x: number, y: number, dx: number, dy: number, w: number) => {
    const xx = x + dx;
    const yy = y + dy;
    const lain = xx < 0 || yy < 0 || xx >= n || yy >= n ? 0 : d[yy * n + xx];
    if (lain + w < d[i]) d[i] = lain + w;
  };
  const arah = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]] as const;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) for (const [dx, dy, w] of arah) cek(y * n + x, x, y, dx, dy, w);
  }
  for (let y = n - 1; y >= 0; y--) {
    for (let x = n - 1; x >= 0; x--) for (const [dx, dy, w] of arah) cek(y * n + x, x, y, -dx, -dy, w);
  }
  return d;
}

/** Penampang membulat seperti seperempat lingkaran dari tepi ke bagian paling dalam. */
function tebal(d: Float32Array) {
  let dalam = 1;
  for (const n of d) dalam = Math.max(dalam, n);
  const puncak = Math.min(0.3, (0.8 * dalam) / HALUS);
  return d.map((n) => puncak * Math.sqrt(1 - (1 - n / dalam) ** 2));
}

/** Meratakan lipatan di garis tengah, tepinya tetap menempel. */
function lembutkan(asal: Float32Array) {
  let a = asal;
  for (let kali = 0; kali < 4; kali++) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < HALUS; y++) {
      for (let x = 0; x < HALUS; x++) {
        if (!asal[y * HALUS + x]) continue;
        let jumlah = 0;
        let banyak = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= HALUS || yy >= HALUS) continue;
            jumlah += a[yy * HALUS + xx];
            banyak++;
          }
        }
        b[y * HALUS + x] = jumlah / banyak;
      }
    }
    a = b;
  }
  return a;
}

function contoh(a: Float32Array, px: number, py: number) {
  const x = Math.max(0, Math.min(HALUS - 1.001, px));
  const y = Math.max(0, Math.min(HALUS - 1.001, py));
  const x0 = x | 0;
  const y0 = y | 0;
  const fx = x - x0;
  const fy = y - y0;
  const i = y0 * HALUS + x0;
  return (
    (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + HALUS] * (1 - fx) + a[i + HALUS + 1] * fx) * fy
  );
}
