import { HandLandmarker } from '@mediapipe/tasks-vision';
import { kanvasKerja, model, WASM } from './berkasMediapipe';
import type { DariPelacak, KePelacak, TanganMentah } from './pelacak';
import { unduh } from './unduh';

const kirim = (pesan: DariPelacak) => self.postMessage(pesan);
let pelacak: HandLandmarker | undefined;

interface Berkas {
  wasm: string;
  model: Uint8Array;
}

/** Dua berkas besar, dengan kira-kira megabyte yang lewat jaringan dan ukuran jadinya. */
async function ambilBerkas(): Promise<Berkas> {
  const porsi = { wasm: { kirim: 3.1, penuh: 11.15e6, masuk: 0 }, model: { kirim: 7.8, penuh: 7.82e6, masuk: 0 } };
  let persen = -1;
  const catat = (nama: keyof typeof porsi) => (byte: number) => {
    porsi[nama].masuk = byte;
    const semua = Object.values(porsi);
    const total = semua.reduce((n, p) => n + p.kirim, 0);
    const masuk = semua.reduce((n, p) => n + p.kirim * Math.min(1, p.masuk / p.penuh), 0);
    // Angkanya tidak mundur walau unduhan diulang, dan 100 baru tercapai saat pelacak siap.
    const baru = Math.max(persen, Math.min(99, Math.floor((masuk / total) * 100)));
    if (baru !== persen) kirim({ jenis: 'maju', persen: (persen = baru) });
  };
  const [wasm, isiModel] = await Promise.all([
    unduh(WASM.wasmBinaryPath, catat('wasm')),
    unduh(model('hand_landmarker.task'), catat('model')),
  ]);
  return { wasm: URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })), model: isiModel };
}

async function buat(delegate: 'GPU' | 'CPU', berkas: Berkas) {
  // Pemuat yang sama tidak dijalankan dua kali oleh browser, jadi percobaan kedua butuh alamat lain.
  const wasm = {
    wasmLoaderPath: delegate === 'CPU' ? `${WASM.wasmLoaderPath}?cpu` : WASM.wasmLoaderPath,
    wasmBinaryPath: berkas.wasm,
  };
  const p = await HandLandmarker.createFromOptions(wasm, {
    baseOptions: { modelAssetBuffer: berkas.model, delegate },
    canvas: kanvasKerja(),
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  // Satu gambar kosong memastikan GPU benar-benar bisa dipakai, bukan hanya terbuka.
  p.detectForVideo(new ImageData(64, 64), 1);
  return p;
}

async function siapkan() {
  try {
    const berkas = await ambilBerkas();
    try {
      pelacak = await buat('GPU', berkas);
    } catch {
      pelacak = await buat('CPU', berkas);
    }
    URL.revokeObjectURL(berkas.wasm);
    kirim({ jenis: 'siap' });
  } catch (e) {
    kirim({ jenis: 'gagal', pesan: String(e) });
  }
}

const datar = (titik: { x: number; y: number; z: number }[]) => titik.flatMap((t) => [t.x, t.y, t.z]);

self.onmessage = ({ data }: MessageEvent<KePelacak>) => {
  const tangan: TanganMentah[] = [];
  try {
    const hasil = pelacak?.detectForVideo(data.gambar, data.waktu);
    hasil?.landmarks.forEach((titik, i) => {
      tangan.push({
        titik: datar(titik),
        dunia: datar(hasil.worldLandmarks[i]),
        kanan: hasil.handedness[i]?.[0]?.categoryName === 'Right',
      });
    });
  } catch (e) {
    kirim({ jenis: 'gagal', pesan: String(e) });
    return;
  } finally {
    data.gambar.close();
  }
  kirim({ jenis: 'hasil', tangan });
};

void siapkan();
