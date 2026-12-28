import { InteractiveSegmenter } from '@mediapipe/tasks-vision';
import { kanvasKerja, model, WASM } from './berkasMediapipe';
import type { DariPemotong, KePemotong } from './pemotong';

const siap = InteractiveSegmenter.createFromOptions(WASM, {
  baseOptions: { modelAssetPath: model('magic_touch.tflite'), delegate: 'CPU' },
  canvas: kanvasKerja(),
  outputConfidenceMasks: true,
  outputCategoryMask: false,
});
siap.catch(() => {}); // Dilaporkan lewat ketukan pertama.

let gambar: ImageData | undefined;

async function kerjakan(data: KePemotong): Promise<DariPemotong> {
  if (data.jenis === 'gambar') {
    gambar = data.gambar;
    return { id: data.id };
  }
  const pemotong = await siap;
  if (!gambar) throw new Error('Gambar belum dikirim');
  const hasil = pemotong.segment(gambar, { keypoint: { x: data.x, y: data.y } });
  const barang = hasil.confidenceMasks!.at(-1)!;
  const topeng = { nilai: barang.getAsFloat32Array().slice(), lebar: barang.width, tinggi: barang.height };
  hasil.close();
  return { id: data.id, topeng };
}

self.onmessage = async ({ data }: MessageEvent<KePemotong>) => {
  try {
    const jawaban = await kerjakan(data);
    self.postMessage(jawaban, { transfer: jawaban.topeng ? [jawaban.topeng.nilai.buffer] : [] });
  } catch (e) {
    self.postMessage({ id: data.id, gagal: String(e) } satisfies DariPemotong);
  }
};
