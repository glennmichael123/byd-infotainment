import { CORNERS, type CarState, type Corner, type Glass, type Near } from './car/state.ts';

export type View = 'road' | 'above' | 'parked';
export type Level = 'close' | 'veryClose';
export type Warnings = Readonly<Partial<Record<Corner, Level>>>;

export type Lock = 'locked' | 'unlocked' | 'unknown';

export interface Screen {
  view: View;
  warnings: Warnings;
  /** Shown when some or all corners are unknown, so silence is never taken for "clear". */
  notice: string | null;
  /** The padlock above the car, shown while parked. */
  lock: Lock;
  /** Windows and boot that are surely open, whose glass lights up. Only while parked. */
  open: readonly Glass[];
  /** The same in words, one line each, because the left side is out of sight. null = nothing to say. */
  openText: string | null;
  /** The gear strip. */
  strip: boolean;
  /** Left P, and not moved yet. */
  leaving: boolean;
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
  // Waiting to turn, not parking. The warnings only show from above, so anything near goes first.
  const signal = car.signal?.value;
  const near = CORNERS.some((corner) => ['close', 'veryClose'].includes(car.parking?.value[corner] ?? 'unknown'));
  if ((signal === 'left' || signal === 'right') && !near) return 'road';
  if (speed < SLOW_KMH) return 'above';
  return current === 'above' && speed <= ROAD_KMH ? 'above' : 'road';
}

/** Locked only when every door says so, and unlocked as soon as one does. */
function lockState(car: CarState): Lock {
  const doors = CORNERS.map((corner) => car.locked?.value[corner] ?? null);
  if (doors.includes(false)) return 'unlocked';
  return doors.includes(null) ? 'unknown' : 'locked';
}

function openings(car: CarState): Pick<Screen, 'open' | 'openText'> {
  const boot = car.bootOpen?.value;
  const states = car.windowsOpen?.value;
  const windows = CORNERS.filter((corner) => states?.[corner] === true);
  const unsure = CORNERS.some((corner) => typeof states?.[corner] !== 'boolean');
  const lines: string[] = [];

  if (boot) lines.push('Boot open');
  const names = windows.map((corner) => CORNER_NAMES[corner]).join(', ');
  if (windows.length === CORNERS.length) lines.push('All windows open');
  else if (names)
    lines.push(`Open window${windows.length > 1 ? 's' : ''}: ${names}${unsure ? ' (others unknown)' : ''}`);

  const windowsUnknown = unsure && !names;
  if (boot === undefined && windowsUnknown) lines.push('Boot and window status unknown');
  else if (boot === undefined) lines.push('Boot status unknown');
  else if (windowsUnknown) lines.push('Window status unknown');
  return { open: boot ? [...windows, 'boot'] : windows, openText: lines.join('\n') || null };
}

/** The car data and the view showing now go in, and what to show comes out. */
export function chooseScreen(car: CarState, current: View | null): Omit<Screen, 'strip' | 'leaving'> {
  const view = chooseView(car, current);
  const lock = lockState(car);
  if (view === 'parked') return { view, warnings: {}, notice: null, lock, ...openings(car) };
  const notParked = { lock, open: [], openText: null };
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

/** From this speed the car is moving. */
const MOVING_KMH = 1;

/** From P until the car first moves. So "Press to drive" shows when setting off, and not at every red light. */
export function isLeaving(car: CarState, leaving: boolean): boolean {
  if (car.gear?.value === 'P') return true;
  return leaving && (car.speedKmh?.value ?? 0) < MOVING_KMH;
}

/** The gear strip shows below this speed. It goes away only above the second, so it doesn't flicker. */
const STRIP_KMH = 15;
const STRIP_GONE_KMH = 17;

/** Whether to show the gear strip: while the car is slow, or parked with the brake pressed, ready to go. */
export function showGearStrip(car: CarState, shown: boolean): boolean {
  if (car.gear?.value === 'P') return car.brake?.value === true;
  const speed = car.speedKmh?.value;
  // Unknown stays hidden, because the small P R N D is always there.
  return speed !== undefined && (speed < STRIP_KMH || (shown && speed <= STRIP_GONE_KMH));
}
