import type { Squishy } from '../data/squishy';
import { Badan, HIMPIT_PENUH, MELAR_PENUH, type Tekanan } from './badan';
import { buatBantal } from './bantal';
import { LukisSquishy, type Letak } from './lukisSquishy';
import { pelacak } from './pelacak';
import { batasi, DaftarTangan, halus, type Bidang, type Tangan, type Titik } from './tangan';

/** Lebar squishy dalam meter kalau berada di telapak. */
const LEBAR_SQUISHY = 0.125;
/** Setelah tangan hilang, squishy menunggu selama ini sebelum mengecil. */
const LAMA_TUNGGU = 1000;
/** Tangan yang hilang di tengah gambar biasanya hanya tertutup, jadi ditunggu lebih lama. */
const LAMA_TUNGGU_TENGAH = 1800;
const TEBAL_JARI = 0.02;

/** Jari mana yang ada di depan squishy, per tangan. Diputuskan tegas supaya jarinya tidak tampak tembus. */
interface DepanTangan {
  nilai: number[];
  tujuan: number[];
  /** Ruas pangkal jari yang ikut di depan, dengan keputusan yang sama tegasnya. */
  pangkal: number[];
  tujuanPangkal: number[];
  /** 1 = punggung tangan menghadap kamera, seluruh tangan ada di depan squishy. */
  punggung: number;
  balik: number;
  /** Seberapa rapat jari melingkupi squishy, 0 sampai 1. Berubah pelan supaya remasannya tidak melompat. */
  remas: number;
}

export interface KeadaanPanggung {
  /** Tangan yang terlihat kamera saat ini. */
  jumlah: 0 | 1 | 2;
  /** Squishy sedang ada di tangan. */
  tampak: boolean;
  /** Kedua tangan sedang memegang squishy. */
  ditarik: boolean;
}

export const AWAL: KeadaanPanggung = { jumlah: 0, tampak: false, ditarik: false };

interface Partikel extends Titik {
  vx: number;
  vy: number;
  besar: number;
  umur: number;
  lama: number;
  warna: string;
  bintang: boolean;
}

const WARNA = ['#ffb8dc', '#ffe81a', '#ffffff', '#b8f500'];
const jarak = (a: Titik, b: Titik) => Math.hypot(a.x - b.x, a.y - b.y);

/** Memutar sudut lewat jalan terpendek. */
const selisihSudut = (tujuan: number, dari: number) => Math.atan2(Math.sin(tujuan - dari), Math.cos(tujuan - dari));

/**
 * Menggabungkan video, tangan, dan squishy. Kanvasnya transparan dan berada di
 * atas video: bagian squishy yang tertutup jari dihapus, sehingga jari asli
 * pemain dari video terlihat di depannya.
 */
export class Panggung {
  onUbah: (k: KeadaanPanggung) => void = () => {};
  /** Lingkaran "Angkat tanganmu" di layar, tempat squishy mengecil saat tangan hilang. */
  petunjuk: () => Titik = () => ({ x: this.lebar / 2, y: this.tinggi / 2 });
  aktif = true;

  private c: CanvasRenderingContext2D;
  private lukis = new LukisSquishy();
  private topeng = document.createElement('canvas');
  private bayang = document.createElement('canvas');
  private skalaLapisan = 0.5;
  private depanJari = new Map<number, DepanTangan>();
  private lebar = 1;
  private tinggi = 1;
  private rasio = 1;
  private perluUkur = false;
  private cermin = true;

  private daftar = new DaftarTangan();
  private badan?: Badan;
  private idSquishy = '';
  private muatan = 0;

  private pemegang: number | null = null;
  private kedua: number | null = null;
  private tolak: number | null = null;
  private jarakAwal = 1;
  private ukuranTarik = 1;
  private ukuranAwal = 1;
  private urutanTarik: [number, number] = [0, 0];
  /** Arah garis antara dua tangan di layar, sekarang dan saat mulai memegang. */
  private garis = 0;
  private garisAwal = 0;
  private putaranAwal = 0;
  /** Selisih letak saat tangan pemegang berganti. Mengecil ke nol, jadi squishy tidak meloncat. */
  private sisa = { x: 0, y: 0, ukuran: 0, putaran: 0 };
  private pegangLalu = '';
  /** Naik ke 1 saat tangan yang berdempetan tidak terlihat: berarti sedang meremas bersama. */
  private tersembunyi = 0;
  private terbukaSejak = 0;
  /** Tangan yang sudah menggenggam selama tarikan ini. */
  private menggenggam = new Set<number>();
  private terakhirPegang = -Infinity;

