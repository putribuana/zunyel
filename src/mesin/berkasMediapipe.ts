import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url';
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url';

/** Alamat lengkap, karena worker tidak selalu punya alamat dasar yang sama dengan halaman. */
const penuh = (alamat: string) => new URL(alamat, self.location.origin).href;

/** File WebAssembly dari paket yang terpasang, jadi tidak mengunduh dari CDN. */
export const WASM = { wasmLoaderPath: penuh(wasmLoaderPath), wasmBinaryPath: penuh(wasmBinaryPath) };

export const model = (nama: string) => penuh(`${import.meta.env.BASE_URL}model/${nama}`);

/**
 * Diberikan langsung ke MediaPipe. Tanpa ini, di Chrome iPhone dan Safari lama
 * MediaPipe mencoba membuat elemen <canvas>, padahal worker tidak punya halaman.
 */
export const kanvasKerja = () => new OffscreenCanvas(1, 1);
