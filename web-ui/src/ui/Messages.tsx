import { useEffect, useRef } from 'react';
import { CORNERS, type Corner } from '../car/state.ts';
import { car } from '../car/stores.ts';
import { blinkOn, motion, onFrame, screen } from '../cockpit.ts';
import { warningText } from '../screen.ts';
import { useStore } from '../store.ts';
import { project } from '../views.ts';
import { ArrowIcon, UnavailableIcon, WarningIcon } from './icons.tsx';
import styles from './ui.module.css';

function CornerChip({ corner }: { corner: Corner }) {
  const level = useStore(screen, (s) => s.warnings[corner]);
  if (!level) return null;
  return (
    <div className={`${styles.chip} ${styles[corner]}`} role="status">
      <WarningIcon colour={level === 'close' ? 'caution' : 'danger'} />
      {warningText(corner, level)}
    </div>
  );
}

/** Messages appear straight away. Only the shadows on the ground fade. */
export function Messages() {
  const notice = useStore(screen, (s) => s.notice);
  return (
    <>
      {CORNERS.map((corner) => (
        <CornerChip key={corner} corner={corner} />
      ))}
      {notice && (
        <div className={styles.notice} role="status">
          <UnavailableIcon />
          {notice}
        </div>
      )}
    </>
  );
}

export function Arrows() {
  const onRoad = useStore(screen, (s) => s.view === 'road');
  const signal = useStore(car, (c) => c.signal?.value);
  const lit = useStore(blinkOn, (b) => b);
  const shown = onRoad && lit;
  const both = useRef<HTMLDivElement>(null);
  // They stay beside the car when it changes lanes.
  useEffect(() => {
    if (!shown) return;
    const follow = () => {
      const x = project([motion.aside, 0.9, 0], motion.pose).x - project([0, 0.9, 0], motion.pose).x;
      if (both.current) both.current.style.transform = `translateX(${x.toFixed(1)}px)`;
    };
    follow();
    return onFrame(follow);
  }, [shown]);
  if (!shown) return null;
  return (
    <div ref={both} className={styles.arrows}>
      {(signal === 'left' || signal === 'hazard') && (
        <div className={styles.arrowLeft} role="img" aria-label="Signalling left">
          <ArrowIcon side="left" />
        </div>
      )}
      {(signal === 'right' || signal === 'hazard') && (
        <div className={styles.arrowRight} role="img" aria-label="Signalling right">
          <ArrowIcon side="right" />
        </div>
      )}
    </div>
  );
}
