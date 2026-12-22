import { CORNERS, TYRES, type CarState, type Corner, type Message, type Reading } from './state.ts';

type Fields = Record<string, unknown>;
/** Gives back the value if it is valid, or undefined if it isn't. */
type Check<T> = (value: unknown) => T | undefined;

const isFields = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);
const between =
  (min: number, max: number): Check<number> =>
  (v) =>
    typeof v === 'number' && v >= min && v <= max ? v : undefined;
const oneOf =
  <T extends string>(...options: T[]): Check<T> =>
  (v) =>
    options.find((option) => option === v);
const bool: Check<boolean> = (v) => (typeof v === 'boolean' ? v : undefined);
const text: Check<string> = (v) => (typeof v === 'string' ? v : undefined);
/** Every key gets a value: one bad tyre or corner is unknown, and the others are kept. */
const each =
  <K extends string, T>(keys: readonly K[], check: Check<T>, unknown: T): Check<Record<K, T>> =>
  (v) =>
    isFields(v) ? (Object.fromEntries(keys.map((key) => [key, check(v[key]) ?? unknown])) as Record<K, T>) : undefined;

/** A value that is malformed, or stamped later than the message itself, is unknown. */
function reading<T>(v: unknown, now: number, check: Check<T>): Reading<T> {
  if (!isFields(v) || typeof v.at !== 'number' || !(v.at <= now)) return null;
  const value = check(v.value);
  return value === undefined ? null : { value, at: v.at };
}

const percent = between(0, 100);
const km = between(0, 5000);
const psi = between(0, 150);

function carState(v: Fields, now: number): CarState {
  return {
    gear: reading(v.gear, now, oneOf('P', 'R', 'N', 'D')),
    speedKmh: reading(v.speedKmh, now, between(0, 400)),
    // If the sender didn't say, don't trust the speed to choose the view.
    speedFromGps: v.speedFromGps !== false,
    steeringDeg: reading(v.steeringDeg, now, between(-780, 780)),
    batteryPercent: reading(v.batteryPercent, now, percent),
    electricRangeKm: reading(v.electricRangeKm, now, km),
    fuelPercent: reading(v.fuelPercent, now, percent),
    fuelRangeKm: reading(v.fuelRangeKm, now, km),
    tyresPsi: reading(v.tyresPsi, now, each<'fl' | 'fr' | 'rl' | 'rr', number | null>(TYRES, psi, null)),
    signal: reading(v.signal, now, oneOf('off', 'left', 'right', 'hazard')),
    parking: reading(v.parking, now, each(CORNERS, oneOf('clear', 'close', 'veryClose', 'unknown'), 'unknown')),
    locked: reading(v.locked, now, each<Corner, boolean | null>(CORNERS, bool, null)),
    windowsOpen: reading(v.windowsOpen, now, each<Corner, boolean | null>(CORNERS, bool, null)),
    bootOpen: reading(v.bootOpen, now, bool),
    night: reading(v.night, now, bool),
    brake: reading(v.brake, now, bool),
  };
}

/** Checks one message from outside. Returns null if it can't be used at all. */
export function parseMessage(json: string): Message | null {
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isFields(v)) return null;

  switch (v.type) {
    case 'car': {
      if (typeof v.now !== 'number' || !isFields(v.state)) return null;
      return { type: 'car', now: v.now, state: carState(v.state, v.now) };
    }
    case 'music': {
      if (!isFields(v.music)) return null;
      const { access, track } = v.music;
      if (access === false) return { type: 'music', music: { access } };
      if (access !== true) return null;
      if (track === null) return { type: 'music', music: { access, track } };
      if (!isFields(track)) return null;
      const [title, artist, playing] = [text(track.title), text(track.artist), bool(track.playing)];
      if (title === undefined || playing === undefined) return null;
      return { type: 'music', music: { access, track: { title, artist: artist ?? '', playing } } };
    }
    case 'clock': {
      const hour12 = bool(v.hour12);
      return hour12 === undefined ? null : { type: 'clock', hour12 };
    }
    default:
      return null;
  }
}
