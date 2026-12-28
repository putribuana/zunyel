import { JARING } from './bantal';
import { batasi, halus } from './tangan';

/** Ruas jari yang menekan, dalam ukuran badan squishy (lebar badan = 1). */
export interface Tekanan {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  jari: number;
  kuat: number;
}

export interface Masukan {
  /** Remasan satu tangan, 0 sampai 1. */
  tekan: number;
  /** Di atas 1 ditarik, di bawah 1 dihimpit dua tangan. */
  melar: number;
  /** Arah tarikan atau himpitan di badan, dalam radian. */
  sumbu: number;
  /** Kecepatan badan, dalam lebar badan per detik. */
  dorongX: number;
  dorongY: number;
  jari: Tekanan[];
  tenang: boolean;
}

/** Pegas teredam yang tetap stabil untuk jeda waktu berapa pun. */
class Pegas {
  laju = 0;
  constructor(public nilai: number) {}

  maju(tujuan: number, kaku: number, redam: number, dt: number) {
    const langkah = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / langkah;
    for (let i = 0; i < langkah; i++) {
      this.laju += (kaku * (tujuan - this.nilai) - redam * this.laju) * h;
      this.nilai += this.laju * h;
    }
    return this.nilai;
  }
}

/** Tarikan paling panjang sebelum squishy lepas dari satu tangan. */
export const MELAR_PENUH = 2.4;
/** Himpitan paling rapat di antara dua tangan. */
export const HIMPIT_PENUH = 0.5;

/** Isi squishy dihitung di kisi yang jaraknya dua kali jaring gambar, supaya ringan. */
const N = (JARING + 1) / 2;
const H = 1 / (N - 1);
const LANGKAH = 0.004;
/** Pergeseran isi paling jauh, dalam lebar badan. */
const GESER_PENUH = 0.17;
/** Rata-rata x² + y² di seluruh kisi. */
const RATA_KUADRAT = 1 / 6;

/**
 * Badan empuk squishy, dihitung dalam dua lapis:
 * - Bentuk besar (diremas, dihimpit, ditarik) mengikuti tangan lewat pegas.
 * - Isinya lembaran kenyal yang terdorong oleh jari. Isi yang terdesak menumpuk
 *   dan menyembul di sela jari, lalu bekasnya naik lagi pelan-pelan.
 * Lembut 5 paling dalam penyetnya dan paling lama kembalinya.
 */
export class Badan {
  /** Posisi titik sisi depan dan belakang saat ini. */
  readonly depan: Float32Array;
  readonly belakang: Float32Array;
  readonly penyet = new Pegas(0);
  readonly melar = new Pegas(1);
  private sumbu = 0;
  private goyangX = new Pegas(0);
  private goyangY = new Pegas(0);
  /** Sisa penyok setelah diremas kuat, hilang saat Reset Bentuk ditekan. */
  penyok = 0;

  // Isi squishy di kisi: pergeseran, kecepatan, bekas yang belum pulih, dan dalamnya lekukan.
  private ux = new Float32Array(N * N);
  private uy = new Float32Array(N * N);
  private vx = new Float32Array(N * N);
  private vy = new Float32Array(N * N);
  private bekasX = new Float32Array(N * N);
  private bekasY = new Float32Array(N * N);
  private lekuk = new Float32Array(N * N);
  private padat = new Float32Array(N * N);
  // Dorongan jari untuk gambar ini.
  private bobot = new Float32Array(N * N);
  private tujuX = new Float32Array(N * N);
  private tujuY = new Float32Array(N * N);
  private tujuLekuk = new Float32Array(N * N);
  // Nilai kisi yang dihaluskan ke jaring gambar.
  private rapat = [0, 1, 2, 3].map(() => new Float32Array(JARING * JARING));
  private titik = { x: 0, y: 0, tebal: 1 };

  constructor(
    private asal: Float32Array,
    private lembut: number,
  ) {
    this.depan = asal.slice();
    this.belakang = asal.slice();
  }

  /** Lebar badan searah tarikan dibanding ukuran asalnya. */
  get jangkauan() {
    return Math.max(this.melar.nilai, 1.3);
  }

