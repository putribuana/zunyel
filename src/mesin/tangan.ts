import type { TanganMentah } from './pelacak';

export interface Titik {
  x: number;
  y: number;
}

export interface Bidang {
  lebar: number;
  tinggi: number;
  videoLebar: number;
  videoTinggi: number;
  cermin: boolean;
}

/** Posisi di video (0 sampai 1) ke piksel layar. Video menutupi bidang seperti object-fit: cover. */
export function kePanggung(x: number, y: number, b: Bidang): Titik {
  const skala = Math.max(b.lebar / b.videoLebar, b.tinggi / b.videoTinggi);
  const px = (b.cermin ? 0.5 - x : x - 0.5) * b.videoLebar * skala;
  return { x: b.lebar / 2 + px, y: b.tinggi / 2 + (y - 0.5) * b.videoTinggi * skala };
}

export const batasi = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
export const halus = (a: number, b: number, n: number) => {
  const t = batasi((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Saringan One Euro: tenang saat tangan diam, tetap cepat saat tangan bergerak. */
class OneEuro {
  private x?: number;
  /** Kecepatan yang sudah dihaluskan, per detik. */
  dx = 0;
  constructor(
    private minimum: number,
    private beta: number,
  ) {}

  saring(baru: number, dt: number) {
    if (this.x === undefined) return (this.x = baru);
    const alfa = (potong: number) => 1 / (1 + 1 / (2 * Math.PI * potong * dt));
    this.dx += alfa(1) * ((baru - this.x) / dt - this.dx);
    this.x += alfa(this.minimum + this.beta * Math.abs(this.dx)) * (baru - this.x);
    return this.x;
  }
}

const JARI = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;
const TELAPAK = [0, 5, 9, 13, 17];

type V3 = [number, number, number];
const ambil = (a: number[], i: number): V3 => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]];
const kurang = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const silang = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const panjang = (a: V3) => Math.hypot(a[0], a[1], a[2]) || 1e-6;
const sudut = (a: V3, b: V3) =>
  (Math.acos(batasi((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (panjang(a) * panjang(b)), -1, 1)) * 180) / Math.PI;

export interface Jari {
  /** Pangkal, ruas, dan ujung jari dalam piksel layar. */
  ruas: Titik[];
  /** 0 = lurus, 1 = menekuk ke telapak. Dari titik 3D, kurang terbaca saat tangan dekat kamera. */
  tekuk: number;
  /** 0 = ujungnya jauh dari telapak seperti tangan terbuka, 1 = sampai ke tengah telapak. Dari gambar 2D. */
  tutup: number;
  /** Seberapa jauh ujungnya lebih dekat ke kamera daripada telapak, dalam panjang telapak. */
  dalam: number;
  /** Pembesaran tiap titik ruas karena lebih dekat ke kamera daripada telapak. */
  besar: number[];
}

/** Jarak ujung jari ke tengah telapak saat tangan terbuka, dalam panjang telapak. */
const TERBUKA = [1, 1.2, 1.1, 1, 0.87];

export interface Tangan {
  id: number;
  /** Tengah telapak dalam piksel layar. */
  pusat: Titik;
  /** Berapa piksel layar untuk satu meter di jarak tangan ini. */
  pikselPerMeter: number;
  /** Arah pergelangan ke jari tengah dalam radian, 0 = tegak ke atas. */
  putaran: number;
  /** Miringnya telapak ke samping dan ke depan, -1 sampai 1. */
  miringX: number;
  miringY: number;
  /** 1 = telapak menghadap kamera, -1 = punggung tangan. */
  menghadap: number;
  /** 0 = tangan terbuka, 1 = mengepal. */
  genggam: number;
  /** 1 = ibu jari dan telunjuk bertemu. */
  cubit: number;
  jari: Jari[];
  /** Garis luar telapak, untuk menutupi squishy saat punggung tangan di depan. */
  telapak: Titik[];
}

/** Perkiraan lama pelacak memproses satu gambar, dalam detik. */
const TERLAMBAT = 0.07;

/** Tangan yang diikuti dari satu gambar ke gambar berikutnya. */
export class JejakTangan {
  titik: number[];
  dunia: number[];
  terlihat: number;
  /** Posisi yang digambar, meluncur ke hasil pelacak terakhir di antara dua gambar kamera. */
  private tampil: number[];
  private saringan: OneEuro[];
  private putaran = 0;
  /** Berapa hasil pelacak berturut-turut yang tidak memuat tangan ini. */
  terlewat = 0;
  /** Terakhir kali terlihat berdempetan dengan tangan lain. */
  rapat = -Infinity;
  /** Pelacak kadang salah menebak kanan atau kiri, jadi yang dipakai suara terbanyak. */
  private suaraKanan: number;
  /** 0 setelah tangan muncul lagi di tempat lain, naik ke 1 supaya posisinya menyusul dengan mulus. */
  private mantap = 1;
  private menghadap?: number;
  private skala?: number;
  private dt = 1 / 60;

  constructor(
    readonly id: number,
    mentah: TanganMentah,
    kini: number,
  ) {
    this.titik = mentah.titik.slice();
    this.dunia = mentah.dunia.slice();
    this.terlihat = kini;
    this.tampil = this.titik.slice();
    this.suaraKanan = mentah.kanan ? 0.5 : -0.5;
    this.saringan = mulaiSaring(this.titik);
  }

  get kanan() {
    return this.suaraKanan > 0;
  }

  perbarui(mentah: TanganMentah, kini: number) {
    const jeda = (kini - this.terlihat) / 1000;
    const pindah = Math.hypot(mentah.titik[27] - this.titik[27], mentah.titik[28] - this.titik[28]) / (this.telapak || 1);
    if (jeda > 0.4 || (jeda > 0.12 && pindah > 1.2)) {
      // Muncul lagi setelah tertutup: kecepatan lama tidak berlaku lagi.
      this.saringan = mulaiSaring(mentah.titik);
      this.titik = mentah.titik.slice();
      if (pindah > 0.3) this.mantap = 0;
    } else {
      const dt = batasi(jeda, 1 / 120, 0.2);
      this.titik = mentah.titik.map((n, i) => this.saringan[i].saring(n, dt));
    }
    this.dunia = this.dunia.map((n, i) => n + (mentah.dunia[i] - n) * 0.55);
    this.suaraKanan = batasi(this.suaraKanan + (mentah.kanan ? 0.25 : -0.25), -1, 1);
    this.terlihat = kini;
    this.terlewat = 0;
  }

  /** Tangan yang tertutup ikut bergerak bersama tangan pasangannya. */
  geser(dx: number, dy: number) {
    this.titik = this.titik.map((n, i) => (i % 3 === 0 ? n + dx : i % 3 === 1 ? n + dy : n));
  }

  /** Panjang telapak di gambar, untuk menilai jarak ke tangan lain. */
  get telapak() {
    return Math.hypot(this.titik[27] - this.titik[0], this.titik[28] - this.titik[1]);
  }

  /**
   * Hasil pelacak datang lebih jarang dan sedikit terlambat dibanding gambar di
   * layar. Selama tangan bergerak, posisinya diteruskan sesuai kecepatannya.
   */
  luncurkan(dt: number, kini: number) {
    const umur = (kini - this.terlihat) / 1000;
    const laju = Math.hypot(this.saringan[27].dx, this.saringan[28].dx); // Pangkal jari tengah.
    const maju = Math.min(umur + TERLAMBAT, 0.16) * halus(0.08, 0.4, laju) * (1 - halus(0.16, 0.26, umur));
    this.dt = dt;
    this.mantap = Math.min(1, this.mantap + dt * 4);
    const k = 1 - Math.exp(-dt * (9 + 39 * this.mantap ** 2));
    this.tampil = this.tampil.map((n, i) => n + (this.titik[i] + this.saringan[i].dx * maju - n) * k);
  }

  get tengah(): Titik {
    let x = 0;
    let y = 0;
    for (const i of TELAPAK) {
      x += this.titik[i * 3] / 5;
      y += this.titik[i * 3 + 1] / 5;
    }
    return { x, y };
  }

  baca(b: Bidang): Tangan {
    const layar = Array.from({ length: 21 }, (_, i) => kePanggung(this.tampil[i * 3], this.tampil[i * 3 + 1], b));
    const dunia = Array.from({ length: 21 }, (_, i) => ambil(this.dunia, i));
    const pusat = rata(TELAPAK.map((i) => layar[i]));

    // Sebaran telapak di layar dibanding sebarannya dalam meter memberi jarak tangan.
    const mx = TELAPAK.reduce((n, i) => n + dunia[i][0], 0) / 5;
    const my = TELAPAK.reduce((n, i) => n + dunia[i][1], 0) / 5;
    let diLayar = 0;
    let diDunia = 0;
    for (const i of TELAPAK) {
      diLayar += (layar[i].x - pusat.x) ** 2 + (layar[i].y - pusat.y) ** 2;
      diDunia += (dunia[i][0] - mx) ** 2 + (dunia[i][1] - my) ** 2;
    }
    // Tangan yang menekuk atau sebagian tertutup membuat ukurannya berdenyut, jadi diredam.
    const skala = Math.sqrt(diLayar / Math.max(diDunia, 1e-5)) / b.lebar;
    this.skala = this.skala ? this.skala + (skala - this.skala) * (1 - Math.exp(-this.dt * 7)) : skala;
    const pikselPerMeter = this.skala * b.lebar;

    // Kalau jari menunjuk ke kamera, arahnya tidak jelas, jadi arah terakhir dipakai.
    const ax = layar[9].x - layar[0].x;
    const ay = layar[9].y - layar[0].y;
    if (Math.hypot(ax, ay) > 0.045 * pikselPerMeter) this.putaran = Math.atan2(ax, -ay);

    const normal = silang(kurang(dunia[5], dunia[0]), kurang(dunia[17], dunia[0]));
    const besar = panjang(normal);
    // Untuk tangan kanan di gambar yang tidak dicerminkan, normal ini menjauhi kamera.
    const arah = (this.kanan ? -1 : 1) / besar;
    const cermin = b.cermin ? -1 : 1;
    const hadap = normal[2] * arah;
    this.menghadap = this.menghadap === undefined ? hadap : this.menghadap + (hadap - this.menghadap) * (1 - Math.exp(-this.dt * 10));

    // Kedalaman dari pelacak memakai skala lebar gambar. Titik yang lebih dekat ke kamera
    // daripada telapak tampak lebih besar, kira-kira seperti lensa ponsel pada umumnya.
    const kali = b.videoLebar * Math.max(b.lebar / b.videoLebar, b.tinggi / b.videoTinggi);
    const zTelapak = TELAPAK.reduce((n, i) => n + this.titik[i * 3 + 2], 0) / 5;
    const pembesaran = (i: number) => batasi(0.85 / Math.max(0.85 + this.titik[i * 3 + 2] - zTelapak, 0.05), 0.75, 1.8);
    const telapakLayar = Math.max(
      Math.hypot(layar[9].x - layar[0].x, layar[9].y - layar[0].y),
      1.3 * Math.hypot(layar[5].x - layar[17].x, layar[5].y - layar[17].y),
      1,
    );
    const jari = JARI.map((ruas, n) => {
      const ujung = layar[ruas[3]];
      const jauh = Math.hypot(ujung.x - pusat.x, ujung.y - pusat.y) / telapakLayar / TERBUKA[n];
      return {
        ruas: ruas.map((i) => layar[i]),
        tekuk: n ? tekukJari(dunia, ruas) : 0,
        tutup: n ? halus(0.97, 0.4, jauh) : 0,
        dalam: ((zTelapak - this.titik[ruas[3] * 3 + 2]) * kali) / telapakLayar,
        besar: ruas.map((i) => pembesaran(i)),
      };
    });
    // Ibu jari dianggap menekuk kalau ujungnya mendekati tengah telapak.
    const ujung = kurang(dunia[4], rata3(TELAPAK.map((i) => dunia[i])));
    jari[0].tekuk = 1 - halus(0.045, 0.08, panjang(ujung));

    return {
      id: this.id,
      pusat,
      pikselPerMeter,
      putaran: this.putaran,
      miringX: -normal[0] * arah * cermin,
      miringY: -normal[1] * arah,
      menghadap: this.menghadap,
      genggam: (jari[1].tekuk + jari[2].tekuk + jari[3].tekuk + jari[4].tekuk) / 4,
      cubit: 1 - halus(0.025, 0.055, panjang(kurang(dunia[4], dunia[8]))),
      jari,
      telapak: [0, 1, 2, 5, 9, 13, 17].map((i) => layar[i]),
    };
  }
}

/** Jumlah tekukan di tiga sendi. Tangan santai sekitar 60 derajat, kepalan di atas 200. */
function tekukJari(d: V3[], [a, b, c, e]: readonly [number, number, number, number]) {
  const telapak = kurang(d[a], d[0]);
  const satu = kurang(d[b], d[a]);
  const dua = kurang(d[c], d[b]);
  const tiga = kurang(d[e], d[c]);
  return halus(75, 205, sudut(telapak, satu) + sudut(satu, dua) + sudut(dua, tiga));
}

function mulaiSaring(titik: number[]) {
  return titik.map((n) => {
    const s = new OneEuro(1.6, 6);
    s.saring(n, 1 / 30);
    return s;
  });
}

export function rata(t: Titik[]): Titik {
  return { x: t.reduce((n, p) => n + p.x, 0) / t.length, y: t.reduce((n, p) => n + p.y, 0) / t.length };
}
const rata3 = (t: V3[]): V3 =>
  [0, 1, 2].map((s) => t.reduce((n, p) => n + p[s], 0) / t.length) as V3;

/** Tangan yang hilang sesaat tetap diingat, supaya tarikan tidak putus. */
export const LAMA_INGAT = 500;
/**
 * Saat dua tangan meremas bersama, pelacak sering tidak melihat salah satu atau
 * keduanya karena saling menutupi. Tangan itu dianggap masih memegang selama ini.
 */
const LAMA_TERTUTUP = 1100;
const LAMA_TERTUTUP_SEMUA = 2400;
/** Dua tangan disebut berdempetan kalau jaraknya di bawah sekian kali panjang telapak. */
const DEMPET = 1.9;

/** Mencocokkan hasil pelacak dengan tangan yang sudah dikenal. */
export class DaftarTangan {
  jejak: JejakTangan[] = [];
  private nomor = 0;

  terima(mentah: TanganMentah[], kini: number) {
    const sisa = [...mentah];
    const tengah = (m: TanganMentah) => ({
      x: TELAPAK.reduce((n, i) => n + m.titik[i * 3], 0) / 5,
      y: TELAPAK.reduce((n, i) => n + m.titik[i * 3 + 1], 0) / 5,
    });
    const pasangan = this.jejak
      .flatMap((j) =>
        mentah.map((m) => ({
          j,
          m,
          // Tangan yang sama hampir selalu tetap kanan atau kiri. Ini membantu saat keduanya bersilang.
          jarak: Math.hypot(j.tengah.x - tengah(m).x, j.tengah.y - tengah(m).y) + (j.kanan === m.kanan ? 0 : 0.06),
        })),
      )
      .filter((p) => p.jarak < 0.3)
      .sort((a, b) => a.jarak - b.jarak);
    const sudah = new Set<JejakTangan>();
    const lama = new Map(this.jejak.map((j) => [j, j.tengah]));
    for (const { j, m } of pasangan) {
      if (sudah.has(j) || !sisa.includes(m)) continue;
      j.perbarui(m, kini);
      sudah.add(j);
      sisa.splice(sisa.indexOf(m), 1);
    }
    for (const j of this.jejak) {
      if (!sudah.has(j)) j.terlewat++;
      const teman = [...sudah].find((t) => t !== j);
      if (sudah.has(j) || !teman || !this.tertutup(j, kini)) continue;
      j.geser(teman.tengah.x - lama.get(teman)!.x, teman.tengah.y - lama.get(teman)!.y);
    }
    for (const m of sisa) this.jejak.push(new JejakTangan(++this.nomor, m, kini));

    const [a, b] = this.jejak.filter((j) => j.terlihat === kini);
    if (a && b && Math.hypot(a.tengah.x - b.tengah.x, a.tengah.y - b.tengah.y) < (DEMPET * (a.telapak + b.telapak)) / 2) {
      a.rapat = b.rapat = kini;
    }
  }

  /** Tidak terlihat, tetapi terakhir kali berdempetan dengan tangan lain. */
  tertutup(j: JejakTangan, kini: number) {
    if (j.terlihat - j.rapat > 250) return false;
    const sendiri = this.jejak.some((t) => t !== j && kini - t.terlihat < 250);
    return kini - j.terlihat < (sendiri ? LAMA_TERTUTUP : LAMA_TERTUTUP_SEMUA);
  }

  buangLama(kini: number) {
    this.jejak = this.jejak.filter((j) => kini - j.terlihat < LAMA_INGAT || this.tertutup(j, kini));
    // Paling banyak dua tangan; yang paling baru terlihat didahulukan.
    if (this.jejak.length > 2) {
      this.jejak = [...this.jejak].sort((a, b) => b.terlihat - a.terlihat).slice(0, 2);
    }
  }

  cari = (id: number | null) => this.jejak.find((j) => j.id === id);
}
