import type { Gear } from '../car/state.ts';
import { car } from '../car/stores.ts';
import { showGearStrip } from '../screen.ts';
import { useStore } from '../store.ts';
import styles from './GearStrip.module.css';

/** The way BYD's shifter moves: push up for Reverse, pull down for Drive. Park and Neutral rest in the middle. */
const PLACE: Record<Gear, string | undefined> = {
  R: styles.top,
  D: styles.bottom,
  P: styles.middle,
  N: styles.middle,
};

const Arrow = () => (
  <svg width="28" height="38" viewBox="0 0 28 38" fill="none" stroke="currentColor" strokeWidth="4">
    <path d="M14 36V5M4 15 14 4l10 11" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** The car from above, with its front at the top. */
const CarOutline = () => (
  <svg width="48" height="88" viewBox="0 0 48 88" fill="none" stroke="currentColor" strokeWidth="2.4">
    <path d="M24 3c8 0 13.500 2.500 15 9.500 1 5 1.500 14 1.500 31.500s-.5 28-1.500 33C38 83 33 85 24 85S10 83 9 77C8 72 7.500 61.500 7.500 44S8 17.500 9 12.500C10.500 5.500 16 3 24 3z" />
    <path d="M12.500 29C16 26 32 26 35.500 29l-2.500 9.500c-4-1.200-14-1.200-18 0zM13 70c4 2.500 18 2.500 22 0l-2-6.500c-4 1-14 1-18 0z" />
    <path d="M12 34v31M36 34v31M7.500 31 3 33.500M40.500 31l4.500 2.500" strokeLinecap="round" />
  </svg>
);

/**
 * Shows while the brake is pressed at a standstill. The small car slides up for Reverse
 * and down for Drive when the real shifter moves. For show only: it can't be touched, and
 * nothing in this app can change the gear. Only the simulator lets you slide it.
 */
export function GearStrip() {
  const shown = useStore(car, showGearStrip);
  const gear = useStore(car, (c) => c.gear?.value);
  const on = (active: boolean, name: string | undefined) => (active ? `${name} ${styles.active}` : name);
  return (
    <div className={on(shown, styles.strip)} aria-hidden="true" data-testid="strip">
      <div className={on(gear === 'R', styles.up)}>
        <Arrow />
      </div>
      {gear && (
        <div className={`${styles.car} ${PLACE[gear]}`} data-testid="strip-car">
          <CarOutline />
        </div>
      )}
      <div className={on(gear === 'P' || gear === 'N', styles.letter)}>{gear === 'N' ? 'N' : 'P'}</div>
      <div className={on(gear === 'D', styles.down)}>
        <Arrow />
      </div>
    </div>
  );
}