  maju(dt: number, masukan: Masukan) {
    const { lembut } = this;
    const { tekan, melar, jari, tenang } = masukan;
    this.penyok = Math.max(this.penyok, batasi((tekan - 0.5) * 0.028 * lembut, 0, 0.07));

    // Ditekan: cepat mengikuti jari. Dilepas: kembali sesuai kelembutan.
    const tujuan = Math.max(tekan, this.penyok);
    const naik = tujuan > this.penyet.nilai;
    const kaku = naik ? 420 : 190 / lembut ** 1.15;
    const pantul = tenang ? 2 : naik ? 1.7 : 0.75;
    this.penyet.maju(tujuan, kaku, pantul * Math.sqrt(kaku), dt);

    const ditarik = Math.abs(melar - 1) > 0.02;
    if (ditarik) this.sumbu = masukan.sumbu;
    const kakuTarik = ditarik ? 500 : 420 / lembut ** 0.6;
    this.melar.maju(melar, kakuTarik, (tenang ? 2 : ditarik ? 1.8 : 0.5) * Math.sqrt(kakuTarik), dt);

    const ayun = tenang ? 0 : 0.012 * lembut;
    const kakuGoyang = 260 / Math.sqrt(lembut);
    this.goyangX.maju(batasi(-masukan.dorongX * ayun, -0.3, 0.3), kakuGoyang, 0.45 * Math.sqrt(kakuGoyang), dt);
    this.goyangY.maju(batasi(-masukan.dorongY * ayun, -0.3, 0.3), kakuGoyang, 0.45 * Math.sqrt(kakuGoyang), dt);

    this.siapkanBentuk();
    this.dorong(jari);
    this.alirkan(dt, tenang);
    this.bentuk();
  }

  /** Menghapus semua penyok dan memberi goyangan kecil sebagai tanda. */
  reset(tenang: boolean) {
    for (const a of [this.ux, this.uy, this.vx, this.vy, this.bekasX, this.bekasY, this.lekuk]) a.fill(0);
    this.penyok = 0;
    this.penyet.nilai = 0;
    this.penyet.laju = tenang ? 0 : 7;
    this.melar.nilai = 1;
    this.melar.laju = 0;
  }

  private bentukBesar = { p: 0, dalam: 0, m: 1, tipis: 1, pinggang: 0, himpit: 0, cos: 1, sin: 0 };

  private siapkanBentuk() {
    const b = this.bentukBesar;
    b.p = batasi(this.penyet.nilai, -0.35, 1.15);
    b.dalam = 0.2 + 0.042 * this.lembut;
    b.m = batasi(this.melar.nilai, 0.42, MELAR_PENUH + 0.3);
    b.tipis = b.m > 1 ? 1 / Math.sqrt(b.m) : b.m ** -0.3;
    b.pinggang = batasi((b.m - 1) * 0.3, 0, 0.42);
    b.himpit = batasi(1 - b.m, 0, 0.6);
    b.cos = Math.cos(this.sumbu);
    b.sin = Math.sin(this.sumbu);
  }

  /** Titik di badan asal menjadi posisinya setelah diremas, ditarik, dan digoyang. */
  private pindah(ax: number, ay: number) {
    const { p, dalam, m, tipis, pinggang, himpit, cos, sin } = this.bentukBesar;
    // Diremas: bagian tengah paling tergencet, isinya lari dan membulat di kedua ujung kepalan.
    const ujung = Math.min(1, 4 * ax * ax);
    const x = ax * (1 + dalam * 0.62 * p);
    const y = ay * (1 - dalam * p * (1.1 - 0.5 * ujung));

    // Ditarik atau dihimpit searah sumbu. Volume dijaga kira-kira tetap.
    const s = x * cos + y * sin;
    const t = y * cos - x * sin;
    const ramping = tipis * (1 - pinggang * (1 - Math.min(1, 4 * s * s)));
    const luar = Math.min(1, 4 * t * t);
    const ss = s * m * (1 + 0.7 * himpit * luar);
    const tt = t * ramping;

    const o = this.titik;
    o.x = ss * cos - tt * sin + this.goyangX.nilai * (ay + 0.5);
    o.y = ss * sin + tt * cos + this.goyangY.nilai * ay;
    o.tebal = (1 + dalam * p * (0.1 + 0.6 * ujung)) * (himpit ? 1 + himpit * (0.3 + 0.7 * luar) : ramping);
    return o;
  }

