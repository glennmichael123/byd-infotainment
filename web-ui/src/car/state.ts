/** null = the car hasn't told us. Never replace it with 0 or 'clear'. */
export type Reading<T> = {
  value: T;
  /** When the car last confirmed it, in milliseconds on the sender's steady clock. */
  at: number;
} | null;

/** 'unknown' = no sensor there, or no valid answer. */
export type Near = 'clear' | 'close' | 'veryClose' | 'unknown';
export type Gear = 'P' | 'R' | 'N' | 'D';
export type Signal = 'off' | 'left' | 'right' | 'hazard';
export type Headlights = 'off' | 'parking' | 'low' | 'high';
export type Corner = 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight';
/** The glass that can light up: a door's window, or the rear glass for the boot. */
export type Glass = Corner | 'boot';
export type Tyre = 'fl' | 'fr' | 'rl' | 'rr';

export const CORNERS: readonly Corner[] = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'];
export const GLASS: readonly Glass[] = [...CORNERS, 'boot'];
export const TYRES: readonly Tyre[] = ['fl', 'fr', 'rl', 'rr'];

/** The only thing the screens read. The simulator, recorded drives and the car all make it. */
export interface CarState {
  gear: Reading<Gear>;
  speedKmh: Reading<number>;
  /** true = show the speed, but never use it to choose the view. */
  speedFromGps: boolean;
  batteryPercent: Reading<number>;
  electricRangeKm: Reading<number>;
  fuelPercent: Reading<number>;
  fuelRangeKm: Reading<number>;
  tyresPsi: Reading<Record<Tyre, number | null>>;
  signal: Reading<Signal>;
  headlights: Reading<Headlights>;
  /** true = the driver's belt is fastened. */
  belt: Reading<boolean>;
  parking: Reading<Record<Corner, Near>>;
  /** Each door: true = locked, false = unlocked, null = the car doesn't say. */
  locked: Reading<Record<Corner, boolean | null>>;
  /** Each window: true = open, even a little, false = closed, null = the car doesn't say. */
  windowsOpen: Reading<Record<Corner, boolean | null>>;
  bootOpen: Reading<boolean>;
  night: Reading<boolean>;
  /** true = the brake pedal is pressed. Only used to show the gear strip while parked. */
  brake: Reading<boolean>;
}

export const UNKNOWN_CAR: CarState = {
  gear: null,
  speedKmh: null,
  speedFromGps: false,
  batteryPercent: null,
  electricRangeKm: null,
  fuelPercent: null,
  fuelRangeKm: null,
  tyresPsi: null,
  signal: null,
  headlights: null,
  belt: null,
  parking: null,
  locked: null,
  windowsOpen: null,
  bootOpen: null,
  night: null,
  brake: null,
};

/** Music comes as a separate small message. */
export type Music =
  { access: false } | { access: true; track: { title: string; artist: string; playing: boolean } | null };

export type Message = { type: 'car'; now: number; state: CarState } | { type: 'music'; music: Music };
