import { useEffect, useRef } from 'react';
import type { Gear as GearName } from '../car/state.ts';
import { car } from '../car/stores.ts';
import { motion, onFrame, screen } from '../cockpit.ts';
import { useStore } from '../store.ts';
import { DASH, wholeSpeed } from './format.ts';
import { PedalsIcon } from './icons.tsx';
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

/** What is open, at the top while parked. Read only. */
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

/** How to get going. In P it is the brake. Once in D it is the accelerator, until the car moves. */
function PedalPrompt({ parked }: { parked: boolean }) {
  const brake = useStore(car, (c) => c.brake?.value);
  // In P, if the car doesn't say whether the brake is pressed, there is nothing to ask.
  if (parked && brake === undefined) return null;
  return (
    <div className={`${styles.prompt} ${styles.appear}`} data-testid="prompt">
      <PedalsIcon next={parked ? 'brake' : 'accelerator'} />
      {parked ? !brake && 'Press and hold brake' : 'Press to drive'}
    </div>
  );
}

/** The speed, or how to get going while the car hasn't moved yet. */
export function Speed() {
  const parked = useStore(car, (c) => c.gear?.value === 'P');
  const known = useStore(car, (c) => c.speedKmh !== null);
  const inDrive = useStore(car, (c) => c.gear?.value === 'D');
  const leaving = useStore(screen, (s) => s.leaving);
  const waiting = parked || (inDrive && leaving && known);
  const number = useRef<HTMLElement>(null);

  // The number follows the movement, written straight to the page and not through React.
  useEffect(() => {
    const write = () => {
      const text = known ? wholeSpeed(motion.speedKmh) : DASH;
      if (number.current && number.current.textContent !== text) number.current.textContent = text;
    };
    write();
    return onFrame(write);
  }, [known, waiting]);

  if (waiting) return <PedalPrompt parked={parked} />;
  return (
    <div className={styles.speed}>
      <b ref={number} data-testid="speed" />
      <span>km/h</span>
    </div>
  );
}
