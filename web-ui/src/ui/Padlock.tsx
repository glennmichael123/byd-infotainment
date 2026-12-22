import { useEffect, useRef, useState } from 'react';
import { motion, onFrame, screen } from '../cockpit.ts';
import { useStore } from '../store.ts';
import { aboveCar } from '../views.ts';
import styles from './Padlock.module.css';

const LABELS = { locked: 'Locked', unlocked: 'Unlocked', unknown: 'Lock status unknown' };

/** Just above the car, and only in P. */
export function Padlock({ narrow }: { narrow: boolean }) {
  const parked = useStore(screen, (s) => s.view === 'parked');
  return parked ? <Lock narrow={narrow} /> : null;
}

/**
 * Open or closed like the doors. It snaps shut when they lock, and then goes away, so no padlock
 * in P means locked. For show only: a tap does nothing. A question mark means the car doesn't say.
 */
function Lock({ narrow }: { narrow: boolean }) {
  const place = useRef<HTMLDivElement>(null);
  // Stays above the car while the camera moves, written straight to the page and not through React.
  useEffect(() => {
    let last: unknown = null;
    const write = () => {
      if (!place.current || motion.pose === last) return;
      last = motion.pose;
      const { x, y } = aboveCar(motion.pose, narrow);
      place.current.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    write();
    return onFrame(write);
  }, [narrow]);

  const lock = useStore(screen, (s) => s.lock);
  const [shown, setShown] = useState(lock);
  const [snap, setSnap] = useState(false);
  if (lock !== shown) {
    setShown(lock);
    // Only when we saw it lock, not when the first answer comes in.
    setSnap(shown === 'unlocked' && lock === 'locked');
  }
  return (
    <div ref={place} className={styles.place}>
      <svg
        className={`${styles.padlock} ${styles[lock]} ${snap ? styles.snap : ''}`}
        width="42"
        height="42"
        viewBox="0 0 24 24"
        role="img"
        aria-label={LABELS[lock]}
        data-testid="padlock"
      >
        <path className={styles.shackle} d="M8.2 11.500V7.300a3.800 3.800 0 0 1 7.600 0v4.200" />
        <rect className={styles.body} x="5" y="11" width="14" height="10" rx="2.200" />
        {lock === 'unknown' && (
          <path
            className={styles.question}
            d="M10.700 14.800a1.400 1.400 0 1 1 1.900 1.300c-.4.200-.6.400-.6.900M12 18.900v.1"
          />
        )}
      </svg>
    </div>
  );
}
