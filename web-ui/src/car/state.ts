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
export type Corner = 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight';
export type Tyre = 'fl' | 'fr' | 'rl' | 'rr';

export const CORNERS: readonly Corner[] = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'];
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
  parking: Reading<Record<Corner, Near>>;
  night: Reading<boolean>;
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
  parking: null,
  night: null,
};

/** Music, CPU and memory, and the clock setting come as separate small messages. */
export type Music =
  | { access: false }
  | { access: true; track: { title: string; artist: string; playing: boolean } | null };
export interface Usage {
  cpuPercent: number | null;
  memoryMb: number | null;
}

export type Message =
  | { type: 'car'; now: number; state: CarState }
  | { type: 'music'; music: Music }
  | { type: 'usage'; usage: Usage }
  | { type: 'clock'; hour12: boolean };