  private letak: Letak = { x: 0, y: 0, ukuran: 1, putaran: 0, miringX: 0, miringY: 0 };
  private muncul = 0;
  private lajuMuncul = 0;
  private tampak = false;
  private tekanLalu = 0;
  private tekanAkhir = 0;
  private mekar = 0;
  private penunjuk: Titik | null = null;
  private papanKetik = false;
  private partikel: Partikel[] = [];

  private bingkai = 0;
  private lalu = 0;
  private waktuVideo = -1;
  private keadaan = AWAL;
  private tenang = window.matchMedia('(prefers-reduced-motion: reduce)');
  private pengamat: ResizeObserver;

  constructor(
    private video: HTMLVideoElement,
    private kanvas: HTMLCanvasElement,
  ) {
    this.c = kanvas.getContext('2d')!;
    this.pengamat = new ResizeObserver(() => {
      // Mengubah ukuran mengosongkan kanvas, jadi ditunda sampai tepat sebelum digambar lagi.
      this.perluUkur = true;
    });
    this.pengamat.observe(kanvas);
    this.ukur();
    pelacak.onHasil = (tangan) => this.daftar.terima(this.aktif ? tangan : [], performance.now());
    this.bingkai = requestAnimationFrame(this.maju);
  }

  tutup() {
    cancelAnimationFrame(this.bingkai);
    this.pengamat.disconnect();
    pelacak.onHasil = () => {};
    this.muatan++;
    this.lukis.tutup();
  }

  setCermin(cermin: boolean) {
    if (this.cermin === cermin) return;
    this.cermin = cermin;
    this.daftar.jejak = [];
  }

  /** Mengganti squishy. Yang baru muncul di tangan dengan goyangan. */
  async setSquishy(s: Squishy) {
    if (s.gambar === this.idSquishy) return;
    this.idSquishy = s.gambar;
    const nomor = ++this.muatan;
    const gambar = new Image();
    gambar.src = s.gambar;
    await gambar.decode();
    if (nomor !== this.muatan) return;
    const bantal = buatBantal(gambar);
    this.lukis.pasang(bantal, { kilap: s.kilap ?? 0.35, timbul: s.timbul ?? 0 });
    this.badan = new Badan(bantal.asal, s.lembut);
    this.muncul = 0;
    this.lajuMuncul = 0;
  }

  reset() {
    this.badan?.reset(this.tenang.matches);
    if (this.kedua !== null) this.lepasKedua(this.kedua);
  }

  /** Menekan dengan mouse atau sentuhan. null berarti dilepas. */
  sentuh(titik: Titik | null) {
    this.penunjuk = titik && this.tampak && jarak(titik, this.letak) < this.letak.ukuran * 0.62 ? titik : null;
  }

  tekanTombol(ditekan: boolean) {
    this.papanKetik = ditekan;
  }

  /** Gambar kamera persis seperti yang terlihat pemain, setajam videonya. */
  ambilFoto(): HTMLCanvasElement | null {
    const { videoWidth: vw, videoHeight: vh } = this.video;
    if (!vw) return null;
    const tutup = Math.max(this.lebar / vw, this.tinggi / vh);
    const skala = Math.min(1 / tutup, 1280 / Math.max(this.lebar, this.tinggi));
    const k = document.createElement('canvas');
    k.width = Math.round(this.lebar * skala);
    k.height = Math.round(this.tinggi * skala);
    const c = k.getContext('2d')!;
    c.translate(k.width / 2, k.height / 2);
    c.scale((this.cermin ? -1 : 1) * tutup * skala, tutup * skala);
    c.drawImage(this.video, -vw / 2, -vh / 2);
    return k;
  }

  private ukur() {
    this.perluUkur = false;
    const { clientWidth, clientHeight } = this.kanvas;
    if (!clientWidth || !clientHeight) return;
    this.lebar = clientWidth;
    this.tinggi = clientHeight;
    this.rasio = Math.min(window.devicePixelRatio || 1, 1.75);
    this.kanvas.width = Math.round(clientWidth * this.rasio);
    this.kanvas.height = Math.round(clientHeight * this.rasio);
    // Topeng jari cukup tajam supaya tepinya tidak tampak tembus, tetapi dibatasi supaya ringan di ponsel.
    this.skalaLapisan = Math.min(0.75 * this.rasio, 1);
    for (const k of [this.topeng, this.bayang]) {
      k.width = Math.ceil(clientWidth * this.skalaLapisan);
      k.height = Math.ceil(clientHeight * this.skalaLapisan);
    }
    this.lukis.ukur(clientWidth, clientHeight, this.rasio);
  }

