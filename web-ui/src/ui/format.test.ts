import { expect, it } from 'vitest';
import { clockText, energyPercent, wholeSpeed } from './format.ts';

const read = (value: number | null) => (value === null ? null : { value, at: 0 });

it.each([
  ['the sample', 72, 80, 76],
  ['full', 100, 100, 100],
  ['empty', 0, 0, 0],
  ['an empty battery and a full tank', 0, 100, 50],
  ['battery unknown', null, 80, null],
  ['fuel unknown', 72, null, null],
  ['both unknown', null, null, null],
])('averages battery and fuel: %s', (_, battery, fuel, percent) => {
  expect(energyPercent({ batteryPercent: read(battery), fuelPercent: read(fuel) })).toBe(percent);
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
