import { parseMessage } from './car/parse.ts';
import { car, onCommand, receive } from './car/stores.ts';
import type { CarState, Message } from './car/state.ts';

declare global {
  interface Window {
    /** Added by the Android app. Missing in a normal browser. */
    CockpitApp?: { post(command: string): void };
    receiveFromCar?: (json: string) => void;
  }
}

/** How long each value may be shown after the car last confirmed it, in milliseconds. */
const LIMITS: Record<Exclude<keyof CarState, 'speedFromGps'>, number> = {
  gear: 1000,
  speedKmh: 1000,
  brake: 1000,
  signal: 1000,
  headlights: 1000,
  belt: 1000,
  parking: 500,
  locked: 1000,
  windowsOpen: 1000,
  bootOpen: 1000,
  night: 60_000,
  batteryPercent: 60_000,
  electricRangeKm: 60_000,
  fuelPercent: 60_000,
  fuelRangeKm: 60_000,
  tyresPsi: 600_000,
};
const NAMES = Object.keys(LIMITS) as (keyof typeof LIMITS)[];

let latest: Extract<Message, { type: 'car' }> | null = null;
/** The page's clock minus Android's clock, taken from the quickest message so far. */
let offset = Infinity;

/** Shows the newest data, with anything too old made unknown. */
function show() {
  if (!latest) return;
  const now = performance.now() - offset;
  const state = { ...latest.state };
  for (const name of NAMES) {
    const value = state[name];
    if (value && now - value.at > LIMITS[name]) state[name] = null;
  }
  car.set(state);
}

/** Connects the screens to the Android app. Does nothing in a browser. */
export function connectAndroid() {
  const app = window.CockpitApp;
  if (!app) return;
  window.receiveFromCar = (json) => {
    const message = parseMessage(json);
    if (message?.type !== 'car') return receive(json);
    offset = Math.min(offset, performance.now() - message.now);
    latest = message;
    show();
  };
  // If the car goes quiet, no message comes to say so.
  setInterval(show, 250);
  onCommand((command) => app.post(command.type));
  app.post('ready');
}