  private maju = (kini: number) => {
    this.bingkai = requestAnimationFrame(this.maju);
    const dt = batasi((kini - this.lalu) / 1000, 0.001, 0.05);
    this.lalu = kini;

    const { video } = this;
    if (this.aktif && video.readyState >= 2 && video.currentTime !== this.waktuVideo) {
      this.waktuVideo = video.currentTime;
      void pelacak.kirim(video);
    }

    if (this.perluUkur) this.ukur();
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.c.clearRect(0, 0, this.kanvas.width, this.kanvas.height);
    if (!this.aktif || !video.videoWidth) {
      this.partikel = [];
      return this.kabari([], kini);
    }

    this.daftar.buangLama(kini);
    const bidang: Bidang = {
      lebar: this.lebar,
      tinggi: this.tinggi,
      videoLebar: video.videoWidth,
      videoTinggi: video.videoHeight,
      cermin: this.cermin,
    };
    const tangan = this.daftar.jejak
      .map((j) => {
        j.luncurkan(dt, kini);
        return j.baca(bidang);
      })
      // Video terpotong oleh bingkai, terutama di ponsel. Tangan di luar bingkai tidak dihitung.
      .filter(({ pusat: { x, y } }) => x > 0 && y > 0 && x < this.lebar && y < this.tinggi);

    const bertumpuk =
      this.kedua !== null &&
      [this.pemegang, this.kedua].some((id) => {
        const j = this.daftar.cari(id);
        return j !== undefined && j.terlewat > 1 && this.daftar.tertutup(j, kini);
      });
    this.tersembunyi += (Number(bertumpuk) - this.tersembunyi) * (1 - Math.exp(-dt * 11));
    this.atur(tangan, kini);
    if (this.badan) this.gerakkan(tangan, dt, kini);
    this.kabari(tangan, kini);
  };

  /** Menentukan tangan mana yang memegang squishy. */
  private atur(tangan: Tangan[], kini: number) {
    const ada = (id: number | null) => tangan.find((t) => t.id === id);

    if (!ada(this.pemegang)) {
      // Kalau satu tangan hilang saat menarik, squishy ikut tangan yang masih ada.
      const pengganti = ada(this.kedua) ?? [...tangan].sort((a, b) => b.pikselPerMeter - a.pikselPerMeter)[0];
      this.pemegang = pengganti?.id ?? null;
      this.kedua = null;
    }
    if (!ada(this.kedua)) this.kedua = null;

    const satu = ada(this.pemegang);
    if (satu) this.terakhirPegang = this.daftar.cari(satu.id)!.terlihat;
    const lain = tangan.find((t) => t.id !== this.pemegang);
    if (!satu || !lain || !this.tampak) return;

    const dekat = jarak(lain.pusat, this.letak) / this.letak.ukuran;
    const pegang = (t: Tangan) => Math.max(t.genggam, t.cubit);
    if (this.kedua === null) {
      if (this.tolak === lain.id && (dekat > 1.4 || pegang(lain) > 0.35)) this.tolak = null;
      if (dekat < 1 && this.tolak !== lain.id) {
        this.kedua = lain.id;
        this.ukuranTarik = this.ukuranAwal = this.letak.ukuran;
        // Kedua tangan bisa sudah rapat saat terbaca. Jaraknya tetap dihitung dari squishy yang belum dihimpit.
        this.jarakAwal = Math.max(jarak(satu.pusat, lain.pusat), 0.85 * this.letak.ukuran);
        this.urutanTarik = satu.pusat.x < lain.pusat.x ? [satu.id, lain.id] : [lain.id, satu.id];
        this.garis = this.garisAwal = this.arahGaris(satu, lain);
        this.putaranAwal = this.letak.putaran;
        this.terbukaSejak = 0;
        this.menggenggam.clear();
      }
      return;
    }

    const melar = this.hitungMelar(satu, lain);
    // Telapak yang dari awal santai tetap menarik. Hanya genggaman yang dibuka yang melepas.
    for (const t of [satu, lain]) if (pegang(t) > 0.25) this.menggenggam.add(t.id);
    const terbuka = [satu, lain].find((t) => this.menggenggam.has(t.id) && pegang(t) < 0.12);
    if (terbuka) this.terbukaSejak ||= kini;
    else this.terbukaSejak = 0;
    if (melar >= MELAR_PENUH) this.lepasKedua(lain.id);
    else if (terbuka && melar > 1.08 && kini - this.terbukaSejak > 120) this.lepasKedua(terbuka.id);
  }

  private arahGaris(a: Tangan, b: Tangan) {
    const [kiri, kanan] = a.id === this.urutanTarik[0] ? [a, b] : [b, a];
    return Math.atan2(kanan.pusat.y - kiri.pusat.y, kanan.pusat.x - kiri.pusat.x);
  }

