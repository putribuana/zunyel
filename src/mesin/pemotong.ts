export interface Topeng {
  /** Keyakinan 0 sampai 1 bahwa piksel ini bagian dari barang. */
  nilai: Float32Array<ArrayBuffer>;
  lebar: number;
  tinggi: number;
}

export type KePemotong =
  | { id: number; jenis: 'gambar'; gambar: ImageData }
  | { id: number; jenis: 'titik'; x: number; y: number };

export interface DariPemotong {
  id: number;
  topeng?: Topeng;
  gagal?: string;
}

/** Lebar kerja topeng. Cukup halus untuk tekstur 512 piksel. */
const SISI = 640;

let worker: Worker | undefined;
let nomor = 0;
/** Dikirim ulang kalau pemotongnya harus dimuat lagi setelah gagal. */
let gambarTerakhir: ImageData | undefined;
const menunggu = new Map<number, { selesai: (d: DariPemotong) => void; gagal: (e: Error) => void }>();

function hentikan(pesan: string) {
  worker?.terminate();
  worker = undefined;
  menunggu.forEach((m) => m.gagal(new Error(pesan)));
  menunggu.clear();
}

function minta(pesan: { jenis: 'gambar'; gambar: ImageData } | { jenis: 'titik'; x: number; y: number }) {
  if (!worker) {
    worker = new Worker(new URL('./pemotong.worker.ts', import.meta.url), { type: 'module' });
    worker.onerror = () => hentikan('Pemotong objek berhenti');
    worker.onmessage = ({ data }: MessageEvent<DariPemotong>) => {
      // Biasanya modelnya gagal diunduh. Ketukan berikutnya memuat pemotong dari awal.
      if (data.gagal) return hentikan(data.gagal);
      menunggu.get(data.id)?.selesai(data);
      menunggu.delete(data.id);
    };
    if (pesan.jenis === 'titik' && gambarTerakhir) {
      worker.postMessage({ id: 0, jenis: 'gambar', gambar: gambarTerakhir } satisfies KePemotong);
    }
  }
  const id = ++nomor;
  return new Promise<DariPemotong>((selesai, gagal) => {
    menunggu.set(id, { selesai, gagal });
    worker!.postMessage({ id, ...pesan } satisfies KePemotong);
  });
}

function kanvas(lebar: number, tinggi: number) {
  const k = document.createElement('canvas');
  k.width = Math.max(1, Math.round(lebar));
  k.height = Math.max(1, Math.round(tinggi));
  return { k, c: k.getContext('2d', { willReadFrequently: true })! };
}

/** Mengirim gambar sekali, lalu bisa diketuk berkali-kali. */
export async function siapkanGambar(gambar: HTMLCanvasElement) {
  const skala = Math.min(1, SISI / Math.max(gambar.width, gambar.height));
  const { k, c } = kanvas(gambar.width * skala, gambar.height * skala);
  c.drawImage(gambar, 0, 0, k.width, k.height);
  gambarTerakhir = c.getImageData(0, 0, k.width, k.height);
  await minta({ jenis: 'gambar', gambar: gambarTerakhir });
}

/**
 * Mencari barang di titik yang diketuk (0 sampai 1). null kalau tidak ada yang
 * cocok, dan melempar galat kalau pemotongnya gagal dimuat.
 */
export async function cariBarang(x: number, y: number): Promise<Topeng | null> {
  const { topeng } = await minta({ jenis: 'titik', x, y });
  return topeng ? rapikan(topeng, x, y) : null;
}

