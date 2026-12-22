import { useState } from 'react';
import { screen } from '../cockpit.ts';
import { useStore } from '../store.ts';
import styles from './Padlock.module.css';

const LABELS = { locked: 'Locked', unlocked: 'Unlocked', unknown: 'Lock status unknown' };

/**
 * Open or closed like the doors. It snaps shut when they lock, for example when the car locks
 * itself as it drives off. For show only: a tap does nothing. A question mark means the car
 * doesn't say.
 */
export function Padlock() {
  const lock = useStore(screen, (s) => s.lock);
  const [shown, setShown] = useState(lock);
  const [snap, setSnap] = useState(false);
  if (lock !== shown) {
    setShown(lock);
    // Only when we saw it lock, not when the first answer comes in.
    setSnap(shown === 'unlocked' && lock === 'locked');
  }
  return (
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
  );
}