  private hitungMelar(a: Tangan, b: Tangan) {
    // Telapak memegang di dalam tepi squishy, jadi panjangnya jarak telapak ditambah pegangan.
    const pegangan = 0.55 * this.ukuranTarik;
    const melar = batasi((jarak(a.pusat, b.pusat) + pegangan) / (this.jarakAwal + pegangan), HIMPIT_PENUH, MELAR_PENUH);
    return melar + (Math.min(melar, 0.62) - melar) * this.tersembunyi;
  }

  private lepasKedua(id: number) {
    if (id === this.pemegang) this.pemegang = this.kedua;
    this.kedua = null;
    this.tolak = id;
  }

  private gerakkan(tangan: Tangan[], dt: number, kini: number) {
    const badan = this.badan!;
    const { letak } = this;
    const satu = tangan.find((t) => t.id === this.pemegang);
    const dua = tangan.find((t) => t.id === this.kedua);
    const tanpaPelacak = pelacak.status === 'gagal';
    const sisi = Math.min(this.lebar, this.tinggi);

    let tujuan: Letak;
    let melar = 1;
    let tekan = 0;
    let pegang: Tangan[] = [];
    const { x: px, y: py } = letak;
    const diTepi = Math.min(px, this.lebar - px) < 0.12 * this.lebar || Math.min(py, this.tinggi - py) < 0.12 * this.tinggi;
    const tunggu = diTepi ? LAMA_TUNGGU : LAMA_TUNGGU_TENGAH;
    const tampak = Boolean(satu) || tanpaPelacak || kini - this.terakhirPegang < tunggu;

    if (satu && dua) {
      pegang = [satu, dua];
      melar = this.hitungMelar(satu, dua);
      // Himpitan sudah memipihkan badannya, jadi genggaman hanya menambah sedikit.
      tekan = 0.2 * (satu.genggam + dua.genggam) * batasi(2 * melar - 1);
      // Saat kedua tangan hampir bertumpuk arahnya tidak jelas, jadi putarannya ditahan.
      const jelas = halus(0.25, 0.7, jarak(satu.pusat, dua.pusat) / this.ukuranTarik);
      this.garis += selisihSudut(this.arahGaris(satu, dua), this.garis) * (1 - Math.exp(-dt * 24 * jelas));
      // Ukurannya pelan-pelan mengikuti jarak tangan ke kamera. Tangan yang bertumpuk sering
      // terbaca terlalu besar, jadi perubahannya dibatasi.
      const lebar = ((satu.pikselPerMeter + dua.pikselPerMeter) / 2) * LEBAR_SQUISHY;
      const dekat = batasi(batasi(lebar, 0.8 * this.ukuranAwal, 1.25 * this.ukuranAwal), 0.12 * sisi, 0.8 * sisi);
      this.ukuranTarik += (dekat - this.ukuranTarik) * (1 - Math.exp(-dt * 1.5));
      tujuan = {
        x: (satu.pusat.x + dua.pusat.x) / 2,
        y: (satu.pusat.y + dua.pusat.y) / 2,
        ukuran: this.ukuranTarik,
        putaran: this.putaranAwal + this.garis - this.garisAwal,
        miringX: 0,
        miringY: 0,
      };
    } else if (satu) {
      pegang = [satu];
      tekan = Math.max(halus(0.1, 0.85, satu.genggam), 0.45 * satu.cubit);
      const ukuran = batasi(satu.pikselPerMeter * LEBAR_SQUISHY, 0.12 * sisi, 0.8 * sisi);
      // Sedikit ke arah jari, supaya duduk di tengah telapak dan pangkal jari. Saat dikepal, masuk ke telapak.
      const geser = (0.13 - 0.1 * tekan) * ukuran;
      const miring = 0.55 * halus(-0.2, 0.3, satu.menghadap);
      tujuan = {
        x: satu.pusat.x + Math.sin(satu.putaran) * geser,
        y: satu.pusat.y - Math.cos(satu.putaran) * geser,
        ukuran,
        putaran: satu.putaran,
        miringX: batasi(satu.miringX * miring, -0.6, 0.6),
        miringY: batasi(satu.miringY * miring, -0.6, 0.6),
      };
    } else if (tanpaPelacak) {
      tujuan = { ...this.petunjuk(), ukuran: 0.4 * sisi, putaran: 0, miringX: 0, miringY: 0 };
    } else {
      // Menunggu di posisi terakhir, lalu mengecil ke lingkaran petunjuk.
      tujuan = tampak ? { ...letak } : { ...letak, ...this.petunjuk() };
      // Kepalan yang tertutup tetap menggenggam, squishy tidak tiba-tiba mengembang.
      tekan = tampak ? this.tekanAkhir * Math.exp(-dt * 0.8) : 0;
    }
    const depan = this.hadapkan(pegang, dt);
    if (satu) {
      // Jari yang melingkupi squishy dari depan ikut meremasnya, walau kepalannya tidak terbaca.
      // Paling jauh 0,5: sekadar memegang tidak meninggalkan bekas, meremas sungguhan iya.
      // Saat dihimpit dua tangan, himpitannya yang memipihkan, jadi bagian ini memudar.
      const genggaman = 0.5 * halus(0.3, 0.85, depan.get(satu.id)!.remas);
      tekan = Math.max(tekan, dua ? genggaman * batasi(2 * melar - 1) : genggaman);
    }
    this.tekanAkhir = tekan;

    // Pencetan mouse atau spasi menambah remasan yang sudah ada, supaya selalu terasa.
    if (this.penunjuk || this.papanKetik) tekan = Math.max(tekan, 0.75, Math.min(1, tekan + 0.4));

    const baru = tampak && !this.tampak;
    if (baru) Object.assign(letak, tujuan);
    this.tampak = tampak;

    const pemegang = `${satu?.id ?? ''},${dua?.id ?? ''}`;
    const { sisa } = this;
    if (baru || !tampak) sisa.x = sisa.y = sisa.ukuran = sisa.putaran = 0;
    else if (pemegang !== this.pegangLalu) {
      sisa.x = letak.x - tujuan.x;
      sisa.y = letak.y - tujuan.y;
      sisa.ukuran = letak.ukuran - tujuan.ukuran;
      sisa.putaran = selisihSudut(letak.putaran, tujuan.putaran);
    }
    this.pegangLalu = pemegang;
    const susut = Math.exp(-dt * 8);
    tujuan.x += sisa.x *= susut;
    tujuan.y += sisa.y *= susut;
    tujuan.ukuran += sisa.ukuran *= susut;
    tujuan.putaran += sisa.putaran *= susut;

    const xLalu = letak.x;
    const yLalu = letak.y;
    const k = 1 - Math.exp(-dt * (tampak ? 34 : 7));
    const kPelan = 1 - Math.exp(-dt * 14);
    letak.x += (tujuan.x - letak.x) * k;
    letak.y += (tujuan.y - letak.y) * k;
    letak.ukuran += (tujuan.ukuran - letak.ukuran) * kPelan;
    letak.putaran += selisihSudut(tujuan.putaran, letak.putaran) * (1 - Math.exp(-dt * 20));
    letak.miringX += (tujuan.miringX - letak.miringX) * kPelan;
    letak.miringY += (tujuan.miringY - letak.miringY) * kPelan;

    this.munculkan(tampak ? 1 : 0, dt);
    if (this.muncul < 0.01 && !tampak) {
      this.tekanLalu = 0;
      this.lukisPartikel(dt);
      return;
    }

    // Dikepal dua tangan, isinya terdesak keluar sehingga tetap menyembul di luar kepalan.
    const himpit = batasi((1 - melar) / (1 - HIMPIT_PENUH));
    this.mekar += (0.2 * himpit - this.mekar) * (1 - Math.exp(-dt * 12));
    const ukuran = letak.ukuran * Math.max(this.muncul, 0.001) * (1 + this.mekar);
    const jari = this.tekananJari(pegang, ukuran, himpit, depan);
    // Kecepatan di layar diputar ke arah badan supaya goyangannya benar saat tangan miring.
    const vx = (letak.x - xLalu) / dt / ukuran;
    const vy = (letak.y - yLalu) / dt / ukuran;
    const cos = Math.cos(letak.putaran);
    const sin = Math.sin(letak.putaran);
    badan.maju(dt, {
      tekan,
      melar,
      sumbu: letak.putaran - this.garis,
      dorongX: baru ? 0 : vx * cos + vy * sin,
      dorongY: baru ? 0 : vx * sin - vy * cos,
      jari,
      tenang: this.tenang.matches,
    });

    this.keluarkanPartikel(tekan, ukuran, pegang);
    this.gambarSquishy({ ...letak, ukuran }, pegang, Math.max(halus(0.2, 0.8, tekan), himpit), depan);
    this.lukisPartikel(dt);
  }

