import { onCommand, receive } from '../car/stores.ts';
import type { CarState, Corner, Gear, Headlights, Music, Near, Signal, Tyre } from '../car/state.ts';
import type { cost } from '../scene/status.ts';
import { createStore } from '../store.ts';

/** A made-up car for working on a Mac. null = the car doesn't say. Development only. */
export interface SimCar {
  gear: Gear | null;
  speedKmh: number | null;
  speedFromGps: boolean;
  night: boolean | null;
  brake: boolean | null;
  signal: Signal | null;
  headlights: Headlights | null;
  belt: boolean | null;
  parking: Record<Corner, Near> | null;
  locked: Record<Corner, boolean | null> | null;
  windowsOpen: Record<Corner, boolean | null> | null;
  bootOpen: boolean | null;
  batteryPercent: number | null;
  electricRangeKm: number | null;
  fuelPercent: number | null;
  fuelRangeKm: number | null;
  tyresPsi: Record<Tyre, number | null> | null;
  music: Music;
}

const CLEAR: Record<Corner, Near> = { frontLeft: 'clear', frontRight: 'clear', rearLeft: 'clear', rearRight: 'clear' };
const each = (frontLeft: boolean, others: boolean) => ({
  frontLeft,
  frontRight: others,
  rearLeft: others,
  rearRight: others,
});
export const LOCKS = { locked: each(true, true), unlocked: each(false, false) };
export const WINDOWS = {
  closed: each(false, false),
  'driver open': each(true, false),
  'right side open': { ...each(false, false), frontRight: true, rearRight: true },
  'all open': each(true, true),
};
export const TRACK = { title: 'Evening drive', artist: 'Sample artist', playing: true };

export const BASE: SimCar = {
  gear: 'D',
  speedKmh: 42,
  speedFromGps: false,
  night: false,
  brake: false,
  signal: 'off',
  headlights: 'off',
  belt: true,
  parking: CLEAR,
  locked: LOCKS.locked,
  windowsOpen: WINDOWS.closed,
  bootOpen: false,
  batteryPercent: 72,
  electricRangeKm: 68,
  fuelPercent: 80,
  fuelRangeKm: 610,
  tyresPsi: { fl: 36, fr: 36, rl: 35, rr: 35 },
  music: { access: true, track: TRACK },
};

/** One for each screen in the mockup. Anything not listed is known and clear. */
export const PRESETS = {
  'driving-day': { label: 'Driving, day', car: {} },
  'driving-night': { label: 'Driving, night', car: { speedKmh: 68, night: true, headlights: 'low' } },
  'signalling-left': { label: 'Signalling left', car: { speedKmh: 54, signal: 'left' } },
  'slow-parking': {
    label: 'Slow parking, from above',
    car: { speedKmh: 3, parking: { ...CLEAR, frontLeft: 'close', frontRight: 'veryClose' } },
  },
  parked: { label: 'Parked', car: { gear: 'P', speedKmh: 0, locked: LOCKS.unlocked, belt: false } },
} satisfies Record<string, { label: string; car: Partial<SimCar> }>;
export type PresetName = keyof typeof PRESETS;
export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[];

export const sim = createStore<SimCar>(BASE);
export const preset = createStore<PresetName | null>(null);
export const playing = createStore(false);

export const GEARS: Gear[] = ['P', 'R', 'N', 'D'];
export const HEADLIGHTS: Headlights[] = ['off', 'parking', 'low', 'high'];
export type Pedal = 'brake' | 'accelerator';
/** The pedal held down right now. */
export const foot = createStore<Pedal | null>(null);

// So tests can set any value: simulator.change({ speedKmh: null }, true)
declare global {
  interface Window {
    simulator?: { change: typeof change; choose: typeof choose; cost: typeof cost };
  }
}

const TICK_MS = 50;
const HOLD_MS = 6000;
/** How fast the made-up car speeds up and brakes, in km/h each second. */
const FASTER = 13;
const SLOWER = 24;
/** With no pedal pressed: strong regen, as the owner drives. In N nothing slows the car but the road. */
const REGEN = 10;
const ROLLING = 2;
const TOP = { forward: 110, reverse: 20 };
/** The made-up car locks its doors at this speed, and unlocks them in P. The real one's speed isn't known. */
const LOCK_KMH = 20;

