import type { CarState } from '../car/state.ts';

/** Shown for anything the car hasn't told us. */
export const DASH = '–';

/** The one place that turns a speed into the whole number on the screen. Issue 71 checks it. */
export const wholeSpeed = (kmh: number) => String(Math.round(kmh));

/**
 * One gauge for both: the plain average of battery and fuel percent, and both ranges
 * added. If either is unknown the answer is unknown, never an average with a gap.
 */
export function energy(car: Pick<CarState, 'batteryPercent' | 'fuelPercent' | 'electricRangeKm' | 'fuelRangeKm'>) {
  const { batteryPercent: b, fuelPercent: f, electricRangeKm: e, fuelRangeKm: r } = car;
  return {
    percent: b && f ? Math.round((b.value + f.value) / 2) : null,
    rangeKm: e && r ? Math.round(e.value + r.value) : null,
  };
}

export function clockText(time: Date, hour12: boolean) {
  const minutes = String(time.getMinutes()).padStart(2, '0');
  const hours = time.getHours();
  if (!hour12) return `${String(hours).padStart(2, '0')}:${minutes}`;
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
}
