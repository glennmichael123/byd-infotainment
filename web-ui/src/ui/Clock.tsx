import { useEffect, useState } from 'react';
import { hour12 } from '../car/stores.ts';
import { useStore } from '../store.ts';
import { clockText } from './format.ts';
import { Padlock } from './Padlock.tsx';
import styles from './ui.module.css';

/** The clock, with the padlock on its left. */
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
    <div className={styles.topRight}>
      <Padlock />
      <div className={styles.clock} data-testid="clock">
        {clockText(now, twelve)}
      </div>
    </div>
  );
}