/** Membuang bercak terpisah: hanya gumpalan di dekat ketukan yang dipertahankan. */
export function rapikan(topeng: Topeng, x: number, y: number): Topeng | null {
  const { nilai, lebar, tinggi } = topeng;
  const jumlah = lebar * tinggi;
  const gumpalan = new Int32Array(jumlah);
  const luas = [0];
  const jarak = [Infinity];
  const tumpukan = new Int32Array(jumlah);
  const tx = x * lebar;
  const ty = y * tinggi;

  for (let awal = 0; awal < jumlah; awal++) {
    if (gumpalan[awal] || nilai[awal] < 0.5) continue;
    const no = luas.length;
    let n = 0;
    let isi = 0;
    let dekat = Infinity;
    tumpukan[n++] = awal;
    gumpalan[awal] = no;
    while (n) {
      const i = tumpukan[--n];
      const px = i % lebar;
      const py = (i / lebar) | 0;
      isi++;
      dekat = Math.min(dekat, (px - tx) ** 2 + (py - ty) ** 2);
      const coba = (j: number) => {
        if (!gumpalan[j] && nilai[j] >= 0.5) {
          gumpalan[j] = no;
          tumpukan[n++] = j;
        }
      };
      if (px > 0) coba(i - 1);
      if (px < lebar - 1) coba(i + 1);
      if (py > 0) coba(i - lebar);
      if (py < tinggi - 1) coba(i + lebar);
    }
    luas.push(isi);
    jarak.push(dekat);
  }

  // Bercak kecil tidak boleh menang hanya karena kebetulan paling dekat.
  let pilih = 0;
  for (let i = 1; i < luas.length; i++) {
    if (luas[i] > jumlah * 0.002 && jarak[i] < jarak[pilih]) pilih = i;
  }
  const dekatKetukan = jarak[pilih] <= (0.06 * Math.max(lebar, tinggi)) ** 2;
  if (!pilih || !dekatKetukan || luas[pilih] > jumlah * 0.94) return null;

  const bersih = nilai.slice();
  for (let i = 0; i < jumlah; i++) {
    // Tepi halus di sekitar gumpalan terpilih tetap ada, gumpalan lain dihapus.
    if (gumpalan[i] && gumpalan[i] !== pilih) bersih[i] = 0;
    else if (!gumpalan[i] && !dekatGumpalan(gumpalan, i, lebar, tinggi, pilih)) bersih[i] = 0;
  }
  return { nilai: bersih, lebar, tinggi };
}

function dekatGumpalan(g: Int32Array, i: number, lebar: number, tinggi: number, no: number) {
  const x = i % lebar;
  const y = (i / lebar) | 0;
  return (
    (x > 0 && g[i - 1] === no) ||
    (x < lebar - 1 && g[i + 1] === no) ||
    (y > 0 && g[i - lebar] === no) ||
    (y < tinggi - 1 && g[i + lebar] === no)
  );
}

/** Seluruh gambar dengan sudut membulat, untuk barang yang gagal dipotong. */
export function topengUtuh(gambar: HTMLCanvasElement): Topeng {
  const skala = SISI / Math.max(gambar.width, gambar.height);
  const { k, c } = kanvas(gambar.width * skala, gambar.height * skala);
  const tepi = 0.03 * Math.min(k.width, k.height);
  c.beginPath();
  c.roundRect(tepi, tepi, k.width - 2 * tepi, k.height - 2 * tepi, 0.18 * Math.min(k.width, k.height));
  c.fill();
  const data = c.getImageData(0, 0, k.width, k.height).data;
  const nilai = new Float32Array(k.width * k.height);
  for (let i = 0; i < nilai.length; i++) nilai[i] = data[i * 4 + 3] / 255;
  return { nilai, lebar: k.width, tinggi: k.height };
}

const halus = (a: number, b: number, n: number) => {
  const t = Math.max(0, Math.min(1, (n - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Topeng sebagai kanvas: warna rata dengan ketebalan sesuai topeng. */
export function kanvasTopeng({ nilai, lebar, tinggi }: Topeng): HTMLCanvasElement {
  const { k, c } = kanvas(lebar, tinggi);
  const data = c.createImageData(lebar, tinggi);
  for (let i = 0; i < nilai.length; i++) data.data[i * 4 + 3] = 255 * halus(0.35, 0.65, nilai[i]);
  c.putImageData(data, 0, 0);
  return k;
}

/** Memotong barang dari foto menjadi gambar persegi transparan 512 piksel. */
export function potong(gambar: HTMLCanvasElement, topeng: Topeng, balik: boolean): string {
  const { nilai, lebar, tinggi } = topeng;
  let x0 = lebar;
  let y0 = tinggi;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < nilai.length; i++) {
    if (nilai[i] < 0.4) continue;
    const x = i % lebar;
    const y = (i / lebar) | 0;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x + 1);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y + 1);
  }

  const penuh = kanvas(gambar.width, gambar.height);
  penuh.c.drawImage(kanvasTopeng(topeng), 0, 0, gambar.width, gambar.height);
  penuh.c.globalCompositeOperation = 'source-in';
  penuh.c.drawImage(gambar, 0, 0);

  const UKURAN = 512;
  const ISI = 480;
  const sx = gambar.width / lebar;
  const sy = gambar.height / tinggi;
  const w = (x1 - x0) * sx;
  const h = (y1 - y0) * sy;
  const skala = ISI / Math.max(w, h);
  const { k, c } = kanvas(UKURAN, UKURAN);
  c.imageSmoothingQuality = 'high';
  c.translate(UKURAN / 2, UKURAN / 2);
  // Kamera depan tampil seperti cermin. Dibalik lagi supaya tulisan di barang terbaca.
  c.scale(balik ? -skala : skala, skala);
  c.drawImage(penuh.k, x0 * sx, y0 * sy, w, h, -w / 2, -h / 2, w, h);
  return k.toDataURL('image/png');
}
