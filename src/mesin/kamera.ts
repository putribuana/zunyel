export type StatusKamera =
  | 'meminta' // Menunggu pemain menekan Izinkan.
  | 'menyala' // Izin sudah ada, video sedang dibuka.
  | 'hidup'
  | 'ditolak'
  | 'tanpa-kamera'
  | 'dipakai'
  | 'tidak-aman'
  | 'gagal';

export type ArahKamera = 'depan' | 'belakang';

/** Ponsel dan tablet, tegak maupun mendatar. Laptop hanya punya kamera depan. */
export const ADA_KAMERA_BELAKANG = window.matchMedia('(pointer: coarse)').matches;

export interface KeadaanKamera {
  status: StatusKamera;
  stream: MediaStream | null;
  arah: ArahKamera;
}

let keadaan: KeadaanKamera = { status: 'meminta', stream: null, arah: 'depan' };
let urutan = 0;
const pendengar = new Set<() => void>();

function ganti(baru: Partial<KeadaanKamera>) {
  keadaan = { ...keadaan, ...baru };
  pendengar.forEach((p) => p());
}

function sebab(e: unknown): StatusKamera {
  switch (e instanceof DOMException ? e.name : '') {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'ditolak';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'tanpa-kamera';
    case 'NotReadableError':
    case 'AbortError':
      return 'dipakai';
    default:
      return 'gagal';
  }
}

const matikan = (stream: MediaStream | null) => stream?.getTracks().forEach((t) => t.stop());

async function izin(): Promise<PermissionStatus | null> {
  try {
    return await navigator.permissions.query({ name: 'camera' as PermissionName });
  } catch {
    return null; // Sebagian browser belum bisa ditanya soal izin kamera.
  }
}

/** Menyalakan kamera. Browser menampilkan pertanyaan izin kalau belum pernah diizinkan. */
export async function nyalakanKamera(arah: ArahKamera = 'depan') {
  const nomor = ++urutan;
  if (!navigator.mediaDevices?.getUserMedia) return ganti({ status: 'tidak-aman' });

  // Ponsel umumnya hanya bisa membuka satu kamera, jadi yang lama dimatikan dulu.
  matikan(keadaan.stream);
  const sudahDiizinkan = keadaan.stream !== null || (await izin())?.state === 'granted';
  if (nomor !== urutan) return;
  ganti({ status: sudahDiizinkan ? 'menyala' : 'meminta', stream: null, arah });

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: arah === 'depan' ? 'user' : 'environment',
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    });
    if (nomor !== urutan) return matikan(stream);
    // Kamera dicabut atau izinnya ditarik saat bermain.
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      if (keadaan.stream === stream) ganti({ status: 'gagal', stream: null });
    });
    ganti({ status: 'hidup', stream });
  } catch (e) {
    if (nomor === urutan) ganti({ status: sebab(e), stream: null });
  }
}

export const kamera = {
  langganan(ubah: () => void) {
    pendengar.add(ubah);
    return () => void pendengar.delete(ubah);
  },
  baca: () => keadaan,
};

let sudahMulai = false;

/** Dipanggil sekali saat halaman dibuka: kamera langsung diminta tanpa menekan tombol. */
export function mulaiKamera() {
  if (sudahMulai) return;
  sudahMulai = true;
  void nyalakanKamera();

  // Begitu izin diberikan lewat pengaturan browser, atau kamera dicolokkan, coba lagi.
  void izin().then((s) => {
    if (s) s.onchange = () => s.state === 'granted' && keadaan.status === 'ditolak' && void nyalakanKamera();
  });
  navigator.mediaDevices?.addEventListener('devicechange', () => {
    if (keadaan.status === 'tanpa-kamera' || keadaan.status === 'gagal') void nyalakanKamera();
  });
}