let speed = 0;
/** The pedals drive the car, not a chosen speed. */
let pedals = false;
let shownMusic = '';

function sendAll(now: number) {
  const s = sim.get();
  const read = <T>(value: T | null) => (value === null ? null : { value, at: now });
  const state: CarState = {
    gear: read(s.gear),
    speedKmh: s.speedKmh === null ? null : read(speed),
    speedFromGps: s.speedFromGps,
    batteryPercent: read(s.batteryPercent),
    electricRangeKm: read(s.electricRangeKm),
    fuelPercent: read(s.fuelPercent),
    fuelRangeKm: read(s.fuelRangeKm),
    tyresPsi: read(s.tyresPsi),
    signal: read(s.signal),
    headlights: read(s.headlights),
    belt: read(s.belt),
    parking: read(s.parking),
    locked: read(s.locked),
    windowsOpen: read(s.windowsOpen),
    bootOpen: read(s.bootOpen),
    night: read(s.night),
    brake: read(s.brake),
  };
  // The same JSON and the same way in as the real car.
  receive(JSON.stringify({ type: 'car', now, state }));
  const music = JSON.stringify({ type: 'music', music: s.music });
  if (music !== shownMusic) receive(music);
  shownMusic = music;
}

/** Changes the made-up car. The speed gets there like a real car, unless `now` is set. */
export function change(part: Partial<SimCar>, now = false) {
  if (part.gear === 'P' && sim.get().gear !== 'P' && sim.get().locked) part = { locked: LOCKS.unlocked, ...part };
  sim.set({ ...sim.get(), ...part });
  if ('speedKmh' in part) pedals = false;
  const { gear, speedKmh } = sim.get();
  if (now || gear === 'P') speed = speedKmh ?? 0;
  sendAll(performance.now());
}

export function choose(name: PresetName, now = false) {
  preset.set(name);
  change({ ...BASE, ...PRESETS[name].car }, now);
}

/** A press shorter than this is a tap. */
const TAP_MS = 250;
/** When the brake was pressed while it was already staying down. */
let tapFrom: number | null = null;

export function press(pedal: Pedal) {
  const { brake } = sim.get();
  playing.set(false);
  preset.set(null);
  // Once stopped the brake stays down, so one mouse can also pick a gear. A quick tap lets go.
  tapFrom = pedal === 'brake' && brake && speed === 0 ? performance.now() : null;
  pedals = true;
  foot.set(pedal);
  // An unknown brake stays unknown.
  if (brake !== null) change({ brake: pedal === 'brake' });
}

export function release(pedal: Pedal) {
  if (foot.get() !== pedal) return;
  foot.set(null);
  if (pedal !== 'brake' || !sim.get().brake) return;
  const tapped = tapFrom !== null && performance.now() - tapFrom < TAP_MS;
  if (speed > 0 || tapped) change({ brake: false });
}

/** Moves the speed for the time that passed, by the pedals or towards the chosen speed. */
function drive(seconds: number) {
  const { gear, speedKmh } = sim.get();
  if (!pedals) {
    const goal = speedKmh ?? 0;
    const step = (goal < speed ? SLOWER : FASTER) * seconds;
    speed = Math.abs(goal - speed) <= step ? goal : speed + Math.sign(goal - speed) * step;
    return;
  }
  const pushing = foot.get() === 'accelerator' && gear !== 'P' && gear !== 'N';
  const top = gear === 'R' ? TOP.reverse : TOP.forward;
  if (pushing && speed < top) speed = Math.min(top, speed + FASTER * seconds);
  else if (!pushing) {
    const slower = foot.get() === 'brake' ? SLOWER : gear === 'N' ? ROLLING : REGEN;
    speed = Math.max(0, speed - slower * seconds);
  }
  if (speedKmh !== null && speedKmh !== speed) sim.set({ ...sim.get(), speedKmh: speed });
}

const typing = (e: KeyboardEvent) =>
  e.metaKey ||
  e.ctrlKey ||
  e.altKey ||
  (e.target instanceof Element && e.target.closest('input:not([type="checkbox"]), select') !== null);

