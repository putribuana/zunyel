import { useEffect, useRef, useState } from 'react';
import { BarSquishy } from '../components/BarSquishy';
import { DiKamera } from '../components/Kamera';
import { BarisTombol } from '../components/Kontrol';
import { Tombol } from '../components/Tombol';
import { buatan, type Squishy } from '../data/squishy';
import { keLayar } from '../hooks/useLayar';
import type { Foto } from '../mesin/galeri';
import { potong, type Topeng } from '../mesin/pemotong';
import gaya from './Loading.module.css';

/** Memotong gambar hanya sekejap, jadi animasinya diberi waktu supaya sempat terbaca. */
const LAMA = 2700;
/** Mulai dan berakhir pelan, supaya squishy di bar tidak bergerak kaku. */
const kemajuan = (x: number) => 0.72 * x + 0.28 * x * x * (3 - 2 * x);
const PESAN = ['Lagi diuleni', 'Diisi angin dulu', 'Hampir empuk'];

interface Props {
  foto: Foto;
  topeng: Topeng;
  onSelesai: (squishy: Squishy) => void;
}

/** Layar 9. Foto dipotong dan digembungkan menjadi squishy */
export function Loading({ foto, topeng, onSelesai }: Props) {
  const [persen, setPersen] = useState(0);
  const selesai = useRef(onSelesai);
  useEffect(() => {
    selesai.current = onSelesai;
  });

  useEffect(() => {
    const mulai = performance.now();
    let gambar: string | null = null;
    let bingkai = 0;
    const maju = () => {
      const lewat = performance.now() - mulai;
      // Dikerjakan setelah animasi pertama tampil, supaya layar tidak terasa macet.
      if (lewat > 90) gambar ??= potong(foto.gambar, topeng, foto.cermin);
      setPersen(kemajuan(Math.min(1, lewat / LAMA)) * 100);
      if (lewat < LAMA || !gambar) {
        bingkai = requestAnimationFrame(maju);
        return;
      }
      selesai.current(buatan(gambar));
      keLayar('hasil', { ganti: true });
    };
    bingkai = requestAnimationFrame(maju);
    return () => cancelAnimationFrame(bingkai);
  }, [foto, topeng]);

  const pesan = PESAN[Math.min(PESAN.length - 1, Math.floor((persen / 100) * PESAN.length))];

  return (
    <>
      <DiKamera>
        <div className={gaya.kartu}>
          <span className={gaya.baris}>
            <span aria-live="polite">
              {pesan}
              <span aria-hidden="true">
                <span className={gaya.titik}>.</span>
                <span className={gaya.titik}>.</span>
                <span className={gaya.titik}>.</span>
              </span>
            </span>
            <span className={gaya.persen} aria-hidden="true">
              {Math.round(persen)}%
            </span>
          </span>
          <div className={gaya.bar}>
            <BarSquishy persen={persen} label="Mengubah foto jadi squishy" />
          </div>
        </div>
      </DiKamera>
      <BarisTombol kolom={1}>
        <Tombol ke="bermain" ikon="silang">
          Batal
        </Tombol>
      </BarisTombol>
    </>
  );
}
