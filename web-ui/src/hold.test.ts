import { expect, it } from 'vitest';
import type { Near } from './car/state.ts';
import { WarningHold } from './hold.ts';

const parking = (frontLeft: Near) => ({
  value: { frontLeft, frontRight: 'clear' as const, rearLeft: 'clear' as const, rearRight: 'clear' as const },
  at: 0,
});

it('keeps a warning for a short moment after it clears', () => {
  const hold = new WarningHold();
  hold.update({ frontLeft: 'close' }, parking('close'), 0);
  expect(hold.update({}, parking('clear'), 300)).toEqual({ warnings: { frontLeft: 'close' }, holding: true });
  expect(hold.update({}, parking('clear'), 400)).toEqual({ warnings: {}, holding: false });
  expect(hold.update({}, parking('clear'), 401)).toEqual({ warnings: {}, holding: false });
});

it('never holds one when the corner or the whole reading turns unknown', () => {
  const hold = new WarningHold();
  hold.update({ frontLeft: 'close' }, parking('close'), 0);
  expect(hold.update({}, parking('unknown'), 50).warnings).toEqual({});
  hold.update({ frontLeft: 'close' }, parking('close'), 100);
  expect(hold.update({}, null, 150).warnings).toEqual({});
});