  /** Mencatat ke mana jari ingin mendorong isi squishy. */
  private dorong(jari: Tekanan[]) {
    const { ux, uy, bobot, tujuX, tujuY, tujuLekuk } = this;
    bobot.fill(0);
    tujuX.fill(0);
    tujuY.fill(0);
    tujuLekuk.fill(0);
    if (!jari.length) return;
    const kedalaman = 0.085 + 0.024 * this.lembut;
    for (let i = 0; i < N * N; i++) {
      const o = this.pindah((i % N) * H - 0.5, 0.5 - ((i / N) | 0) * H);
      const x = o.x + ux[i];
      const y = o.y + uy[i];
      let lekuk = 0;
      for (const j of jari) {
        const luas = j.jari * 2.6;
        const lx = j.bx - j.ax;
        const ly = j.by - j.ay;
        const t = batasi(((x - j.ax) * lx + (y - j.ay) * ly) / (lx * lx + ly * ly + 1e-6));
        const dx = x - j.ax - lx * t;
        const dy = y - j.ay - ly * t;
        if (dx > luas || dx < -luas || dy > luas || dy < -luas) continue;
        const d = Math.hypot(dx, dy);
        if (d >= luas) continue;
        const dekat = 1 - d / luas;
        const w = j.kuat * dekat;
        const geser = (w * j.jari * 1.15) / Math.max(d, 0.45 * j.jari);
        bobot[i] += w;
        tujuX[i] += w * (ux[i] + dx * geser);
        tujuY[i] += w * (uy[i] + dy * geser);
        const r = d / j.jari;
        lekuk = Math.max(lekuk, Math.exp(-r * r * 0.75) * j.kuat * kedalaman);
      }
      tujuLekuk[i] = lekuk;
      if (bobot[i] > 0) {
        tujuX[i] /= bobot[i];
        tujuY[i] /= bobot[i];
        bobot[i] = Math.min(bobot[i], 1.5);
      }
    }
  }

  /** Menggerakkan isi squishy: kenyal, tidak bisa dimampatkan begitu saja, dan pulih pelan. */
  private alirkan(dt: number, tenang: boolean) {
    const { ux, uy, vx, vy, bekasX, bekasY, bobot, tujuX, tujuY, lekuk, tujuLekuk, padat, lembut } = this;
    const pulang = 420 / lembut ** 0.9;
    const kenyal = 5;
    const mampat = 4.5;
    const kental = 0.03;
    const tangan = 1900;
    const redam = (tenang ? 2 : 0.7) * Math.sqrt(pulang);
    const langkah = Math.ceil(dt / LANGKAH);
    const h = dt / langkah;
    const h2 = 1 / (H * H);
    const d2 = 1 / (2 * H);

    for (let n = 0; n < langkah; n++) {
      for (let r = 0, i = 0; r < N; r++) {
        const atas = r ? -N : 0;
        const bawah = r < N - 1 ? N : 0;
        for (let k = 0; k < N; k++, i++) {
          const kiri = k ? -1 : 0;
          const kanan = k < N - 1 ? 1 : 0;
          padat[i] = (ux[i + kanan] - ux[i + kiri] + uy[i + atas] - uy[i + bawah]) * d2;
        }
      }
      for (let r = 0, i = 0; r < N; r++) {
        const atas = r ? -N : 0;
        const bawah = r < N - 1 ? N : 0;
        for (let k = 0; k < N; k++, i++) {
          const a = i + (k ? -1 : 0);
          const b = i + (k < N - 1 ? 1 : 0);
          const c = i + atas;
          const d = i + bawah;
          const w = tangan * bobot[i];
          const gx =
            (kenyal * (ux[a] + ux[b] + ux[c] + ux[d] - 4 * ux[i]) + kental * (vx[a] + vx[b] + vx[c] + vx[d] - 4 * vx[i])) * h2 +
            mampat * (padat[b] - padat[a]) * d2 -
            pulang * (ux[i] - bekasX[i]) +
            w * (tujuX[i] - ux[i]);
          const gy =
            (kenyal * (uy[a] + uy[b] + uy[c] + uy[d] - 4 * uy[i]) + kental * (vy[a] + vy[b] + vy[c] + vy[d] - 4 * vy[i])) * h2 +
            mampat * (padat[c] - padat[d]) * d2 -
            pulang * (uy[i] - bekasY[i]) +
            w * (tujuY[i] - uy[i]);
          const rem = 1 / (1 + redam * h + w * h * h + (w ? 30 * h : 0));
          vx[i] = (vx[i] + gx * h) * rem;
          vy[i] = (vy[i] + gy * h) * rem;
        }
      }
      for (let i = 0; i < N * N; i++) {
        ux[i] += vx[i] * h;
        uy[i] += vy[i] * h;
      }
    }

    // Banyak jari sekaligus tidak boleh membuat badannya membesar. Isinya hanya berpindah tempat.
    let keluar = 0;
    for (let i = 0; i < N * N; i++) keluar += ux[i] * ((i % N) * H - 0.5) + uy[i] * (0.5 - ((i / N) | 0) * H);
    keluar = Math.max(0, keluar / (N * N * RATA_KUADRAT)) * 0.9;
    for (let i = 0; i < N * N; i++) {
      ux[i] -= keluar * ((i % N) * H - 0.5);
      uy[i] -= keluar * (0.5 - ((i / N) | 0) * H);
      // Makin jauh terdorong makin berat, supaya isinya tidak terlipat.
      const jauh = (ux[i] * ux[i] + uy[i] * uy[i]) / (GESER_PENUH * GESER_PENUH);
      if (jauh > 0.2) {
        const rem = (1 + jauh * jauh) ** -0.25;
        ux[i] *= rem;
        uy[i] *= rem;
      }
    }

    const ingat = 1 - Math.exp(-dt * (1.2 + 0.5 * lembut));
    const lupa = Math.exp((-dt * 3.6) / lembut ** 1.1);
    const tekan = 1 - Math.exp(-dt * 26);
    const naik = 1 - Math.exp((-dt * 11) / lembut ** 1.1);
    for (let i = 0; i < N * N; i++) {
      // Hanya bagian yang sedang ditekan yang membekas.
      const b = ingat * Math.min(1, bobot[i] * 2);
      bekasX[i] = (bekasX[i] + (0.8 * ux[i] - bekasX[i]) * b) * lupa;
      bekasY[i] = (bekasY[i] + (0.8 * uy[i] - bekasY[i]) * b) * lupa;
      lekuk[i] += (tujuLekuk[i] - lekuk[i]) * (tujuLekuk[i] > lekuk[i] ? tekan : naik);
    }
  }

