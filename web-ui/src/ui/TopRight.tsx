import { useEffect, useRef, useState } from 'react';
import { car, hour12, send, usage } from '../car/stores.ts';
import { createStore, useStore } from '../store.ts';
import { clockText, DASH, energy } from './format.ts';
import styles from './ui.module.css';

const HOLD_TO_TOGGLE_MS = 600;
const SAVED = 'usageLine';

const usageVisible = createStore(readSaved());
function readSaved() {
  try {
    return localStorage.getItem(SAVED) !== 'hidden';
  } catch {
    return true;
  }
}
function toggleUsage() {
  const visible = !usageVisible.get();
  usageVisible.set(visible);
  try {
    localStorage.setItem(SAVED, visible ? 'shown' : 'hidden');
  } catch {
    // Storage is blocked: it still works until the next restart.
  }
  // So Android can stop measuring while the line is hidden.
  send({ type: 'usageLine', visible });
}

/** Battery and fuel as one gauge. Press and hold it to hide or show the CPU line. */
export function Battery() {
  const percent = useStore(car, (c) => energy(c).percent);
  const range = useStore(car, (c) => energy(c).rangeKm);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);

  const label = percent === null ? 'level unknown' : `${percent} percent`;
  const left = range === null ? 'distance left unknown' : `${range} kilometres left`;
  return (
    <div
      className={styles.battery}
      role="img"
      aria-label={`Battery and fuel together: ${label}, ${left}`}
      data-testid="battery"
      onPointerDown={() => {
        stop();
        timer.current = setTimeout(toggleUsage, HOLD_TO_TOGGLE_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span>{range ?? DASH} km</span>
      <b>{percent ?? DASH}%</b>
      <svg width="58" height="32" viewBox="0 0 58 32" fill="none">
        <rect
          x="1.25"
          y="3.25"
          width="50.5"
          height="25.5"
          rx="8"
          stroke="currentColor"
          strokeWidth="2.5"
          opacity=".42"
        />
        <path d="M54.5 11.6c1.7.7 2.8 2.4 2.8 4.4s-1.1 3.7-2.8 4.4z" fill="currentColor" opacity=".48" />
        <rect x="5" y="7" width={(43 * (percent ?? 0)) / 100} height="18" rx="4.6" fill="currentColor" />
      </svg>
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

/** What this app itself uses. Android can't tell us about the whole system. */
export function UsageLine() {
  const visible = useStore(usageVisible, (v) => v);
  const { cpuPercent, memoryMb } = useStore(usage, (u) => u);
  if (!visible) return null;
  const whole = (n: number | null) => (n === null ? DASH : Math.round(n));
  return (
    <div className={styles.usage} data-testid="usage">
      CPU {whole(cpuPercent)}% · Memory {whole(memoryMb)} MB
    </div>
  );
}
