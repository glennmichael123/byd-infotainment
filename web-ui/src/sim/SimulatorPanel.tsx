import { useEffect, useState } from 'react';
import { CORNERS, TYRES, type Gear, type Near, type Signal } from '../car/state.ts';
import { cost } from '../scene/status.ts';
import { useStore } from '../store.ts';
import {
  BASE,
  change,
  choose,
  playing,
  PRESET_NAMES,
  PRESETS,
  preset,
  sim,
  startSimulator,
  TRACK,
} from './simulator.ts';
import styles from './SimulatorPanel.module.css';

const UNKNOWN = 'unknown';

function Choice<T extends string>(props: {
  label: string;
  value: T | null;
  options: readonly T[];
  onChange: (value: T | null) => void;
}) {
  return (
    <label>
      {props.label}
      <select
        value={props.value ?? UNKNOWN}
        onChange={(e) => props.onChange(props.options.find((o) => o === e.target.value) ?? null)}
      >
        {[...props.options, ...((props.options as readonly string[]).includes(UNKNOWN) ? [] : [UNKNOWN])].map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

/** A slider with an "unknown" tick box. Unticking it brings the sample value back. */
function Amount(props: {
  label: string;
  value: number | null;
  max: number;
  sample: number;
  onChange: (value: number | null) => void;
}) {
  return (
    <label>
      {props.label}
      <input
        type="range"
        min="0"
        max={props.max}
        value={props.value ?? 0}
        disabled={props.value === null}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
      <input
        type="checkbox"
        aria-label={`${props.label} unknown`}
        checked={props.value === null}
        onChange={(e) => props.onChange(e.target.checked ? null : props.sample)}
      />
      ?
    </label>
  );
}

const MUSIC = {
  playing: { access: true, track: TRACK },
  paused: { access: true, track: { ...TRACK, playing: false } },
  'long name': {
    access: true,
    track: {
      title: 'A very long song title that goes on and on and never seems to end',
      artist: 'An equally long list of artists, featuring several more of them',
      playing: true,
    },
  },
  none: { access: true, track: null },
  'not allowed': { access: false },
} as const;
const GEARS: Gear[] = ['P', 'R', 'N', 'D'];
const SIGNALS: Signal[] = ['off', 'left', 'right', 'hazard'];
const NEAR: Near[] = ['clear', 'close', 'veryClose', 'unknown'];

/** What the drawing costs right now. On this computer, so it says nothing about the car. */
function Cost() {
  const [text, setText] = useState('');
  useEffect(() => {
    let last = { ...cost };
    const timer = setInterval(() => {
      const heap = (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
      setText(
        [
          `${cost.frames - last.frames} frames a second`,
          `car drawn ${cost.carDraws - last.carDraws} times`,
          `last frame ${cost.frameMs.toFixed(1)} ms, ${cost.calls} draw calls, ${cost.triangles} triangles`,
          `script memory ${heap ? Math.round(heap / 1e6) : '?'} MB`,
          `quality step ${cost.level}`,
        ].join(' · '),
      );
      last = { ...cost };
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  return <div className={styles.row}>{text}</div>;
}

export default function SimulatorPanel() {
  useEffect(() => {
    window.simulator = { change, choose, cost };
    return startSimulator();
  }, []);
  const s = useStore(sim, (v) => v);
  const current = useStore(preset, (v) => v);
  const loop = useStore(playing, (v) => v);
  const [open, setOpen] = useState(false);
  const music = (Object.keys(MUSIC) as (keyof typeof MUSIC)[]).find(
    (k) => JSON.stringify(MUSIC[k]) === JSON.stringify(s.music),
  );

  return (
    <aside className={styles.panel} aria-label="Simulator" data-testid="simulator">
      <div className={styles.row}>
        {PRESET_NAMES.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === current}
            onClick={() => {
              playing.set(false);
              choose(name);
            }}
          >
            {PRESETS[name].label}
          </button>
        ))}
        <button type="button" aria-pressed={loop} onClick={() => playing.set(!loop)}>
          {loop ? 'Pause' : 'Play all'}
        </button>
        <button type="button" aria-pressed={s.brake === true} onClick={() => change({ brake: !s.brake })}>
          Brake pedal
        </button>
        {s.brake &&
          GEARS.map((gear) => (
            <button
              key={gear}
              type="button"
              aria-pressed={gear === s.gear}
              onClick={() => change({ gear, speedKmh: 0 })}
            >
              {gear}
            </button>
          ))}
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Fewer controls' : 'More controls'}
        </button>
      </div>
      {open && (
        <>
          <Cost />
          <div className={styles.row}>
            <Choice label="Gear" value={s.gear} options={GEARS} onChange={(gear) => change({ gear })} />
            <Amount
              label="Speed"
              value={s.speedKmh}
              max={110}
              sample={42}
              onChange={(speedKmh) => change({ speedKmh })}
            />
            <label>
              Speed from GPS
              <input
                type="checkbox"
                checked={s.speedFromGps}
                onChange={(e) => change({ speedFromGps: e.target.checked })}
              />
            </label>
            <Choice
              label="Light"
              value={s.night === null ? null : s.night ? 'night' : 'day'}
              options={['day', 'night']}
              onChange={(v) => change({ night: v === null ? null : v === 'night' })}
            />
            <Choice
              label="Brake"
              value={s.brake === null ? null : s.brake ? 'pressed' : 'released'}
              options={['pressed', 'released']}
              onChange={(v) => change({ brake: v === null ? null : v === 'pressed' })}
            />
            <Choice label="Signal" value={s.signal} options={SIGNALS} onChange={(signal) => change({ signal })} />
            <Choice
              label="Music"
              value={music ?? 'playing'}
              options={Object.keys(MUSIC) as (keyof typeof MUSIC)[]}
              onChange={(v) => change({ music: v ? MUSIC[v] : { access: true, track: null } })}
            />
          </div>
          <div className={styles.row}>
            <label>
              No parking data
              <input
                type="checkbox"
                checked={s.parking === null}
                onChange={(e) => change({ parking: e.target.checked ? null : BASE.parking })}
              />
            </label>
            {s.parking &&
              CORNERS.map((corner) => (
                <Choice
                  key={corner}
                  label={corner}
                  value={s.parking![corner]}
                  options={NEAR}
                  onChange={(v) => change({ parking: { ...s.parking!, [corner]: v ?? UNKNOWN } })}
                />
              ))}
          </div>
          <div className={styles.row}>
            <Amount
              label="Battery"
              value={s.batteryPercent}
              max={100}
              sample={72}
              onChange={(batteryPercent) => change({ batteryPercent })}
            />
            <Amount
              label="Electric km"
              value={s.electricRangeKm}
              max={95}
              sample={68}
              onChange={(electricRangeKm) => change({ electricRangeKm })}
            />
            <Amount
              label="Fuel"
              value={s.fuelPercent}
              max={100}
              sample={80}
              onChange={(fuelPercent) => change({ fuelPercent })}
            />
            <Amount
              label="Fuel km"
              value={s.fuelRangeKm}
              max={760}
              sample={610}
              onChange={(fuelRangeKm) => change({ fuelRangeKm })}
            />
            {TYRES.map((tyre) => (
              <Amount
                key={tyre}
                label={`Tyre ${tyre}`}
                value={s.tyresPsi?.[tyre] ?? null}
                max={50}
                sample={BASE.tyresPsi![tyre]!}
                onChange={(psi) => change({ tyresPsi: { ...(s.tyresPsi ?? BASE.tyresPsi!), [tyre]: psi } })}
              />
            ))}
          </div>
        </>
      )}
    </aside>
  );
}
