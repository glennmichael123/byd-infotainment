import { describe, expect, it } from 'vitest';
import { Motion, type Target } from './motion.ts';
import { cameraPosition, VIEWS } from './views.ts';

const DRIVING: Target = { speedKmh: 36, steeringDeg: 0, view: 'road', night: false, signal: 'off', warnings: {} };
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

  const steer = (m: Motion, target: Partial<Target>, wheel: (t: number) => number, seconds = 5) => {
    let t = 0;
    const seen = { heading: 0, aside: 0, lines: 1 };
    for (; t < seconds; t += 1 / 30) {
      m.step(1 / 30, { ...DRIVING, ...target, steeringDeg: wheel(t) });
      if (Math.abs(m.heading) > Math.abs(seen.heading)) seen.heading = m.heading;
      if (Math.abs(m.aside) > Math.abs(seen.aside)) seen.aside = m.aside;
      seen.lines = Math.min(seen.lines, m.lines);
    }
    return seen;
  };
  /** One way, back the other way, and straight again. */
  const swerve = (deg: number, half: number) => (t: number) =>
    t < 2 * half ? deg * Math.sin((t / half) * Math.PI) : 0;

  it('overtakes in the left lane, and stays there until it steers back', () => {
    const m = started(DRIVING);
    steer(m, { speedKmh: 80 }, swerve(-17, 1.3), 10);
    expect(m.aside).toBeCloseTo(3.7, 1);
    steer(m, { speedKmh: 80 }, swerve(17, 1.3), 10);
    expect(m.aside).toBeCloseTo(0, 1);
  });

  it('crosses within 2 seconds on a firm turn of the wheel, even if it is held', () => {
    const m = started(DRIVING);
    steer(m, { speedKmh: 42 }, () => -80, 1.8);
    expect(m.aside).toBeGreaterThan(3.3);
  });

  it('goes back right without a pause, with the wheel a little off, or with the signal left on', () => {
    const across = (t: number) => (t < 1.2 ? -80 : t < 2.6 ? 80 : 0);
    const off = (t: number) => (t < 1.2 ? -80 : t < 4 ? -3 : t < 4.8 ? 80 : 0);
    for (const wheel of [across, off])
      for (const signal of ['off', 'left'] as const) {
        const m = started(DRIVING);
        expect(steer(m, { speedKmh: 42, signal }, wheel, 9).aside).toBeGreaterThan(3);
        expect(m.aside).toBeCloseTo(0, 1);
      }
  });

  it('crosses on a smaller swerve with the signal on, and never past the solid lines', () => {
    const small = swerve(-7, 1.1);
    expect(steer(started(DRIVING), { speedKmh: 80 }, small).aside).toBeLessThan(1);
    expect(steer(started(DRIVING), { speedKmh: 80, signal: 'left' }, small).aside).toBeGreaterThan(3);
    expect(steer(started(DRIVING), { speedKmh: 80, signal: 'right' }, () => 80).aside).toBeGreaterThan(-1);
  });

  it('stays in its lane in a bend, and for small corrections', () => {
    const bend = (t: number) => (t < 8 ? -6 * Math.min(1, t) : 0);
    expect(steer(started(DRIVING), { speedKmh: 100 }, bend, 12).aside).toBeLessThan(1);
    expect(steer(started(DRIVING), { speedKmh: 100 }, (t) => 2.5 * Math.sin(t * 2), 12).aside).toBeLessThan(1);
  });

  it('leaves the lines for a side turn, and ends straight on new ones', () => {
    const m = started({ ...DRIVING, speedKmh: 20 });
    const seen = steer(m, { speedKmh: 20, signal: 'right' }, (t) => (t < 3.6 ? 200 * Math.min(1, t, 3.6 - t) : 0), 14);
    expect(seen.lines).toBe(0);
    expect(seen.heading).toBeLessThan(-1);
    expect(m).toMatchObject({ heading: 0, roadTurn: 0, lines: 1 });
    // Too fast for a side turn.
    expect(steer(started(DRIVING), { speedKmh: 42 }, (t) => (t < 3.6 ? 200 : 0), 8).lines).toBe(1);
  });

  it('stands straight when stopped, or when the angle or speed is unknown', () => {
    for (const target of [{ speedKmh: 0 }, { speedKmh: null }, { steeringDeg: null }]) {
      const m = started({ ...DRIVING, ...target });
      run(m, 3, { ...DRIVING, steeringDeg: 90, ...target });
      expect(m).toMatchObject({ heading: 0, aside: 0 });
    }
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
      steeringDeg: 0,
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
