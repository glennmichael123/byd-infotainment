import { useEffect, useState } from 'react';
import { car } from '../car/stores.ts';
import { useStore } from '../store.ts';
import { DASH, energyPercent } from './format.ts';
import { BatteryIcon, FuelIcon, SmallBatteryIcon } from './icons.tsx';
import styles from './ui.module.css';

const RANGE_SHOWN_MS = 5000;

const Km = ({ value }: { value: number | null }) => <>{value === null ? DASH : Math.round(value)} km</>;

/** Battery and fuel as one gauge, beside the clock. A tap shows how far each one goes, on its left, for 5 seconds. */
export function Battery() {
  const percent = useStore(car, (c) => energyPercent(c));
  const electric = useStore(car, (c) => c.electricRangeKm?.value ?? null);
  const fuel = useStore(car, (c) => c.fuelRangeKm?.value ?? null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setOpen(false), RANGE_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [open]);

  const label = percent === null ? 'level unknown' : `${percent} percent`;
  return (
    <div className={styles.energy}>
      {open && (
        <div className={`${styles.ranges} ${styles.appear}`} role="status" data-testid="ranges">
          <span role="img" aria-label="Battery">
            <SmallBatteryIcon />
          </span>
          <Km value={electric} />
          <i aria-hidden="true">•</i>
          <span role="img" aria-label="Fuel">
            <FuelIcon />
          </span>
          <Km value={fuel} />
        </div>
      )}
      <button
        type="button"
        className={styles.battery}
        aria-label={`Battery and fuel together: ${label}. Show distances`}
        aria-expanded={open}
        data-testid="battery"
        onClick={() => setOpen(!open)}
      >
        <b>{percent ?? DASH}%</b>
        <BatteryIcon percent={percent ?? 0} />
      </button>
    </div>
  );
}
