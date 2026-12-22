import { CORNERS, type Corner } from '../car/state.ts';
import { car } from '../car/stores.ts';
import { blinkOn, screen } from '../cockpit.ts';
import { warningText } from '../screen.ts';
import { useStore } from '../store.ts';
import { ArrowIcon, UnavailableIcon, WarningIcon } from './icons.tsx';
import styles from './ui.module.css';

/** "Very close, rear left", on two lines when the window is narrow. */
function Warning({ text }: { text: string }) {
  const [near, where] = text.split(', ');
  return (
    <div className={styles.warning}>
      <span>{near},</span> <span>{where}</span>
    </div>
  );
}

function CornerChip({ corner }: { corner: Corner }) {
  const level = useStore(screen, (s) => s.warnings[corner]);
  if (!level) return null;
  return (
    <div className={`${styles.chip} ${styles[corner]}`} role="status">
      <WarningIcon colour={level === 'close' ? 'caution' : 'danger'} />
      <Warning text={warningText(corner, level)} />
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
  if (!onRoad || !lit) return null;
  return (
    <>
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
    </>
  );
}
