import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { DiKamera } from '../components/Kamera';
import { Ikon } from '../components/Ikon';
import { BarisTombol } from '../components/Kontrol';
import { Pil } from '../components/Pil';
import { Tombol } from '../components/Tombol';
import type { Foto } from '../mesin/galeri';
import { cariBarang, kanvasTopeng, siapkanGambar, topengUtuh, type Topeng } from '../mesin/pemotong';
import gaya from './PilihObjek.module.css';

interface Props {
  foto: Foto;
  onPilih: (topeng: Topeng) => void;
}

interface Titik {
  x: number;
  y: number;
}

const PANAH: Record<string, Titik> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
const LANGKAH = 0.04;

const PETUNJUK = {
  mencari: 'Tunggu sebentar, ya',
  terpilih: 'Salah barang? Ketuk yang lain',
  kosong: 'Ketuk barang yang kamu mau',
  gagal: 'Belum ketemu. Ketuk barangnya',
  rusak: 'Gagal dimuat. Ketuk lagi, ya',
};

/** gagal: tidak ada barang di titik itu. rusak: pemotongnya tidak bisa dimuat. */
type Keadaan = { jenis: 'mencari' } | { jenis: 'kosong' | 'gagal' | 'rusak' } | { jenis: 'terpilih'; topeng: Topeng };

/** Layar 8. Pilih objek: ketuk barang untuk memilih, ketuk lagi untuk batal */
export function PilihObjek({ foto, onPilih }: Props) {
  const kanvas = useRef<HTMLCanvasElement>(null);
  const urutan = useRef(0);
  const [keadaan, setKeadaan] = useState<Keadaan>({ jenis: 'mencari' });
  /** Hanya muncul saat fotonya dipakai dengan papan ketik. */
  const [bidikan, setBidikan] = useState<Titik | null>(null);
  const topeng = keadaan.jenis === 'terpilih' ? keadaan.topeng : null;
  const buntu = keadaan.jenis === 'gagal' || keadaan.jenis === 'rusak';

  const cari = useCallback(async (x: number, y: number, siapkan?: HTMLCanvasElement) => {
    const nomor = ++urutan.current;
    setKeadaan({ jenis: 'mencari' });
    let baru: Keadaan;
    try {
      if (siapkan) await siapkanGambar(siapkan);
      const hasil = await cariBarang(x, y);
      baru = hasil ? { jenis: 'terpilih', topeng: hasil } : { jenis: 'gagal' };
    } catch (e) {
      console.error(e);
      baru = { jenis: 'rusak' };
    }
    if (nomor === urutan.current) setKeadaan(baru);
  }, []);

  // Barang di tengah bingkai langsung dipilihkan, pemain tinggal memeriksa.
  useEffect(() => {
    void cari(foto.tebakan.x, foto.tebakan.y, foto.gambar);
    return () => void urutan.current++;
  }, [foto, cari]);

  useEffect(() => lukis(kanvas.current, foto.gambar, topeng, bidikan), [foto, topeng, bidikan]);

  const pilihTitik = (x: number, y: number) => {
    if (topeng) {
      const i = Math.floor(y * topeng.tinggi) * topeng.lebar + Math.floor(x * topeng.lebar);
      if (topeng.nilai[i] > 0.5) return setKeadaan({ jenis: 'kosong' });
    }
    void cari(x, y);
  };

  const ketuk = (e: MouseEvent<HTMLCanvasElement>) => {
    const k = e.currentTarget;
    const kotak = k.getBoundingClientRect();
    // Gambar ditampilkan utuh di tengah kotak (object-fit: contain).
    const skala = Math.min(kotak.width / k.width, kotak.height / k.height);
    const x = (e.clientX - kotak.left - (kotak.width - k.width * skala) / 2) / (k.width * skala);
    const y = (e.clientY - kotak.top - (kotak.height - k.height * skala) / 2) / (k.height * skala);
    if (x < 0 || y < 0 || x >= 1 || y >= 1) return;
    setBidikan(null);
    pilihTitik(x, y);
  };

  const papanKetik = (e: KeyboardEvent) => {
    const titik = bidikan ?? foto.tebakan;
    const arah = PANAH[e.key];
    if (arah) {
      const geser = (n: number, d: number) => Math.min(0.99, Math.max(0.01, n + d * LANGKAH));
      setBidikan({ x: geser(titik.x, arah.x), y: geser(titik.y, arah.y) });
    } else if (e.key === 'Enter' || e.key === ' ') {
      setBidikan(titik);
      pilihTitik(titik.x, titik.y);
    } else return;
    e.preventDefault();
  };

  return (
    <>
      <DiKamera>
        <PasangKanvas pasang={(k) => {
          kanvas.current = k;
          lukis(k, foto.gambar, topeng, bidikan);
        }} onClick={ketuk} onKeyDown={papanKetik} onBlur={() => setBidikan(null)} />
        <div role="status">
          {keadaan.jenis === 'terpilih' && (
            <Pil posisi="kiriAtas" warna="lime">
              <Ikon nama="centang" ukuran="1.27em" tebal={3} />
              Barang terpilih
            </Pil>
          )}
          {keadaan.jenis === 'mencari' && <Pil posisi="kiriAtas">Mencari barangnya...</Pil>}
          <Pil posisi="petunjuk">{PETUNJUK[keadaan.jenis]}</Pil>
        </div>
      </DiKamera>

      <BarisTombol kolom={buntu ? 3 : 2}>
        <Tombol ke={foto.asal === 'kamera' ? 'foto' : 'benda'} ikon="kembali">
          {foto.asal === 'kamera' ? 'Ulangi foto' : 'Ganti gambar'}
        </Tombol>
        {buntu && (
          <Tombol ikon="galeri" onClick={() => setKeadaan({ jenis: 'terpilih', topeng: topengUtuh(foto.gambar) })}>
            Gambar utuh
          </Tombol>
        )}
        <Tombol
          ke="loading"
          ikon="bintang"
          warna="kuning"
          disabled={!topeng}
          onClick={() => topeng && onPilih(topeng)}
        >
          Jadikan Squishy
        </Tombol>
      </BarisTombol>
    </>
  );
}

