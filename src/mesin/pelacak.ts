/** Satu tangan dari MediaPipe: 21 titik, masing-masing x, y, z berurutan. */
export interface TanganMentah {
  /** Posisi di gambar, 0 sampai 1. */
  titik: number[];
  /** Posisi dalam meter, dihitung dari tengah tangan. */
  dunia: number[];
  /** Tangan kanan pemain. */
  kanan: boolean;
}

export interface KePelacak {
  gambar: ImageBitmap;
  waktu: number;
}

export type DariPelacak =
  | { jenis: 'maju'; persen: number }
  | { jenis: 'siap' }
  | { jenis: 'gagal'; pesan: string }
  | { jenis: 'hasil'; tangan: TanganMentah[] };

export type StatusPelacak = 'memuat' | 'siap' | 'gagal';

/** Lebar gambar yang dikirim ke pelacak. Lebih kecil dari video supaya ringan. */
const LEBAR = 640;

/** Mengirim gambar kamera ke worker, satu per satu supaya tidak menumpuk. */
class Pelacak {
  status: StatusPelacak = 'memuat';
  /** Unduhan pertama bisa lama, jadi kemajuannya ditampilkan. */
  persen = 0;
  onHasil: (tangan: TanganMentah[]) => void = () => {};
  private worker?: Worker;
  private sibuk = false;
  private waktu = 1;
  private pendengar = new Set<() => void>();

  mulai() {
    if (this.worker) return;
    this.status = 'memuat';
    this.persen = 0;
    this.sibuk = false;
    const worker = new Worker(new URL('./pelacak.worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    worker.onerror = () => this.gagal();
    worker.onmessage = ({ data }: MessageEvent<DariPelacak>) => {
      if (data.jenis === 'maju') {
        this.persen = data.persen;
        this.ganti('memuat');
      } else if (data.jenis === 'siap') this.ganti('siap');
      else if (data.jenis === 'gagal') this.gagal(data.pesan);
      else {
        this.sibuk = false;
        this.onHasil(data.tangan);
      }
    };
  }

  /** Dipanggil untuk tiap gambar baru. Gambar dilewati kalau pelacak masih bekerja. */
  async kirim(video: HTMLVideoElement) {
    const { worker } = this;
    if (!worker || this.status !== 'siap' || this.sibuk || !video.videoWidth) return;
    this.sibuk = true;
    try {
      const lebar = Math.min(LEBAR, video.videoWidth);
      const gambar = await createImageBitmap(video, {
        resizeWidth: lebar,
        resizeHeight: Math.round((lebar * video.videoHeight) / video.videoWidth),
      });
      // MediaPipe menolak waktu yang tidak naik.
      this.waktu = Math.max(this.waktu + 1, Math.round(performance.now()));
      worker.postMessage({ gambar, waktu: this.waktu } satisfies KePelacak, [gambar]);
    } catch {
      this.sibuk = false; // Video sedang berganti; gambar berikutnya dicoba lagi.
    }
  }

  cobaLagi = () => {
    this.worker?.terminate();
    this.worker = undefined;
    this.mulai();
    this.ganti('memuat');
  };

  langganan = (ubah: () => void) => {
    this.pendengar.add(ubah);
    return () => void this.pendengar.delete(ubah);
  };

  baca = () => this.status;
  bacaPersen = () => this.persen;

  private gagal(pesan?: string) {
    console.error('Pelacak tangan berhenti.', pesan ?? '');
    this.worker?.terminate();
    this.worker = undefined;
    this.onHasil([]);
    this.ganti('gagal');
  }

  private ganti(status: StatusPelacak) {
    this.status = status;
    this.pendengar.forEach((p) => p());
  }
}

/** Hanya satu untuk seluruh game, karena memuat modelnya butuh waktu. */
export const pelacak = new Pelacak();
