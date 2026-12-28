import { useId } from 'react';
import gaya from './BarSquishy.module.css';

/** Jarak yang ditempuh squishy dari ujung kiri ke ujung kanan bar. */
const JALUR = 432;
const LENGKUNG = 'q20 -9 40 0 t40 0 '.repeat(8);

/** Bar kemajuan berisi cairan lime, didorong squishy kecil di ujungnya. */
export function BarSquishy({ persen, label }: { persen: number; label: string }) {
  const id = useId();
  const maju = (persen / 100) * JALUR;

  return (
    <span
      className={gaya.bar}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(persen)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg viewBox="0 0 560 138" aria-hidden="true">
        <defs>
          <clipPath id={`${id}wadah`}>
            <rect x="8" y="38" width="544" height="64" rx="32" />
          </clipPath>
          <clipPath id={`${id}terisi`}>
            <rect x="0" y="30" width={maju + 52} height="80" rx="32" />
          </clipPath>
        </defs>
        <rect x="8" y="38" width="544" height="64" rx="32" fill="var(--putih)" />
        <g clipPath={`url(#${id}wadah)`}>
          <g clipPath={`url(#${id}terisi)`}>
            <rect x="0" y="30" width="560" height="80" fill="var(--lime)" />
            <path className={gaya.ombak} d={`M-80 78 ${LENGKUNG}V110 H-80 Z`} fill="#8fd400" />
            <rect x="30" y="48" width="500" height="8" rx="4" fill="#e9ff9e" />
          </g>
        </g>
        <rect className={gaya.garis} x="8" y="38" width="544" height="64" rx="32" />
        <g transform={`translate(${maju + 64} 68)`}>
          <g className={gaya.goyang}>
            <path
              className={gaya.garis}
              d="M0 -50C30 -50 50 -30 52 0C54 30 36 46 0 46C-36 46 -54 30 -52 0C-50 -30 -30 -50 0 -50Z"
              style={{ fill: 'var(--pink)' }}
            />
            <ellipse cx="-24" cy="-30" rx="11" ry="6" fill="var(--putih)" transform="rotate(-32 -24 -30)" />
            <circle className={gaya.mata} cx="-16" cy="0" />
            <circle className={gaya.mata} cx="16" cy="0" />
            <path className={gaya.mulut} d="M-7 9Q0 17 7 9" />
            <ellipse cx="-31" cy="12" rx="8" ry="5" fill="#ff7fb4" />
            <ellipse cx="31" cy="12" rx="8" ry="5" fill="#ff7fb4" />
          </g>
        </g>
      </svg>
    </span>
  );
}