  private munculkan(tujuan: number, dt: number) {
    if (this.tenang.matches) {
      this.muncul = tujuan;
      return;
    }
    const kaku = tujuan ? 260 : 120;
    const redam = (tujuan ? 0.62 : 2) * Math.sqrt(kaku);
    for (let i = 0; i < 4; i++) {
      this.lajuMuncul += (kaku * (tujuan - this.muncul) - redam * this.lajuMuncul) * (dt / 4);
      this.muncul = Math.max(0, this.muncul + this.lajuMuncul * (dt / 4));
    }
  }

  private keBadan(t: Titik, ukuran: number): Titik {
    const dx = (t.x - this.letak.x) / ukuran;
    const dy = (t.y - this.letak.y) / ukuran;
    const cos = Math.cos(this.letak.putaran);
    const sin = Math.sin(this.letak.putaran);
    return { x: dx * cos + dy * sin, y: dx * sin - dy * cos };
  }

  /**
   * Jari mana yang ada di depan squishy. Jari yang lurus terbaring di bawahnya; jari yang
   * menekuk, merapat ke telapak, atau mendekat ke kamera ada di depannya. Keputusannya tegas
   * dengan dua ambang supaya tidak berkedip, lalu dilunakkan sekejap supaya tidak meloncat.
   */
  private hadapkan(pegang: Tangan[], dt: number) {
    for (const id of this.depanJari.keys()) if (!pegang.some((t) => t.id === id)) this.depanJari.delete(id);
    const k = 1 - Math.exp(-dt * 30);
    const kPelan = 1 - Math.exp(-dt * 8);
    for (const t of pegang) {
      let d = this.depanJari.get(t.id);
      const baru = !d;
      if (!d) this.depanJari.set(t.id, (d = { nilai: [1, 0, 0, 0, 0], tujuan: [1, 0, 0, 0, 0], pangkal: [0, 0, 0, 0, 0], tujuanPangkal: [0, 0, 0, 0, 0], punggung: 0, balik: 0, remas: 0 }));
      if (t.menghadap < -0.22) d.balik = 1;
      else if (t.menghadap > -0.08) d.balik = 0;
      d.punggung += (d.balik - d.punggung) * (baru ? 1 : k);
      let jumlah = 0;
      t.jari.forEach((j, n) => {
        if (n === 0) return; // Ibu jari selalu di sisi pemain.
        // Jari yang ujungnya lebih jauh dari kamera daripada telapak sedang terbaring, bukan menekuk.
        const lengkung = Math.max(
          halus(0.06, 0.25, j.tekuk),
          halus(0.1, 0.4, j.tutup) * halus(-0.25, -0.05, j.dalam),
          halus(0.22, 0.5, j.dalam),
        );
        jumlah += lengkung;
        if (lengkung > 0.6) d.tujuan[n] = 1;
        else if (lengkung < 0.15) d.tujuan[n] = 0;
        d.nilai[n] += (d.tujuan[n] - d.nilai[n]) * (baru ? 1 : k);
        // Ruas pangkal menyatu dengan telapak, jadi baru ikut di depan kalau sendinya jelas lebih dekat ke kamera.
        if (!d.tujuan[n] || j.besar[1] < 1.1) d.tujuanPangkal[n] = 0;
        else if (j.besar[1] > 1.22) d.tujuanPangkal[n] = 1;
        d.pangkal[n] += (d.tujuanPangkal[n] - d.pangkal[n]) * (baru ? 1 : k);
      });
      d.remas += (jumlah / 4 - d.remas) * (baru ? 1 : kPelan);
    }
    return this.depanJari;
  }

