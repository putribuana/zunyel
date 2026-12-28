import { useEffect, useRef, useState } from 'react';
import { Halaman } from './components/Halaman';
import { Kamera } from './components/Kamera';
import { Panggung, type KendaliPanggung } from './components/Panggung';
import { useKamera } from './hooks/useKamera';
import { keLayar, useLayar, type Layar } from './hooks/useLayar';
import { useSquishy } from './hooks/useSquishy';
import type { Foto as DataFoto } from './mesin/galeri';
import { ADA_KAMERA_BELAKANG, mulaiKamera, nyalakanKamera } from './mesin/kamera';
import { AWAL } from './mesin/panggung';
import { pelacak } from './mesin/pelacak';
import type { Topeng } from './mesin/pemotong';
import { Bermain } from './sections/Bermain';
import { Foto } from './sections/Foto';
import { IzinKamera } from './sections/IzinKamera';
import { Loading } from './sections/Loading';
import { PilihObjek } from './sections/PilihObjek';

const LAYAR_FOTO: Layar[] = ['foto', 'pilih-objek', 'loading'];

export default function App() {
  const alamat = useLayar();
  const { status, stream, arah } = useKamera();
  const { squishy, buatanku, pilih: pilihSquishy } = useSquishy();
  const [tangan, setTangan] = useState(AWAL);
  const [foto, setFoto] = useState<DataFoto | null>(null);
  const [topeng, setTopeng] = useState<Topeng | null>(null);
  const panggung = useRef<KendaliPanggung>(null);

  // Kamera diminta begitu halaman terbuka. Pelacak dimuat bersamaan supaya siap lebih cepat.
  useEffect(() => {
    mulaiKamera();
    pelacak.mulai();
  }, []);

  // Di ponsel barangnya ada di depan kamera belakang. Diatur dari alamat, bukan dari layar Foto,
  // karena layar itu ikut hilang saat kameranya gagal dan kamera akan berganti terus-menerus.
  const memotret = ADA_KAMERA_BELAKANG && alamat === 'foto';
  useEffect(() => {
    if (!memotret) return;
    void nyalakanKamera('belakang');
    return () => void nyalakanKamera('depan');
  }, [memotret]);

  // Setelah pernah hidup, video tetap terpasang saat ponsel berganti kamera.
  const [pernahHidup, setPernahHidup] = useState(false);
  if (status === 'hidup' && !pernahHidup) setPernahHidup(true);
  const siap = status === 'hidup' || (pernahHidup && status === 'menyala');
  const layar = siap ? alamat : 'izin-kamera';

  // Kamera terputus: tangan yang terakhir terlihat tidak berlaku lagi.
  useEffect(() => {
    if (!siap) setTangan(AWAL);
  }, [siap]);

  // Layar bermain mengikuti tangan yang terlihat kamera.
  const { tampak, ditarik } = tangan;
  useEffect(() => {
    if (!siap) return;
    let tujuan = alamat;
    if (['izin-kamera', 'cari-tangan', 'bermain', 'tarik'].includes(alamat)) {
      tujuan = ditarik ? 'tarik' : tampak ? 'bermain' : 'cari-tangan';
    } else if (alamat === 'pilih-objek' && !foto) tujuan = 'benda';
    else if (alamat === 'loading' && !(foto && topeng)) tujuan = 'bermain';
    if (tujuan !== alamat) keLayar(tujuan, { ganti: true });
  }, [siap, alamat, tampak, ditarik, foto, topeng]);

  const isi = () => {
    switch (layar) {
      case 'izin-kamera':
        return siap ? null : <IzinKamera status={status} />;
      case 'foto':
        return (
          <Foto
            onAmbil={() => panggung.current?.ambilFoto() ?? null}
            onFoto={(baru) => {
              setFoto(baru);
              keLayar('pilih-objek', { ganti: true });
            }}
          />
        );
      case 'pilih-objek':
        return foto && <PilihObjek key={kunci(foto)} foto={foto} onPilih={setTopeng} />;
      case 'loading':
        return foto && topeng && <Loading foto={foto} topeng={topeng} onSelesai={pilihSquishy} />;
      default:
        return (
          <Bermain
            layar={layar}
            tangan={tangan}
            squishy={squishy}
            buatanku={buatanku}
            onPilih={pilihSquishy}
            onReset={() => panggung.current?.reset()}
            onFoto={(baru) => {
              setFoto(baru);
              keLayar('pilih-objek');
            }}
          />
        );
    }
  };

  return (
    <Halaman layarPenuh={layar === 'loading' || layar === 'hasil'} berpanel={layar === 'koleksi'}>
      <Kamera
        terang={!siap}
        panggung={
          siap && (
            <Panggung
              ref={panggung}
              stream={stream}
              cermin={arah === 'depan'}
              squishy={squishy}
              main={!LAYAR_FOTO.includes(layar)}
              onUbah={setTangan}
            />
          )
        }
      >
        {isi()}
      </Kamera>
    </Halaman>
  );
}

const nomorFoto = new WeakMap<DataFoto, number>();
let nomor = 0;
/** Foto baru memasang ulang layar pilih, supaya pilihan lama tidak terbawa. */
function kunci(foto: DataFoto) {
  if (!nomorFoto.has(foto)) nomorFoto.set(foto, ++nomor);
  return nomorFoto.get(foto);
}
