import { useEffect, useState } from 'react';
import { car, hour12 } from '../car/stores.ts';
import { useStore } from '../store.ts';
import { clockText, DASH, energyPercent } from './format.ts';
import { BatteryIcon, FuelIcon, SmallBatteryIcon } from './icons.tsx';
import styles from './ui.module.css';

const RANGE_SHOWN_MS = 5000;

const Km = ({ value }: { value: number | null }) => <>{value === null ? DASH : Math.round(value)} km</>;

/** Battery and fuel as one gauge. A tap shows how far each one goes, for 5 seconds. */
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

export function Clock() {
  const twelve = useStore(hour12, (h) => h);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // Wait for the next full minute each time, so it changes on the minute.
    const next = () => {
      setNow(new Date());
      timer = setTimeout(next, 60_000 - (Date.now() % 60_000) + 20);
    };
    timer = setTimeout(next, 60_000 - (Date.now() % 60_000) + 20);
    // Timers sleep while the page is hidden.
    const back = () => {
      if (!document.hidden) setNow(new Date());
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, []);
  return (
    <div className={styles.clock} data-testid="clock">
      {clockText(now, twelve)}
    </div>
  );
}