  /**
   * Ruas jari yang ada di depan squishy atau menekuk ke arah telapak mendorong isinya ke
   * sela-sela jari. Saat dihimpit dua tangan, jari yang hampir lurus pun ikut menekan.
   */
  private tekananJari(pegang: Tangan[], ukuran: number, himpit: number, depan: Map<number, DepanTangan>): Tekanan[] {
    const hasil: Tekanan[] = [];
    const tambah = (a: Titik, b: Titik, jari: number, kuat: number) => {
      const p = this.keBadan(a, ukuran);
      const q = this.keBadan(b, ukuran);
      hasil.push({ ax: p.x, ay: p.y, bx: q.x, by: q.y, jari, kuat });
    };
    for (const t of pegang) {
      // Dari balik punggung tangan hanya sebagian tekanannya yang terlihat.
      const sisi = 0.55 + 0.45 * halus(-0.3, 0.1, t.menghadap);
      const jejari = (0.011 * t.pikselPerMeter) / ukuran;
      const d = depan.get(t.id)!.nilai;
      t.jari.forEach((j, n) => {
        // Ibu jari hanya menekan kalau menekuk, karena ia selalu dianggap di depan.
        const kuat = Math.max(halus(0.1, 0.6, j.tekuk), 0.7 * himpit, n ? 0.95 * d[n] : 0) * sisi;
        if (kuat < 0.02) return;
        tambah(j.ruas[2], j.ruas[3], (jejari * (j.besar[2] + j.besar[3])) / 2, kuat);
        tambah(j.ruas[1], j.ruas[2], (jejari * (j.besar[1] + j.besar[2])) / 2, kuat * 0.75);
      });
    }
    if (this.penunjuk) tambah(this.penunjuk, this.penunjuk, 0.12, 1);
    return hasil;
  }

