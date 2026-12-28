import gaya from './Bintang.module.css';

const BENTUK = 'M0 -10L3 -3L10 -3L4.5 2L6.5 9L0 5L-6.5 9L-4.5 2L-10 -3L-3 -3Z';

/** Bintang hias di luar area kamera. Letaknya diatur per nomor di CSS. */
export function Bintang() {
  return (
    <div className={gaya.bintang} aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} viewBox="-13 -13 26 26">
          <path d={BENTUK} />
        </svg>
      ))}
    </div>
  );
}
