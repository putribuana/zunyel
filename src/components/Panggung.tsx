import { useEffect, useImperativeHandle, useRef } from 'react';
import type { KeyboardEvent, PointerEvent, Ref } from 'react';
import type { Squishy } from '../data/squishy';
import { Panggung as Mesin, type KeadaanPanggung } from '../mesin/panggung';
import gaya from './Panggung.module.css';

export interface KendaliPanggung {
  reset: () => void;
  ambilFoto: () => HTMLCanvasElement | null;
}

interface Props {
  ref: Ref<KendaliPanggung>;
  /** null sebentar saat ponsel berganti kamera. */
  stream: MediaStream | null;
  cermin: boolean;
  squishy: Squishy;
  /** false saat memotret dan memilih barang: video tetap jalan tanpa squishy. */
  main: boolean;
  onUbah: (keadaan: KeadaanPanggung) => void;
}

/** Video kamera pemain dengan squishy 3D di atasnya. */
export function Panggung({ ref, stream, cermin, squishy, main, onUbah }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);
  const mesin = useRef<Mesin | null>(null);

  useEffect(() => {
    const m = new Mesin(video.current!, kanvas.current!);
    m.petunjuk = () => {
      const kotak = kanvas.current!.getBoundingClientRect();
      const l = document.querySelector('[data-petunjuk]')?.getBoundingClientRect();
      return l
        ? { x: l.left + l.width / 2 - kotak.left, y: l.top + l.height / 2 - kotak.top }
        : { x: kotak.width / 2, y: kotak.height / 2 };
    };
    mesin.current = m;
    return () => {
      m.tutup();
      mesin.current = null;
    };
  }, []);

  useEffect(() => {
    const v = video.current!;
    v.srcObject = stream;
    v.play().catch(() => {}); // Dicoba lagi sendiri oleh atribut autoplay.
    return () => {
      v.srcObject = null;
    };
  }, [stream]);

  useEffect(() => {
    mesin.current!.onUbah = onUbah;
  }, [onUbah]);
  useEffect(() => mesin.current!.setCermin(cermin), [cermin]);
  useEffect(() => {
    mesin.current!.aktif = main;
  }, [main]);
  useEffect(() => {
    mesin.current!.setSquishy(squishy).catch(() => console.error('Gambar squishy tidak bisa dibuka.'));
  }, [squishy]);

  useImperativeHandle(ref, () => ({
    reset: () => mesin.current?.reset(),
    ambilFoto: () => mesin.current?.ambilFoto() ?? null,
  }));

  // Spasi langsung bekerja selama tidak ada tombol atau tautan yang sedang dipilih.
  useEffect(() => {
    if (!main) return;
    const spasi = (ditekan: boolean) => (e: globalThis.KeyboardEvent) => {
      if (e.key !== ' ' || (ditekan && document.activeElement !== document.body)) return;
      if (ditekan) e.preventDefault(); // Halaman tidak ikut tergulir.
      mesin.current?.tekanTombol(ditekan);
    };
    const turun = spasi(true);
    const naik = spasi(false);
    const pergi = () => mesin.current?.tekanTombol(false);
    window.addEventListener('keydown', turun);
    window.addEventListener('keyup', naik);
    window.addEventListener('blur', pergi);
    return () => {
      window.removeEventListener('keydown', turun);
      window.removeEventListener('keyup', naik);
      window.removeEventListener('blur', pergi);
      pergi();
    };
  }, [main]);

  const titik = (e: PointerEvent) => {
    const kotak = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - kotak.left, y: e.clientY - kotak.top };
  };
  const tombol = (ditekan: boolean) => (e: KeyboardEvent) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    mesin.current?.tekanTombol(ditekan);
  };
  const lepas = () => mesin.current?.sentuh(null);

  return (
    <>
      <video
        ref={video}
        className={cermin ? `${gaya.video} ${gaya.cermin}` : gaya.video}
        autoPlay
        muted
        playsInline
        aria-label="Video dari kameramu"
      />
      <button
        type="button"
        className={gaya.area}
        aria-label={`Pencet squishy ${squishy.nama}`}
        disabled={!main}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          mesin.current?.sentuh(titik(e));
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) mesin.current?.sentuh(titik(e));
        }}
        onPointerUp={lepas}
        onPointerCancel={lepas}
        onKeyDown={tombol(true)}
        onKeyUp={tombol(false)}
        onBlur={() => mesin.current?.tekanTombol(false)}
      >
        <canvas ref={kanvas} className={gaya.kanvas} />
      </button>
    </>
  );
}