  private gambarSquishy(letak: Letak, pegang: Tangan[], remas: number, depan: Map<number, DepanTangan>) {
    const { c, rasio } = this;
    this.lukis.gambar(this.badan!, letak);

    // Hanya kotak di sekitar squishy yang disalin, supaya ringan di layar besar.
    const r = letak.ukuran * (0.5 * this.badan!.jangkauan + 0.65);
    const x0 = Math.floor(batasi(letak.x - r, 0, this.lebar) * rasio);
    const y0 = Math.floor(batasi(letak.y - r, 0, this.tinggi) * rasio);
    const w = Math.ceil(batasi(letak.x + r, 0, this.lebar) * rasio) - x0;
    const h = Math.ceil(batasi(letak.y + r, 0, this.tinggi) * rasio) - y0;
    if (w < 2 || h < 2) return;

    if (pegang.length) this.gambarBayangan(letak, pegang, depan);
    c.drawImage(this.lukis.kanvas, x0, y0, w, h, x0, y0, w, h);
    if (pegang.length) this.tutupiJari(pegang, remas, depan);
  }

  /** Bayangan squishy di telapak dan jari di belakangnya. Dinding di belakang pemain tidak ikut gelap. */
  private gambarBayangan({ x, y, ukuran, putaran }: Letak, pegang: Tangan[], depan: Map<number, DepanTangan>) {
    const k = this.siapkanLapisan(this.bayang);
    k.strokeStyle = k.fillStyle = '#000';
    for (const t of pegang) {
      const tebal = 0.9 * TEBAL_JARI * t.pikselPerMeter;
      const { nilai, punggung } = depan.get(t.id)!;
      this.isiTelapak(k, t, tebal);
      // Jari yang ada di depan squishy tidak kena bayangannya; pangkalnya tetap, karena menyatu dengan telapak.
      t.jari.forEach((j, n) => {
        for (let i = 0; i < (Math.max(punggung, nilai[n]) > 0.5 ? 1 : 3); i++) garis(k, j.ruas[i], j.ruas[i + 1], tebal, '#000');
      });
    }
    k.globalCompositeOperation = 'source-in';
    k.translate(x, y + 0.05 * ukuran);
    k.rotate(this.kedua === null ? putaran : this.garis);
    k.scale(this.badan!.melar.nilai, 0.94);
    const r = 0.62 * ukuran;
    const g = k.createRadialGradient(0, 0, 0.55 * r, 0, 0, r);
    g.addColorStop(0, 'rgba(50,18,20,0.36)');
    g.addColorStop(1, 'rgba(50,18,20,0)');
    k.fillStyle = g;
    k.fillRect(-9 * r, -9 * r, 18 * r, 18 * r);
    k.globalCompositeOperation = 'source-over';

    const { c, rasio } = this;
    c.setTransform(rasio, 0, 0, rasio, 0, 0);
    c.drawImage(this.bayang, 0, 0, this.lebar, this.tinggi);
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Lapisan bantu yang sedikit lebih kasar dari layar: lebih ringan dan tepinya sedikit lembut. */
  private siapkanLapisan(kanvas: HTMLCanvasElement) {
    const k = kanvas.getContext('2d')!;
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.clearRect(0, 0, kanvas.width, kanvas.height);
    k.setTransform(this.skalaLapisan, 0, 0, this.skalaLapisan, 0, 0);
    k.lineCap = k.lineJoin = 'round';
    return k;
  }

  private isiTelapak(k: CanvasRenderingContext2D, t: Tangan, tebal: number) {
    k.beginPath();
    t.telapak.forEach((p) => k.lineTo(p.x, p.y));
    k.closePath();
    k.lineWidth = tebal;
    k.fill();
    k.stroke();
  }

  /** Menghapus squishy di area jari yang ada di depannya. Saat diremas, isinya menyembul melewati tepi jari. */
  private tutupiJari(pegang: Tangan[], remas: number, depan: Map<number, DepanTangan>) {
    const topeng = this.siapkanLapisan(this.topeng);
    const bayang = this.siapkanLapisan(this.bayang);

    for (const t of pegang) {
      const tebal = TEBAL_JARI * t.pikselPerMeter * (1 - 0.2 * remas);
      const { nilai, pangkal, punggung } = depan.get(t.id)!;
      t.jari.forEach((j, n) => {
        const depanJari = Math.max(punggung, nilai[n]);
        if (depanJari < 0.02) return;
        for (let i = 0; i < 3; i++) {
          const kuat = i ? depanJari : Math.max(punggung, pangkal[n]);
          if (kuat < 0.02) continue;
          // Ruas yang lebih dekat ke kamera tampak lebih besar daripada telapak.
          const lebar = tebal * [1.12, 1, 1, 0.94, 0.84][n] * [1.04, 1, 0.92][i] * ((j.besar[i] + j.besar[i + 1]) / 2);
          garis(topeng, j.ruas[i], j.ruas[i + 1], lebar, `rgba(0,0,0,${kuat})`);
          // Bayangan sentuh yang tipis di sekeliling jari.
          for (const [tambah, alfa] of [[1.16, 0.16], [1.34, 0.08]]) {
            garis(bayang, j.ruas[i], j.ruas[i + 1], lebar * tambah, `rgba(60,20,30,${alfa * kuat})`);
          }
        }
      });
      if (punggung > 0.02) {
        topeng.fillStyle = topeng.strokeStyle = `rgba(0,0,0,${punggung})`;
        this.isiTelapak(topeng, t, tebal);
      }
    }

    const { c } = this;
    c.save();
    c.setTransform(this.rasio, 0, 0, this.rasio, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.drawImage(this.bayang, 0, 0.12 * TEBAL_JARI * pegang[0].pikselPerMeter, this.lebar, this.tinggi);
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(this.topeng, 0, 0, this.lebar, this.tinggi);
    c.restore();
  }

  private keluarkanPartikel(tekan: number, ukuran: number, pegang: Tangan[]) {
    const naik = tekan - this.tekanLalu;
    if (naik < 0) this.tekanLalu += naik * 0.2;
    if (naik < 0.12 || tekan < 0.2) return;
    this.tekanLalu = tekan;
    if (this.tenang.matches) return;
    const banyak = Math.min(this.lebar < 700 ? 3 : 6, Math.ceil(naik * 14));
    const asal = this.penunjuk ? [this.penunjuk] : pegang.flatMap((t) => t.jari.map((j) => j.ruas[3]));
    for (let i = 0; i < banyak && this.partikel.length < 40; i++) {
      const p = asal.length ? asal[(Math.random() * asal.length) | 0] : this.letak;
      const arah = Math.atan2(p.y - this.letak.y, p.x - this.letak.x) + (Math.random() - 0.5) * 1.4;
      const laju = ukuran * (0.5 + Math.random() * 0.7);
      this.partikel.push({
        x: this.letak.x + Math.cos(arah) * ukuran * 0.5,
        y: this.letak.y + Math.sin(arah) * ukuran * 0.42,
        vx: Math.cos(arah) * laju,
        vy: Math.sin(arah) * laju,
        besar: ukuran * (0.022 + Math.random() * 0.02),
        umur: 0,
        lama: 0.7 + Math.random() * 0.4,
        warna: WARNA[(Math.random() * WARNA.length) | 0],
        bintang: Math.random() < 0.35,
      });
    }
  }

  private lukisPartikel(dt: number) {
    const { c } = this;
    c.save();
    c.setTransform(this.rasio, 0, 0, this.rasio, 0, 0);
    c.lineWidth = 2.5;
    c.strokeStyle = '#111111';
    this.partikel = this.partikel.filter((p) => (p.umur += dt) < p.lama);
    for (const p of this.partikel) {
      const rem = Math.exp(-dt * 3.2);
      p.vx *= rem;
      p.vy *= rem;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const t = p.umur / p.lama;
      c.globalAlpha = 1 - halus(0.6, 1, t);
      c.fillStyle = p.warna;
      c.beginPath();
      const r = p.besar * (0.5 + 0.5 * halus(0, 0.25, t));
      if (p.bintang) {
        for (let i = 0; i < 10; i++) {
          const s = (i * Math.PI) / 5 - Math.PI / 2;
          const rr = r * (i % 2 ? 0.65 : 1.45);
          c.lineTo(p.x + Math.cos(s) * rr, p.y + Math.sin(s) * rr);
        }
        c.closePath();
      } else c.arc(p.x, p.y, r, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.restore();
  }

  private kabari(tangan: Tangan[], kini: number) {
    // Titik indikator padam lebih cepat daripada tangan dilupakan, tetapi tidak berkedip.
    const jumlah = tangan.filter((t) => {
      const j = this.daftar.cari(t.id)!;
      return kini - j.terlihat < 300 || this.daftar.tertutup(j, kini);
    }).length as 0 | 1 | 2;
    const baru: KeadaanPanggung = { jumlah, tampak: this.aktif && this.tampak, ditarik: this.kedua !== null };
    const { keadaan } = this;
    if (baru.jumlah !== keadaan.jumlah || baru.tampak !== keadaan.tampak || baru.ditarik !== keadaan.ditarik) {
      this.keadaan = baru;
      this.onUbah(baru);
    }
  }
}

function garis(c: CanvasRenderingContext2D, a: Titik, b: Titik, lebar: number, warna: string) {
  c.strokeStyle = warna;
  c.lineWidth = lebar;
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.stroke();
}
