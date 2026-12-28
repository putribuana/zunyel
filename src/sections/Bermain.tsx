import { IndikatorTangan } from '../components/IndikatorTangan';
import { Adegan, DiKamera } from '../components/Kamera';
import { KontrolUtama } from '../components/Kontrol';
import { Pil } from '../components/Pil';
import type { Squishy } from '../data/squishy';
import type { Layar } from '../hooks/useLayar';
import { usePelacak, usePersenPelacak } from '../hooks/usePelacak';
import type { Foto } from '../mesin/galeri';
import type { KeadaanPanggung } from '../mesin/panggung';
import gaya from './Bermain.module.css';
import { PanelBenda, TiraiBenda } from './PanelBenda';
import { PanelKoleksi } from './PanelKoleksi';

interface Props {
  layar: Layar;
  tangan: KeadaanPanggung;
  squishy: Squishy;
  buatanku: Squishy | null;
  onPilih: (squishy: Squishy) => void;
  onReset: () => void;
  onFoto: (foto: Foto) => void;
}

/**
 * Semua layar dengan squishy di tangan: 2. Cari tangan, 3. Bermain, 4. Tarik,
 * 5. Koleksi, 6. Benda jadi Squishy, dan 10. Hasil. Videonya sama, yang
 * berbeda hanya tulisan dan panelnya.
 */
export function Bermain({ layar, tangan, squishy, buatanku, onPilih, onReset, onFoto }: Props) {
  const { jumlah, tampak, ditarik } = tangan;
  const memuat = usePelacak() === 'memuat';
  const persen = usePersenPelacak();
  const berpanel = layar === 'koleksi' || layar === 'benda';

  return (
    <>
      <DiKamera>
        {!tampak && !berpanel && (
          <Adegan>
            <div className={gaya.lingkaran} data-petunjuk>
              {memuat ? (
                <span>
                  Tunggu dulu, ya
                  <br />
                  <b className={gaya.persen}>{persen}%</b>
                </span>
              ) : (
                <span>
                  Angkat tanganmu
                  <br />
                  ke sini
                </span>
              )}
            </div>
          </Adegan>
        )}
        <IndikatorTangan jumlah={jumlah} />
        {tampak && layar !== 'koleksi' && (
          <Pil posisi="info">
            {squishy.nama}, lembut {squishy.lembut}/5
          </Pil>
        )}
        {ditarik && !berpanel ? (
          <Pil posisi="pesan" warna="pink">
            Tarik, lalu lepas
          </Pil>
        ) : (
          layar === 'hasil' && (
            <Pil posisi="pesan" warna="pink">
              Jadi! Coba pencet squishimu
            </Pil>
          )
        )}
        {layar === 'benda' && <TiraiBenda />}
      </DiKamera>

      {layar === 'koleksi' ? (
        <PanelKoleksi dipilih={squishy} buatanku={buatanku} onPilih={onPilih} />
      ) : (
        <KontrolUtama onReset={tampak ? onReset : undefined} pilihanTerbuka={layar === 'benda'} />
      )}
      {layar === 'benda' && <PanelBenda onFoto={onFoto} />}
    </>
  );
}
