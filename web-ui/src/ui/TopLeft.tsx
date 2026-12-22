import { useEffect, useRef } from 'react';
import type { Gear as GearName } from '../car/state.ts';
import { car } from '../car/stores.ts';
import { motion, onFrame, screen } from '../cockpit.ts';
import { useStore } from '../store.ts';
import { DASH, wholeSpeed } from './format.ts';
import styles from './ui.module.css';

const GEARS: GearName[] = ['P', 'R', 'N', 'D'];

export function Gear() {
  const gear = useStore(car, (c) => c.gear?.value);
  return (
    <div className={styles.gear} role="img" aria-label={gear ? `Gear ${gear}` : 'Gear unknown'}>
      {GEARS.map((g) => (
        <span key={g} className={g === gear ? styles.current : undefined}>
          {g}
        </span>
      ))}
    </div>
  );
}

/** What is open, under the word Parked. Read only. */
export function Openings() {
  const text = useStore(screen, (s) => s.openText);
  if (!text) return null;
  return (
    <div className={`${styles.openings} ${styles.appear}`} role="status" data-testid="openings">
      {text}
    </div>
  );
}

/** Beside the speed. It grows up when the car speeds up, and down in green when it slows down. */
export function EffortLine() {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let shown: number | null = null;
    const write = () => {
      const effort = Math.round(motion.effort * 200) / 200;
      if (!line.current || effort === shown) return;
      shown = effort;
      line.current.style.transform = `scaleY(${-effort})`;
      line.current.classList.toggle(styles.slowing!, effort < 0);
    };
    write();
    return onFrame(write);
  }, []);
  return (
    <div className={styles.effort} aria-hidden="true">
      <div ref={line} data-testid="effort" />
    </div>
  );
}

export function Speed() {
  const parked = useStore(car, (c) => c.gear?.value === 'P');
  const known = useStore(car, (c) => c.speedKmh !== null);
  const number = useRef<HTMLElement>(null);

  // The number follows the movement, written straight to the page and not through React.
  useEffect(() => {
    const write = () => {
      const text = known ? wholeSpeed(motion.speedKmh) : DASH;
      if (number.current && number.current.textContent !== text) number.current.textContent = text;
    };
    write();
    return onFrame(write);
  }, [known, parked]);

  if (parked) return <div className={`${styles.parked} ${styles.appear}`}>Parked</div>;
  return (
    <div className={styles.speed}>
      <b ref={number} data-testid="speed" />
      <span>km/h</span>
    </div>
  );
}
