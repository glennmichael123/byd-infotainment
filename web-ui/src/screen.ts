import { CORNERS, type CarState, type Corner, type Near } from './car/state.ts';

export type View = 'road' | 'above' | 'parked';
export type Level = 'close' | 'veryClose';
export type Warnings = Readonly<Partial<Record<Corner, Level>>>;

export interface Screen {
  view: View;
  warnings: Warnings;
  /** Shown when some or all corners are unknown, so silence is never taken for "clear". */
  notice: string | null;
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

/** The car data and the view showing now go in, and what to show comes out. */
export function chooseScreen(car: CarState, current: View | null): Screen {
  const view = chooseView(car, current);
  if (view !== 'above') return { view, warnings: {}, notice: null };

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
  return { view, warnings, notice };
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
