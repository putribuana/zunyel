import gaya from './Kelembutan.module.css';

/** Lima titik kelembutan squishy. */
export function Kelembutan({ nilai }: { nilai: number }) {
  return (
    <span className={gaya.titik} role="img" aria-label={`Kelembutan ${nilai} dari 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= nilai ? gaya.isi : undefined} />
      ))}
    </span>
  );
}