  private bentuk() {
    const { asal, depan, belakang, rapat, padat } = this;
    haluskan(this.ux, rapat[0]);
    haluskan(this.uy, rapat[1]);
    haluskan(padat, rapat[2]);
    haluskan(this.lekuk, rapat[3]);
    const [ux, uy, sebar, lekuk] = rapat;
    for (let i = 0, t = 0; i < asal.length; i += 3, t++) {
      const o = this.pindah(asal[i], asal[i + 1]);
      const az = asal[i + 2];
      depan[i] = belakang[i] = o.x + ux[t];
      depan[i + 1] = belakang[i + 1] = o.y + uy[t];
      // Isi yang berdesakan menebal, yang merenggang menipis.
      const sesak = sebar[t] < 0 ? 1 + 0.75 * halus(0, 0.9, -sebar[t]) : 1 - 0.35 * halus(0, 0.9, sebar[t]);
      const z = az * o.tebal * sesak;
      // Lekukan tidak boleh menembus sisi belakang.
      depan[i + 2] = Math.max(z - lekuk[t] * Math.min(1, az * 12), -z * 0.6);
      belakang[i + 2] = -z;
    }
  }
}

/** Kisi ke jaring gambar. Titik di antaranya melengkung mulus, jadi kilapnya tidak patah-patah. */
function haluskan(dari: Float32Array, ke: Float32Array) {
  const J = JARING;
  for (let r = 0; r < N; r++) {
    const a = r * N;
    const b = 2 * r * J;
    for (let k = 0; k < N; k++) ke[b + 2 * k] = dari[a + k];
    for (let k = 0; k < N - 1; k++) {
      const p = dari[a + Math.max(0, k - 1)];
      const q = dari[a + Math.min(N - 1, k + 2)];
      ke[b + 2 * k + 1] = (9 * (dari[a + k] + dari[a + k + 1]) - p - q) / 16;
    }
  }
  for (let r = 0; r < N - 1; r++) {
    const b = (2 * r + 1) * J;
    const atas = 2 * Math.max(0, r - 1) * J;
    const bawah = 2 * Math.min(N - 1, r + 2) * J;
    for (let k = 0; k < J; k++) ke[b + k] = (9 * (ke[b - J + k] + ke[b + J + k]) - ke[atas + k] - ke[bawah + k]) / 16;
  }
}
