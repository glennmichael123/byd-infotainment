import { describe, expect, it } from 'vitest';
import { Motion, type Target } from './motion.ts';
import { cameraPosition, VIEWS } from './views.ts';

const DRIVING: Target = { speedKmh: 36, view: 'road', night: false, signal: 'off', warnings: {} };
const STOPPED: Target = { ...DRIVING, speedKmh: 0 };
const run = (m: Motion, seconds: number, target: Target, dt = 1 / 30, each?: () => void) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    m.step(dt, target);
    each?.();
  }
};
const started = (target: Target) => {
  const m = new Motion();
  m.step(0, target);
  return m;
};

describe('driving', () => {
  it('moves the road at the real speed, whatever the frame rate', () => {
    for (const dt of [1 / 60, 1 / 30, 1 / 5]) {
      const m = started(DRIVING);
      run(m, 3, DRIVING, dt);
      expect(m.roadOffset).toBeCloseTo(30, 1); // 36 km/h = 10 m/s
    }
  });

  it('wraps at a whole number of dashes', () => {
    const m = started(DRIVING);
    run(m, 60, DRIVING);
    expect(m.roadOffset).toBeCloseTo(600 - 520, 0);
  });

  it('stands completely still when stopped, or when the speed is unknown', () => {
    for (const speedKmh of [0, null]) {
      const m = started(DRIVING);
      run(m, 3, { ...DRIVING, speedKmh });
      const before = m.roadOffset;
      expect(m.step(1 / 30, { ...DRIVING, speedKmh })).toBe(false);
      expect(m.roadOffset).toBe(before);
    }
  });

  it('shows how hard it speeds up or slows down, and nothing at a steady speed', () => {
    // A car's speed reading, in whole km/h, ten times a second.
    const drive = (m: Motion, from: number, kmhEachSecond: number, seconds: number) => {
      const seen: number[] = [];
      for (let t = 0; t < seconds; t += 1 / 30) {
        const speedKmh = Math.max(0, Math.round(from + kmhEachSecond * (Math.floor(t * 10) / 10)));
        m.step(1 / 30, { ...DRIVING, speedKmh });
        if (t > 1.5) seen.push(m.effort);
      }
      return { low: Math.min(...seen), high: Math.max(...seen) };
    };
    const gentle = drive(started(DRIVING), 36, 5, 5);
    const hard = drive(started(DRIVING), 36, 10, 5);
    expect(gentle.low).toBeGreaterThan(0.15);
    expect(hard.low).toBeGreaterThan(gentle.high);
    expect(drive(started({ ...DRIVING, speedKmh: 90 }), 90, -20, 3).high).toBeLessThan(-0.9);

    const steady = started(DRIVING);
    for (let i = 0; i < 300; i++) {
      steady.step(1 / 30, { ...DRIVING, speedKmh: i % 60 < 30 ? 36 : 37 });
      expect(Math.abs(steady.effort)).toBeLessThan(0.06);
    }
    // Back from unknown is not speeding up.
    steady.step(1 / 30, { ...DRIVING, speedKmh: null });
    steady.step(1 / 30, { ...DRIVING, speedKmh: 90 });
    expect(steady.effort).toBe(0);
  });

  it('eases between readings without lagging', () => {
    const m = started(DRIVING);
    const to: Target = { ...DRIVING, speedKmh: 40 };
    m.step(1 / 30, to);
    expect(m.speedKmh).toBeGreaterThan(36);
    expect(m.speedKmh).toBeLessThan(38);
    run(m, 0.3, to);
    expect(m.speedKmh).toBeGreaterThan(39.5);
  });
});

describe('camera', () => {
  it('starts in place and swings in about 1.5 seconds', () => {
    const m = started({ ...STOPPED, view: 'parked' });
    expect(m.arrived).toBe(true);
    expect(m.pose).toBe(VIEWS.parked);
    run(m, 1.4, STOPPED);
    expect(m.arrived).toBe(false);
    run(m, 0.2, STOPPED);
    expect(m.pose).toBe(VIEWS.road);
  });

  it('never cuts through the car and never jumps, even when turned back halfway', () => {
    const m = started({ ...STOPPED, view: 'parked' });
    let last = cameraPosition(m.pose);
    const check = () => {
      const p = cameraPosition(m.pose);
      expect(Math.hypot(...p)).toBeGreaterThan(8);
      // Compared to how far away it is, because that is what the eye sees.
      const step = Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
      expect(step / Math.hypot(...last)).toBeLessThan(0.17);
      last = p;
    };
    run(m, 0.7, STOPPED, 1 / 30, check);
    run(m, 0.5, { ...STOPPED, view: 'above' }, 1 / 30, check);
    run(m, 0.3, { ...STOPPED, view: 'parked' }, 1 / 30, check);
    run(m, 2, STOPPED, 1 / 30, check);
  });
});

