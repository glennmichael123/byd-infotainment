import { car } from '../car/stores.ts';
import { useStore } from '../store.ts';
import { BeltIcon, HeadlightIcon } from './icons.tsx';
import styles from './ui.module.css';

const HEADLIGHTS = {
  off: 'Headlights off',
  parking: 'Parking lights on',
  low: 'Low beam on',
  high: 'High beam on',
  unknown: 'Headlight status unknown',
};

/**
 * The headlights and the driver's belt, under the speed. The belt goes away once it is fastened. A question
 * mark means the car doesn't say. For show only: the car's own warnings are the ones to trust.
 */
export function Telltales() {
  const headlights = useStore(car, (c) => c.headlights?.value ?? 'unknown');
  const belt = useStore(car, (c) => c.belt?.value ?? 'unknown');
  return (
    <div className={styles.telltales}>
      <div
        className={styles[`light-${headlights}`]}
        role="img"
        aria-label={HEADLIGHTS[headlights]}
        data-testid="headlights"
      >
        <HeadlightIcon shape={headlights === 'parking' || headlights === 'high' ? headlights : 'low'} />
        {headlights === 'unknown' && '?'}
      </div>
      {belt !== true && (
        <div
          className={belt === 'unknown' ? undefined : styles.unfastened}
          role="img"
          aria-label={belt === 'unknown' ? 'Belt status unknown' : "Driver's belt not fastened"}
          data-testid="belt"
        >
          <BeltIcon />
          {belt === 'unknown' && '?'}
        </div>
      )}
    </div>
  );
}
