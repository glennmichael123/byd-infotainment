import { TYRES, type Tyre } from '../car/state.ts';
import { car, music, send } from '../car/stores.ts';
import { arrived, screen } from '../cockpit.ts';
import { useStore } from '../store.ts';
import { project, VIEWS, WHEELS } from '../views.ts';
import { DASH } from './format.ts';
import { NextIcon, NoteIcon, PauseIcon, PlayIcon, PreviousIcon } from './icons.tsx';
import styles from './ui.module.css';

export function MusicCard() {
  const state = useStore(music, (m) => m);
  const parked = useStore(car, (c) => c.gear?.value === 'P');
  if (!state) return null;
  if (!state.access) {
    // Asked only while parked. While driving the card is just gone.
    if (!parked) return null;
    return (
      <button type="button" className={styles.allow} onClick={() => send({ type: 'openMusicAccess' })}>
        Allow music access
      </button>
    );
  }
  if (!state.track) return null;
  const { title, artist, playing } = state.track;
  return (
    <section className={styles.music} aria-label="Now playing">
      <div className={styles.art}>
        <NoteIcon />
      </div>
      <p className={styles.track}>
        <span>{title}</span>
        <small>{artist}</small>
      </p>
      <button type="button" className={styles.control} aria-label="Previous" onClick={() => send({ type: 'previous' })}>
        <PreviousIcon />
      </button>
      <button
        type="button"
        className={styles.control}
        aria-label={playing ? 'Pause' : 'Play'}
        onClick={() => send({ type: 'playPause' })}
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <button type="button" className={styles.control} aria-label="Next" onClick={() => send({ type: 'next' })}>
        <NextIcon />
      </button>
    </section>
  );
}

const SHORT: Record<Tyre, string> = { fl: 'Front L', fr: 'Front R', rl: 'Rear L', rr: 'Rear R' };
const LONG: Record<Tyre, string> = { fl: 'Front left', fr: 'Front right', rl: 'Rear left', rr: 'Rear right' };

function Pressure({ tyre }: { tyre: Tyre }) {
  const psi = useStore(car, (c) => c.tyresPsi?.value[tyre] ?? null);
  return <>{psi === null ? DASH : Math.round(psi)}</>;
}

export function TyreCard() {
  const parked = useStore(screen, (s) => s.view === 'parked');
  if (parked) return null;
  return (
    <section className={styles.tyres} aria-label="Tyre pressure">
      <span>
        Tyres
        <br />
        psi
      </span>
      {TYRES.map((tyre) => (
        <div key={tyre}>
          <b>
            <Pressure tyre={tyre} />
          </b>
          {SHORT[tyre]}
        </div>
      ))}
    </section>
  );
}

/** From each wheel to the top middle of its label, so labels never cover the car. */
const LABEL_OFFSET: Record<Tyre, [number, number]> = {
  fl: [272, -270],
  fr: [155, 69],
  rl: [-232, -6],
  rr: [9, 119],
};
const LABELS = TYRES.map((tyre) => {
  const wheel = project(WHEELS[tyre], VIEWS.parked);
  const [dx, dy] = LABEL_OFFSET[tyre];
  const from = (px: number) => `calc(50% + ${Math.round(px)}px)`;
  return { tyre, style: { left: from(wheel.x + dx), top: from(wheel.y + dy) } };
});

/** Beside each wheel while parked, once the camera has stopped. */
export function WheelLabels() {
  const parked = useStore(screen, (s) => s.view === 'parked');
  const still = useStore(arrived, (a) => a);
  if (!parked || !still) return null;
  return (
    <>
      {LABELS.map(({ tyre, style }) => (
        <div key={tyre} className={`${styles.wheel} ${styles.appear}`} style={style} data-testid="wheel">
          <b>
            <Pressure tyre={tyre} /> <small>psi</small>
          </b>
          {LONG[tyre]}
        </div>
      ))}
    </>
  );
}