it('goes straight to the first screen when told to', () => {
  const m = started(DRIVING);
  m.snap();
  expect(m.step(1 / 30, { ...STOPPED, view: 'parked', night: true })).toBe(false);
  expect(m).toMatchObject({ arrived: true, pose: VIEWS.parked, night: 1, road: 0, speedKmh: 0 });
});

describe('warnings', () => {
  const warn = (level: 'close' | 'veryClose'): Target => ({
    ...STOPPED,
    view: 'above',
    warnings: { frontLeft: level },
  });

  it('is mostly visible within 0.2 seconds, even while the camera swings, and fades slower', () => {
    const m = started(STOPPED);
    run(m, 0.2, warn('close'));
    expect(m.arrived).toBe(false);
    expect(m.glow.frontLeft.strength).toBeGreaterThan(0.85);
    run(m, 0.5, warn('close'));
    run(m, 0.2, { ...STOPPED, view: 'above' });
    expect(m.glow.frontLeft.strength).toBeGreaterThan(0.3);
    run(m, 1.5, { ...STOPPED, view: 'above' });
    expect(m.glow.frontLeft.strength).toBe(0);
  });

  it('starts red when very close, and blends from amber in about 0.2 seconds', () => {
    const red = started(STOPPED);
    red.step(1 / 30, warn('veryClose'));
    expect(red.glow.frontLeft.red).toBe(1);
    const m = started(warn('close'));
    expect(m.glow.frontLeft.red).toBe(0);
    m.step(1 / 30, warn('veryClose'));
    expect(m.glow.frontLeft.red).toBeLessThan(0.5);
    run(m, 0.2, warn('veryClose'));
    expect(m.glow.frontLeft.red).toBeGreaterThan(0.9);
  });
});

describe('signals', () => {
  it('blink for 0.4 of every 0.72 seconds, start lit, and stop at once', () => {
    const m = started(STOPPED);
    const on: boolean[] = [];
    run(m, 1.44, { ...STOPPED, signal: 'left' }, 0.01, () => on.push(m.blinkOn));
    expect(on[0]).toBe(true);
    expect(on.filter(Boolean).length / on.length).toBeCloseTo(0.4 / 0.72, 1);
    expect(on[50]).toBe(false);
    m.step(0.01, STOPPED);
    expect(m.blinkOn).toBe(false);
  });
});

describe('night', () => {
  it('takes about a second, and text switches once near the middle grey', () => {
    const m = started(STOPPED);
    const dark: boolean[] = [];
    run(m, 1.1, { ...STOPPED, night: true }, 1 / 30, () => dark.push(m.nightText));
    expect(m.night).toBe(1);
    expect(dark.indexOf(true) / 30).toBeCloseTo(0.76, 1);
    expect(dark.lastIndexOf(false)).toBe(dark.indexOf(true) - 1);
  });
});

describe('less motion', () => {
  it('jumps to every state, keeps the road still and never asks to keep drawing', () => {
    const m = started(DRIVING);
    const target: Target = {
      speedKmh: 3,
      view: 'above',
      night: true,
      signal: 'left',
      warnings: { frontRight: 'veryClose' },
    };
    expect(m.step(1 / 30, target, true)).toBe(false);
    expect(m).toMatchObject({ speedKmh: 3, roadOffset: 0, road: 0, night: 1, arrived: true, blinkOn: true, pulse: 1 });
    expect(m.glow.frontRight).toEqual({ strength: 1, red: 1 });
  });
});

it('stops asking for drawing once everything has settled', () => {
  const m = started(DRIVING);
  const parked: Target = { ...STOPPED, view: 'parked', night: true };
  run(m, 5, parked);
  expect(m.step(1 / 30, parked)).toBe(false);
});
