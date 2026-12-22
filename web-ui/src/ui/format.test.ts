import { expect, it } from 'vitest';
import { energyPercent, wholeSpeed } from './format.ts';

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
