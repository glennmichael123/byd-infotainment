import { describe, expect, it } from 'vitest';
import { clockText, energy, wholeSpeed } from './format.ts';

const read = (value: number | null) => (value === null ? null : { value, at: 0 });
const gauge = (b: number | null, f: number | null, e: number | null, r: number | null) =>
  energy({ batteryPercent: read(b), fuelPercent: read(f), electricRangeKm: read(e), fuelRangeKm: read(r) });

describe('energy', () => {
  it.each([
    ['the sample', 72, 80, 68, 610, 76, 678],
    ['full', 100, 100, 95, 760, 100, 855],
    ['empty', 0, 0, 0, 0, 0, 0],
    ['an empty battery and a full tank', 0, 100, 0, 760, 50, 760],
    ['battery unknown', null, 80, 68, 610, null, 678],
    ['fuel unknown', 72, null, 68, 610, null, 678],
    ['one range unknown', 72, 80, null, 610, 76, null],
    ['all unknown', null, null, null, null, null, null],
  ])('%s', (_, b, f, e, r, percent, rangeKm) => expect(gauge(b, f, e, r)).toEqual({ percent, rangeKm }));
});

it('rounds the speed to whole numbers', () => {
  expect([0, 2.4, 41.5, 110].map(wholeSpeed)).toEqual(['0', '2', '42', '110']);
});

it('writes the time in 12 and 24 hours', () => {
  const at = (h: number, m: number) => new Date(2026, 0, 1, h, m);
  expect([at(0, 5), at(12, 0), at(14, 10), at(23, 59)].map((t) => clockText(t, true))).toEqual([
    '12:05 AM',
    '12:00 PM',
    '2:10 PM',
    '11:59 PM',
  ]);
  expect([at(0, 5), at(14, 10)].map((t) => clockText(t, false))).toEqual(['00:05', '14:10']);
});