/** Kanvas foto. Dipasang lewat fungsi karena wadahnya baru ada setelah layar tampil. */
function PasangKanvas({
  pasang,
  ...kejadian
}: {
  pasang: (k: HTMLCanvasElement | null) => void;
  onClick: (e: MouseEvent<HTMLCanvasElement>) => void;
  onKeyDown: (e: KeyboardEvent) => void;
  onBlur: () => void;
}) {
  return (
    <canvas
      ref={pasang}
      className={gaya.foto}
      role="button"
      tabIndex={0}
      aria-label="Fotomu. Ketuk barang yang mau dijadikan squishy, atau geser bidikan dengan tombol panah lalu tekan Enter"
      {...kejadian}
    />
  );
}

/** Foto dengan barang yang disorot, ditambah bidikan kalau sedang memakai papan ketik. */
function lukis(
  k: HTMLCanvasElement | null,
  gambar: HTMLCanvasElement,
  topeng: Topeng | null,
  bidikan: Titik | null,
) {
  if (!k) return;
  k.width = gambar.width;
  k.height = gambar.height;
  const c = k.getContext('2d')!;
  c.drawImage(gambar, 0, 0);
  if (topeng) sorot(k, c, gambar, topeng);
  if (!bidikan) return;

  const r = Math.max(k.width, k.height) / 45;
  c.beginPath();
  c.arc(bidikan.x * k.width, bidikan.y * k.height, r, 0, Math.PI * 2);
  for (const [warna, tebal] of [['#111111', 0.55], ['#ffe81a', 0.25]] as const) {
    c.strokeStyle = warna;
    c.lineWidth = r * tebal;
    c.stroke();
  }
}

/** Bagian luar barang diredupkan, dengan garis lime di sekelilingnya. */
function sorot(k: HTMLCanvasElement, c: CanvasRenderingContext2D, gambar: HTMLCanvasElement, topeng: Topeng) {
  const lapis = (isi: string | HTMLCanvasElement) => {
    const l = document.createElement('canvas');
    l.width = k.width;
    l.height = k.height;
    const lc = l.getContext('2d')!;
    lc.drawImage(kanvasTopeng(topeng), 0, 0, k.width, k.height);
    lc.globalCompositeOperation = 'source-in';
    if (typeof isi === 'string') {
      lc.fillStyle = isi;
      lc.fillRect(0, 0, k.width, k.height);
    } else lc.drawImage(isi, 0, 0);
    return l;
  };
  const garis = (warna: string, tebal: number) => {
    const l = lapis(warna);
    for (let i = 0; i < 24; i++) {
      const s = (i / 24) * Math.PI * 2;
      c.drawImage(l, Math.cos(s) * tebal, Math.sin(s) * tebal);
    }
  };

  const satuan = Math.max(k.width, k.height) / 1600;
  c.fillStyle = 'rgb(11 40 58 / 0.5)';
  c.fillRect(0, 0, k.width, k.height);
  garis('#111111', 15 * satuan);
  garis('#b8f500', 8 * satuan);
  c.drawImage(lapis(gambar), 0, 0);
}
