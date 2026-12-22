import { expect, it } from 'vitest';
import { LEVELS, Quality } from './quality.ts';

const feed = (q: Quality, frames: number, ms: (i: number) => number) => {
  let changes = 0;
  for (let i = 0; i < frames; i++) if (q.add(ms(i))) changes++;
  return changes;
};

it('stays at full quality at 30 frames a second, even with a few slow frames', () => {
  const q = new Quality();
  expect(feed(q, 3000, (i) => (i % 10 === 0 ? 200 : 33))).toBe(0);
  expect(q.level).toBe(0);
});

it('ignores slow frames right after starting', () => {
  const q = new Quality();
  feed(q, 20, () => 400);
  expect(feed(q, 600, () => 33)).toBe(0);
});

it('goes down one level at a time, stops at the lowest and never goes back up', () => {
  const q = new Quality();
  expect(feed(q, 80, () => 60)).toBe(1);
  expect(feed(q, 2000, () => 60)).toBe(LEVELS.length - 2);
  expect(q.level).toBe(LEVELS.length - 1);
  feed(q, 2000, () => 33);
  expect(q.level).toBe(LEVELS.length - 1);
});
