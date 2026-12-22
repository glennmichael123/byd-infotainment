import { onCommand, receive } from '../car/stores.ts';
import type { CarState, Corner, Gear, Music, Near, Signal, Tyre, Usage } from '../car/state.ts';
import { createStore } from '../store.ts';

/** A made-up car for working on a Mac. null = the car doesn't say. Development only. */
export interface SimCar {
  gear: Gear | null;
  speedKmh: number | null;
  speedFromGps: boolean;
  night: boolean | null;
  signal: Signal | null;
  parking: Record<Corner, Near> | null;
  batteryPercent: number | null;
  electricRangeKm: number | null;
  fuelPercent: number | null;
  fuelRangeKm: number | null;
  tyresPsi: Record<Tyre, number | null> | null;
  music: Music;
  usage: Usage;
}

const CLEAR: Record<Corner, Near> = { frontLeft: 'clear', frontRight: 'clear', rearLeft: 'clear', rearRight: 'clear' };
export const TRACK = { title: 'Evening drive', artist: 'Sample artist', playing: true };

export const BASE: SimCar = {
  gear: 'D',
  speedKmh: 42,
  speedFromGps: false,
  night: false,
  signal: 'off',
  parking: CLEAR,
  batteryPercent: 72,
  electricRangeKm: 68,
  fuelPercent: 80,
  fuelRangeKm: 610,
  tyresPsi: { fl: 36, fr: 36, rl: 35, rr: 35 },
  music: { access: true, track: TRACK },
  usage: { cpuPercent: 12, memoryMb: 210 },
};

/** One for each screen in the mockup. Anything not listed is known and clear. */
export const PRESETS = {
  'driving-day': { label: 'Driving, day', car: {} },
  'driving-night': { label: 'Driving, night', car: { speedKmh: 68, night: true } },
  'signalling-left': { label: 'Signalling left', car: { speedKmh: 54, signal: 'left' } },
  'slow-parking': {
    label: 'Slow parking, from above',
    car: { speedKmh: 3, parking: { ...CLEAR, frontLeft: 'close', frontRight: 'veryClose' } },
  },
  parked: { label: 'Parked', car: { gear: 'P', speedKmh: 0 } },
} satisfies Record<string, { label: string; car: Partial<SimCar> }>;
export type PresetName = keyof typeof PRESETS;
export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[];

export const sim = createStore<SimCar>(BASE);
export const preset = createStore<PresetName | null>(null);
export const playing = createStore(false);

// So tests can set any value: simulator.change({ speedKmh: null }, true)
declare global {
  interface Window {
    simulator?: { change: typeof change; choose: typeof choose };
  }
}

const TICK_MS = 50;
const HOLD_MS = 6000;
/** How fast the made-up car speeds up and brakes, in km/h each second. */
const FASTER = 13;
const SLOWER = 24;

let speed = 0;
let shown: string[] = [];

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
    parking: read(s.parking),
    night: read(s.night),
  };
  // The same JSON and the same way in as the real car.
  receive(JSON.stringify({ type: 'car', now, state }));
  const slow = [JSON.stringify({ type: 'music', music: s.music }), JSON.stringify({ type: 'usage', usage: s.usage })];
  slow.forEach((json, i) => json !== shown[i] && receive(json));
  shown = slow;
}

/** Changes the made-up car. The speed gets there like a real car, unless `now` is set. */
export function change(part: Partial<SimCar>, now = false) {
  sim.set({ ...sim.get(), ...part });
  const { gear, speedKmh } = sim.get();
  if (now || gear === 'P') speed = speedKmh ?? 0;
  sendAll(performance.now());
}

export function choose(name: PresetName, now = false) {
  preset.set(name);
  change({ ...BASE, ...PRESETS[name].car }, now);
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
    const goal = sim.get().speedKmh ?? 0;
    const step = ((goal < speed ? SLOWER : FASTER) * passed) / 1000;
    speed = Math.abs(goal - speed) <= step ? goal : speed + Math.sign(goal - speed) * step;
    held = playing.get() ? held + passed : 0;
    if (held > HOLD_MS) {
      held = 0;
      const at = PRESET_NAMES.indexOf(preset.get() ?? 'parked');
      choose(PRESET_NAMES[(at + 1) % PRESET_NAMES.length]!);
    }
    sendAll(now);
  }, TICK_MS);
  return () => clearInterval(timer);
}
