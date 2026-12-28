const SISI = 1280;

/** Foto yang siap dipilih barangnya. */
export interface Foto {
  gambar: HTMLCanvasElement;
  /** Tempat barang kemungkinan besar berada, 0 sampai 1. */
  tebakan: { x: number; y: number };
  /** Diambil dari kamera depan yang tampil seperti cermin. */
  cermin: boolean;
  asal: 'kamera' | 'galeri';
}

/** Membuka gambar dari perangkat. Gambarnya tidak diunggah ke mana pun. */
export async function bukaGambar(berkas: File): Promise<Foto> {
  const asli = await createImageBitmap(berkas);
  const skala = Math.min(1, SISI / Math.max(asli.width, asli.height));
  const gambar = document.createElement('canvas');
  gambar.width = Math.max(1, Math.round(asli.width * skala));
  gambar.height = Math.max(1, Math.round(asli.height * skala));
  const c = gambar.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(asli, 0, 0, gambar.width, gambar.height);
  asli.close();
  return { gambar, tebakan: { x: 0.5, y: 0.5 }, cermin: false, asal: 'galeri' };
}
