import { useEffect, useRef, useState } from 'react';
import { Adegan, DiKamera } from '../components/Kamera';
import { BarisTombol } from '../components/Kontrol';
import { Pil } from '../components/Pil';
import { Tombol } from '../components/Tombol';
import { useKamera } from '../hooks/useKamera';
import type { Foto as DataFoto } from '../mesin/galeri';
import { ADA_KAMERA_BELAKANG, nyalakanKamera } from '../mesin/kamera';
import gaya from './Foto.module.css';

const LAMA_KILAT = 320;

interface Props {
  onAmbil: () => HTMLCanvasElement | null;
  onFoto: (foto: DataFoto) => void;
}

/** Layar 7. Ambil foto: hitung mundur 3 detik, lalu kilat putih */
export function Foto({ onAmbil, onFoto }: Props) {
  const { status, arah } = useKamera();
  const [hitungan, setHitungan] = useState(3);
  const [kilat, setKilat] = useState(false);
  const bidik = useRef<HTMLDivElement>(null);
  const siap = status === 'hidup';

  // Menekan Batal saat kilat berarti fotonya tidak jadi dipakai.
  const jedaKilat = useRef(0);
  useEffect(() => () => clearTimeout(jedaKilat.current), []);

  const ambil = () => {
    const gambar = onAmbil();
    if (!gambar || !siap || kilat) return setHitungan(3); // Videonya belum tampil, ulangi hitungan.
    const kotak = bidik.current!.getBoundingClientRect();
    const luar = bidik.current!.closest('main')!.firstElementChild!.getBoundingClientRect();
    const foto: DataFoto = {
      gambar,
      tebakan: {
        x: (kotak.left + kotak.width / 2 - luar.left) / luar.width,
        y: (kotak.top + kotak.height / 2 - luar.top) / luar.height,
      },
      cermin: arah === 'depan',
      asal: 'kamera',
    };
    setKilat(true);
    jedaKilat.current = window.setTimeout(() => onFoto(foto), LAMA_KILAT);
  };

  useEffect(() => {
    if (!siap || kilat) return;
    const jeda = setTimeout(() => (hitungan > 1 ? setHitungan(hitungan - 1) : ambil()), 1000);
    return () => clearTimeout(jeda);
  });

  const putarKamera = () => {
    setHitungan(3);
    void nyalakanKamera(arah === 'depan' ? 'belakang' : 'depan');
  };

  return (
    <>
      <DiKamera>
        <Adegan>
          <div ref={bidik} className={gaya.bidik} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </div>
        </Adegan>
        {siap && !kilat && (
          <div className={gaya.hitungan} role="timer" aria-label={`Foto diambil dalam ${hitungan} detik`}>
            <span key={hitungan}>{hitungan}</span>
          </div>
        )}
        <Pil posisi="petunjuk">
          {ADA_KAMERA_BELAKANG ? 'Taruh barangnya di dalam bingkai' : 'Pegang barangnya di dalam bingkai'}
        </Pil>
        {kilat && <div className={gaya.kilat} />}
      </DiKamera>

      <BarisTombol kolom={ADA_KAMERA_BELAKANG ? 3 : 2}>
        <Tombol ke="bermain" ikon="silang">
          Batal
        </Tombol>
        {ADA_KAMERA_BELAKANG && (
          <Tombol ikon="putar" onClick={putarKamera}>
            Putar kamera
          </Tombol>
        )}
        <Tombol
          ikon="kamera"
          warna="kuning"
          onClick={ambil}
          disabled={!siap || kilat}
          className={ADA_KAMERA_BELAKANG ? gaya.ambil : undefined}
        >
          Ambil sekarang
        </Tombol>
      </BarisTombol>
    </>
  );
}
