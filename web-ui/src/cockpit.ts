import { car } from './car/stores.ts';
import { HOLD_MS, WarningHold } from './hold.ts';
import { Motion, type Target } from './motion.ts';
import { chooseScreen, isLeaving, showGearStrip, type Screen } from './screen.ts';
import { createStore } from './store.ts';
import { applyTheme } from './theme.ts';

/** What the screen shows now, chosen from the car data. */
export const screen = createStore<Screen>({
  view: 'road',
  warnings: {},
  notice: null,
  lock: 'unknown',
  open: [],
  openText: null,
  strip: false,
  leaving: false,
});
/** Whether a signalling lamp is lit at this moment. The arrow and the 3D lamp both follow it. */
export const blinkOn = createStore(false);
/** Whether the camera has stopped, so labels beside the car can appear. */
export const arrived = createStore(true);
export const motion = new Motion();

const FRAME_MS = 1000 / 30;
type FrameListener = (moving: boolean) => void;
const frameListeners = new Set<FrameListener>();
/** Called after each step, at most 30 times a second, and only while something changes. */
export function onFrame(listener: FrameListener) {
  frameListeners.add(listener);
  return () => void frameListeners.delete(listener);
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const hold = new WarningHold();
const target: Target = { speedKmh: null, view: 'road', night: false, signal: 'off', warnings: {} };
let frame = 0;
let last: number | null = null;
let holdTimer: ReturnType<typeof setTimeout> | undefined;
let nightText: boolean | null = null;
let heardGear = false;

function publish(moving: boolean) {
  blinkOn.set(motion.blinkOn);
  arrived.set(motion.arrived);
  if (motion.nightText !== nightText) {
    nightText = motion.nightText;
    applyTheme(nightText ? 'night' : 'day');
  }
  frameListeners.forEach((listener) => listener(moving));
}

function tick(now: number) {
  frame = 0;
  // A little slack, so a 60 Hz screen gives an even 30 and not an uneven 20 to 30.
  if (last !== null && now - last < FRAME_MS - 5) {
    frame = requestAnimationFrame(tick);
    return;
  }
  // After a long pause, such as a hidden page, carry on instead of racing to catch up.
  const dt = last === null ? 1 / 30 : Math.min(0.25, (now - last) / 1000);
  const moving = motion.step(dt, target, calm.matches);
  last = moving ? now : null;
  publish(moving);
  if (moving) frame = requestAnimationFrame(tick);
}

/** Draw the next frame, and keep going for as long as something moves. */
export function wake() {
  if (!frame) frame = requestAnimationFrame(tick);
}

function update() {
  const state = car.get();
  const next = chooseScreen(state, target.view);
  if (next.view !== 'above') hold.clear();
  const held = hold.update(next.warnings, state.parking, performance.now());
  clearTimeout(holdTimer);
  if (held.holding) holdTimer = setTimeout(update, HOLD_MS);

  // The first data from the car opens the right screen directly, instead of moving there.
  if (!heardGear && state.gear) {
    heardGear = true;
    motion.snap();
  }

  const before = { ...target };
  const lit = screen.get().open.join();
  target.speedKmh = state.speedKmh?.value ?? null;
  target.view = next.view;
  // Not knowing whether it is night is no reason to change the colours.
  target.night = state.night?.value ?? target.night;
  target.signal = state.signal?.value ?? 'off';
  target.warnings = held.warnings;
  screen.set({
    ...next,
    warnings: held.warnings,
    strip: showGearStrip(state, screen.get().strip),
    leaving: isLeaving(state, screen.get().leaving),
  });
  if (JSON.stringify(before) !== JSON.stringify(target) || lit !== next.open.join()) wake();
}

export function startCockpit() {
  // Settle on the first screen before anything is drawn, so nothing slides in at the start.
  update();
  motion.step(0, target, calm.matches);
  publish(false);
  car.subscribe(update);
  calm.addEventListener('change', wake);
}
