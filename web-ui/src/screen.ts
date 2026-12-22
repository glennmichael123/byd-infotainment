import { CORNERS, type CarState, type Corner, type Near } from './car/state.ts';

export type View = 'road' | 'above' | 'parked';
export type Level = 'close' | 'veryClose';
export type Warnings = Readonly<Partial<Record<Corner, Level>>>;

export type Lock = 'locked' | 'unlocked' | 'unknown';

export interface Screen {
  view: View;
  warnings: Warnings;
  /** Shown when some or all corners are unknown, so silence is never taken for "clear". */
  notice: string | null;
  /** The padlock beside the clock, on every screen. */
  lock: Lock;
  /** Windows that are surely open, which light up. Only while parked. */
  openWindows: readonly Corner[];
  /** The same in words, because the left side is out of sight. null = all closed, or not parked. */
  windows: string | null;
}

/** Below this the car is shown from above. It goes back to the road only above the second. */
const SLOW_KMH = 7;
const ROAD_KMH = 11;

const CORNER_NAMES: Record<Corner, string> = {
  frontLeft: 'front left',
  frontRight: 'front right',
  rearLeft: 'rear left',
  rearRight: 'rear right',
};
export const warningText = (corner: Corner, level: Level) =>
  `${level === 'close' ? 'Close' : 'Very close'}, ${CORNER_NAMES[corner]}`;

function chooseView(car: CarState, current: View | null): View {
  const gear = car.gear?.value;
  if (gear === 'P') return 'parked';
  if (gear === 'R') return 'above';
  const speed = car.speedKmh?.value;
  // Speed or gear unknown, or only a GPS speed: stay on the road and don't guess.
  if (gear === undefined || speed === undefined || car.speedFromGps) return 'road';
  if (speed < SLOW_KMH) return 'above';
  return current === 'above' && speed <= ROAD_KMH ? 'above' : 'road';
}

/** Locked only when every door says so, and unlocked as soon as one does. */
function lockState(car: CarState): Lock {
  const doors = CORNERS.map((corner) => car.locked?.value[corner] ?? null);
  if (doors.includes(false)) return 'unlocked';
  return doors.includes(null) ? 'unknown' : 'locked';
}

function windowState(car: CarState): Pick<Screen, 'openWindows' | 'windows'> {
  const states = car.windowsOpen?.value;
  const openWindows = CORNERS.filter((corner) => states?.[corner] === true);
  const unsure = CORNERS.some((corner) => typeof states?.[corner] !== 'boolean');
  const names = openWindows.map((corner) => CORNER_NAMES[corner]).join(', ');
  let windows: string | null = null;
  if (openWindows.length === CORNERS.length) windows = 'All windows open';
  else if (names)
    windows = `Open window${openWindows.length > 1 ? 's' : ''}: ${names}${unsure ? ' (others unknown)' : ''}`;
  else if (unsure) windows = 'Window status unknown';
  return { openWindows, windows };
}

/** The car data and the view showing now go in, and what to show comes out. */
export function chooseScreen(car: CarState, current: View | null): Screen {
  const view = chooseView(car, current);
  const lock = lockState(car);
  if (view === 'parked') return { view, warnings: {}, notice: null, lock, ...windowState(car) };
  const notParked = { lock, openWindows: [], windows: null };
  if (view !== 'above') return { view, warnings: {}, notice: null, ...notParked };

  const corners: Partial<Record<Corner, Near>> = car.parking?.value ?? {};
  const warnings: Partial<Record<Corner, Level>> = {};
  let unknown = 0;
  for (const corner of CORNERS) {
    const near = corners[corner] ?? 'unknown';
    if (near === 'unknown') unknown++;
    else if (near !== 'clear') warnings[corner] = near;
  }
  const notice =
    unknown === CORNERS.length
      ? 'Parking sensor data unavailable'
      : unknown > 0
        ? 'Some parking sensors unavailable'
        : null;
  return { view, warnings, notice, ...notParked };
}

/** The gear strip shows at this speed or lower. */
const STRIP_KMH = 2;

/**
 * Whether to show the gear strip: the brake is pressed and the car is stopped or nearly
 * so. If either is unknown it stays hidden, because the small P R N D is always there.
 */
export function showGearStrip(car: CarState): boolean {
  if (car.brake?.value !== true) return false;
  if (car.gear?.value === 'P') return true;
  // A GPS speed lags too much to say the car has stopped.
  return car.speedKmh !== null && !car.speedFromGps && car.speedKmh.value <= STRIP_KMH;
}
