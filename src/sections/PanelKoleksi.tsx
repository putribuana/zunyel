import { useState } from 'react';
import { Kelembutan } from '../components/Kelembutan';
import { Tombol } from '../components/Tombol';
import { KOLEKSI, TAB, type Squishy } from '../data/squishy';
import { useEscape } from '../hooks/useEscape';
import { usePonsel } from '../hooks/usePonsel';
import gaya from './PanelKoleksi.module.css';

interface Props {
  dipilih: Squishy;
  buatanku: Squishy | null;
  onPilih: (squishy: Squishy) => void;
}

/** Layar 5. Koleksi squishy */
export function PanelKoleksi({ dipilih, buatanku, onPilih }: Props) {
  const ponsel = usePonsel();
  const [tab, setTab] = useState<(typeof TAB)[number]['id']>('semua');
  useEscape('bermain');

  const semua = buatanku ? [buatanku, ...KOLEKSI] : KOLEKSI;
  const daftar = semua.filter((s) => tab === 'semua' || s.kategori === tab);

  return (
    <section className={gaya.panel} aria-label="Koleksi squishy">
      <div className={gaya.kepala}>
        <h2>Koleksi Squishy</h2>
        <div className={gaya.tab} role="group" aria-label="Kategori">
          {TAB.map((t) => (
            <button key={t.id} type="button" aria-pressed={t.id === tab} onClick={() => setTab(t.id)}>
              {t.nama}
            </button>
          ))}
        </div>
        <div className={gaya.tutup}>
          {ponsel ? (
            <Tombol ke="bermain" ikon="silang" ukuran="bulat" label="Tutup koleksi" />
          ) : (
            <Tombol ke="bermain" ikon="silang" ukuran="kecil">
              Tutup
            </Tombol>
          )}
        </div>
      </div>

      <div className={gaya.daftar}>
        {daftar.map((s) => (
          <a
            key={s.id}
            className={gaya.kartu}
            href="#bermain"
            aria-current={s.id === dipilih.id ? 'true' : undefined}
            onClick={() => onPilih(s)}
          >
            <img src={s.gambar} alt="" draggable={false} />
            <span className={gaya.nama}>{s.nama}</span>
            <Kelembutan nilai={s.lembut} />
          </a>
        ))}
      </div>
    </section>
  );
}