/** Hold W to accelerate and S to brake, like the real pedals. */
const PEDAL_KEYS: Partial<Record<string, Pedal>> = { w: 'accelerator', s: 'brake' };
function listenForPedalKeys() {
  const stop = new AbortController();
  const down = new Set<Pedal>();
  const push = (pedal: Pedal) => {
    const { gear } = sim.get();
    // The accelerator does nothing in P and N.
    if (pedal === 'brake' || (gear !== 'P' && gear !== 'N')) press(pedal);
  };
  addEventListener(
    'keydown',
    (e) => {
      const pedal = PEDAL_KEYS[e.key.toLowerCase()];
      if (!pedal || e.repeat || typing(e)) return;
      down.add(pedal);
      push(pedal);
    },
    { signal: stop.signal },
  );
  addEventListener(
    'keyup',
    (e) => {
      const pedal = PEDAL_KEYS[e.key.toLowerCase()];
      if (!pedal || !down.delete(pedal)) return;
      release(pedal);
      // The other key may still be held.
      down.forEach(push);
    },
    { signal: stop.signal },
  );
  addEventListener(
    'blur',
    () => {
      down.forEach(release);
      down.clear();
    },
    { signal: stop.signal },
  );
  return () => stop.abort();
}

/** J signals left and L right. The same key again turns the signal off. */
const SIGNAL_KEYS: Partial<Record<string, Signal>> = { j: 'left', l: 'right' };
function signalByKey(e: KeyboardEvent) {
  const side = SIGNAL_KEYS[e.key.toLowerCase()];
  if (!side || e.repeat || typing(e)) return;
  change({ signal: sim.get().signal === side ? 'off' : side });
}

/** H goes to the next headlight setting. B fastens or unfastens the belt. */
function lightsAndBeltByKey(e: KeyboardEvent) {
  if (e.repeat || typing(e)) return;
  const { headlights, belt } = sim.get();
  const key = e.key.toLowerCase();
  if (key === 'h')
    change({ headlights: HEADLIGHTS[(HEADLIGHTS.indexOf(headlights ?? 'high') + 1) % HEADLIGHTS.length]! });
  else if (key === 'b') change({ belt: !belt });
}

/** Tapping the padlock locks or unlocks the made-up car. In the real app a tap does nothing. */
function tapPadlock(e: Event) {
  if (!(e.target instanceof Element) || !e.target.closest('[data-testid="padlock"]')) return;
  change({ locked: sim.get().locked === LOCKS.locked ? LOCKS.unlocked : LOCKS.locked });
}

export function startSimulator() {
  onCommand((command) => {
    const { music } = sim.get();
    if (command.type === 'openMusicAccess') change({ music: { access: true, track: TRACK } });
    else if (command.type === 'playPause' && music.access && music.track)
      change({ music: { access: true, track: { ...music.track, playing: !music.track.playing } } });
  });

  const wanted = new URLSearchParams(location.search).get('screen');
  choose(PRESET_NAMES.find((name) => name === wanted) ?? 'driving-day', true);

  let last = performance.now();
  let held = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    const passed = Math.min(1000, now - last);
    last = now;
    const before = speed;
    drive(passed / 1000);
    if (before < LOCK_KMH && speed >= LOCK_KMH && sim.get().locked === LOCKS.unlocked) change({ locked: LOCKS.locked });
    held = playing.get() ? held + passed : 0;
    if (held > HOLD_MS) {
      held = 0;
      const at = PRESET_NAMES.indexOf(preset.get() ?? 'parked');
      choose(PRESET_NAMES[(at + 1) % PRESET_NAMES.length]!);
    }
    sendAll(now);
  }, TICK_MS);
  document.addEventListener('click', tapPadlock);
  document.addEventListener('keydown', signalByKey);
  document.addEventListener('keydown', lightsAndBeltByKey);
  const stopPedalKeys = listenForPedalKeys();
  return () => {
    clearInterval(timer);
    stopPedalKeys();
    document.removeEventListener('click', tapPadlock);
    document.removeEventListener('keydown', signalByKey);
    document.removeEventListener('keydown', lightsAndBeltByKey);
  };
}
