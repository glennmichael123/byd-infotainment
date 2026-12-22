import type { Gear } from '../car/state.ts';
import { car } from '../car/stores.ts';
import { showGearStrip } from '../screen.ts';
import { useStore } from '../store.ts';
import styles from './GearStrip.module.css';

const GEARS: Gear[] = ['P', 'R', 'N', 'D'];

/**
 * A slim gear strip while the brake is pressed at a standstill. The highlight slides to the
 * new gear when the real shifter moves. For show only: it can't be touched, and nothing in
 * this app can change the gear.
 */
export function GearStrip() {
  const shown = useStore(car, showGearStrip);
  const gear = useStore(car, (c) => c.gear?.value);
  return (
    <div className={shown ? `${styles.strip} ${styles.shown}` : styles.strip} aria-hidden="true" data-testid="strip">
      {gear && <div className={styles.highlight} style={{ transform: `translateY(${GEARS.indexOf(gear) * 100}%)` }} />}
      {GEARS.map((g) => (
        <div key={g} className={g === gear ? `${styles.gear} ${styles.current}` : styles.gear}>
          {g}
        </div>
      ))}
    </div>
  );
}
