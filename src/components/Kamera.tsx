import { createContext, useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import gaya from './Kamera.module.css';

const Wadah = createContext<HTMLElement | null>(null);

interface Props {
  /** Video dan squishy, tetap terpasang saat layar berganti. */
  panggung: ReactNode;
  /** Layar yang sedang tampil. Isi `DiKamera` di dalamnya muncul di atas video. */
  children: ReactNode;
  terang?: boolean;
}

/** Bingkai kuning berisi video kamera, diikuti isi layar di bawahnya. */
export function Kamera({ panggung, children, terang }: Props) {
  const [wadah, setWadah] = useState<HTMLElement | null>(null);

  return (
    <>
      <main className={gaya.bingkai}>
        <div className={terang ? `${gaya.kamera} ${gaya.terang}` : gaya.kamera}>
          {panggung}
          <div className={gaya.wadah} ref={setWadah} />
        </div>
      </main>
      <Wadah value={wadah}>{children}</Wadah>
    </>
  );
}

/** Menaruh isi sebuah layar di atas video. */
export function DiKamera({ children }: { children: ReactNode }) {
  const wadah = useContext(Wadah);
  return wadah && createPortal(children, wadah);
}

/** Kotak yang selalu menutupi bingkai, supaya posisi persen di dalamnya sama dengan desain. */
export function Adegan({ children }: { children?: ReactNode }) {
  return <div className={gaya.adegan}>{children}</div>;
}
