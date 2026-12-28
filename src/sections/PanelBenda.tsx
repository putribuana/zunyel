import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Ikon } from '../components/Ikon';
import { Tombol } from '../components/Tombol';
import { useEscape } from '../hooks/useEscape';
import { bukaGambar, type Foto } from '../mesin/galeri';
import gaya from './PanelBenda.module.css';

/** Kamera meredup. Mengetuknya menutup pilihan tanpa mengubah squishy. */
export function TiraiBenda() {
  return <a className={gaya.tirai} href="#bermain" aria-label="Tutup pilihan" tabIndex={-1} />;
}

/** Layar 6. Pilihan asal gambar untuk Benda jadi Squishy */
export function PanelBenda({ onFoto }: { onFoto: (foto: Foto) => void }) {
  const pilihanPertama = useRef<HTMLAnchorElement>(null);
  const berkas = useRef<HTMLInputElement>(null);
  const [rusak, setRusak] = useState(false);
  useEscape('bermain');
  useEffect(() => pilihanPertama.current?.focus(), []);

  const buka = async (e: ChangeEvent<HTMLInputElement>) => {
    const dipilih = e.target.files?.[0];
    e.target.value = ''; // Supaya gambar yang sama bisa dipilih lagi.
    if (!dipilih) return;
    try {
      setRusak(false);
      onFoto(await bukaGambar(dipilih));
    } catch {
      setRusak(true);
    }
  };

  return (
    <section className={gaya.panel} role="dialog" aria-label="Pilih asal gambar">
      <div className={gaya.kepala}>
        <h2>Ambil dari mana?</h2>
        <Tombol ke="bermain" ikon="silang" ukuran="bulat" label="Tutup pilihan" />
      </div>
      <div className={gaya.pilihan}>
        <a ref={pilihanPertama} className={`${gaya.kartu} ${gaya.kuning}`} href="#foto">
          <span className={gaya.ikon}>
            <Ikon nama="kamera" ukuran="58%" tebal={2.2} />
          </span>
          Ambil Foto
        </a>
        <button type="button" className={`${gaya.kartu} ${gaya.pink}`} onClick={() => berkas.current?.click()}>
          <span className={gaya.ikon}>
            <Ikon nama="galeri" ukuran="58%" tebal={2.2} />
          </span>
          Pilih dari Galeri
        </button>
        <input ref={berkas} type="file" accept="image/*" hidden onChange={buka} />
      </div>
      {rusak && (
        <p className={gaya.rusak} role="alert">
          Gambar itu tidak bisa dibuka. Coba JPG atau PNG.
        </p>
      )}
      <svg className={gaya.ekor} viewBox="0 0 56 32" aria-hidden="true">
        <path d="M3 0L28 27L53 0" fill="#FFFFFF" stroke="#111111" strokeWidth="5" strokeLinejoin="round" />
        <path d="M6 0H50" stroke="#FFFFFF" strokeWidth="7" />
      </svg>
    </section>
  );
}
