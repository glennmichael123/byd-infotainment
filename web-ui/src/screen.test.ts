import { describe, expect, it } from 'vitest';
import { UNKNOWN_CAR, type CarState, type Corner, type Gear, type Near } from './car/state.ts';
import { chooseScreen, showGearStrip, warningText, type View } from './screen.ts';

const read = <T>(value: T) => ({ value, at: 0 });
const car = (gear: Gear | null, speed: number | null, more: Partial<CarState> = {}): CarState => ({
  ...UNKNOWN_CAR,
  gear: gear && read(gear),
  speedKmh: speed === null ? null : read(speed),
  ...more,
});
const parking = (corners: Partial<Record<Corner, Near>>) => ({
  parking: read<Record<Corner, Near>>({
    frontLeft: 'clear',
    frontRight: 'clear',
    rearLeft: 'clear',
    rearRight: 'clear',
    ...corners,
  }),
});

describe('which view', () => {
  it('stays on the road while stopped with the signal on, unless something is near', () => {
    const view = (more: Partial<CarState>, gear: Gear = 'D') => chooseScreen(car(gear, 0, more), 'road').view;
    for (const side of ['left', 'right'] as const) {
      const signal = read(side);
      expect(view({ signal })).toBe('road');
      expect(view({ signal, ...parking({}) })).toBe('road');
      expect(view({ signal, ...parking({ frontLeft: 'close' }) })).toBe('above');
      expect(view({ signal }, 'R')).toBe('above');
      expect(view({ signal }, 'P')).toBe('parked');
    }
    expect(view({ signal: read('hazard') })).toBe('above');
    expect(view({ signal: read('off') })).toBe('above');
  });

  it.each<[string, Gear | null, number | null, View | null, View]>([
    ['P is parked', 'P', 0, null, 'parked'],
    ['P with speed unknown', 'P', null, 'road', 'parked'],
    ['stopped in D', 'D', 0, null, 'above'],
    ['just below 7', 'D', 6.9, 'road', 'above'],
    ['just below 7 in N', 'N', 6.9, 'road', 'above'],
    ['7 exactly from the road', 'D', 7, 'road', 'road'],
    ['7 exactly from above', 'D', 7, 'above', 'above'],
    ['11 exactly from above', 'D', 11, 'above', 'above'],
    ['just past 11', 'D', 11.1, 'above', 'road'],
    ['between, first start', 'D', 9, null, 'road'],
    ['between, from parked', 'D', 9, 'parked', 'road'],
    ['driving', 'D', 42, null, 'road'],
    ['reverse', 'R', 3, 'road', 'above'],
    ['reverse, speed unknown', 'R', null, 'road', 'above'],
    ['speed unknown', 'D', null, 'above', 'road'],
    ['gear unknown', null, 3, 'above', 'road'],
    ['all unknown', null, null, null, 'road'],
  ])('%s', (_, gear, speed, current, view) => {
    expect(chooseScreen(car(gear, speed), current).view).toBe(view);
  });

  it.each<[Gear, View]>([
    ['P', 'parked'],
    ['R', 'above'],
    ['N', 'road'],
    ['D', 'road'],
  ])('a GPS speed never chooses the view, gear %s', (gear, view) => {
    expect(chooseScreen(car(gear, 3, { speedFromGps: true }), 'above').view).toBe(view);
  });
});

describe('parking messages', () => {
  const show = (more: Partial<CarState>) => {
    const { warnings, notice } = chooseScreen(car('D', 3, more), null);
    return { warnings, notice };
  };

  it('a corner is close, or very close', () => {
    expect(show(parking({ frontLeft: 'close', rearRight: 'veryClose' }))).toEqual({
      warnings: { frontLeft: 'close', rearRight: 'veryClose' },
      notice: null,
    });
    expect(warningText('frontLeft', 'close')).toBe('Close, front left');
    expect(warningText('rearRight', 'veryClose')).toBe('Very close, rear right');
  });

  it('some corners unknown: shows the known ones and says so', () => {
    expect(show(parking({ frontLeft: 'close', rearLeft: 'unknown' }))).toEqual({
      warnings: { frontLeft: 'close' },
      notice: 'Some parking sensors unavailable',
    });
  });

  it('no data, or every corner unknown: never looks clear', () => {
    const none = { warnings: {}, notice: 'Parking sensor data unavailable' };
    expect(show({})).toEqual(none);
    expect(
      show(parking({ frontLeft: 'unknown', frontRight: 'unknown', rearLeft: 'unknown', rearRight: 'unknown' })),
    ).toEqual(none);
  });

  it('all clear: nothing', () => {
    expect(show(parking({}))).toEqual({ warnings: {}, notice: null });
  });

  it('nothing on the road or when parked', () => {
    for (const c of [car('D', 42, parking({ frontLeft: 'close' })), car('P', 0), car('D', 42)])
      expect(chooseScreen(c, null)).toMatchObject({ warnings: {}, notice: null });
  });
});

describe('gear strip', () => {
  const brake = { brake: read(true) };
  it.each<[string, CarState, boolean, boolean]>([
    ['stopped', car('D', 0), false, true],
    ['just below 15 km/h', car('D', 14.9), false, true],
    ['15 km/h, speeding up or slowing down', car('D', 15), false, false],
    ['still there at 17 km/h', car('D', 17), true, true],
    ['gone above 17 km/h', car('D', 17.1), true, false],
    ['reversing', car('R', 3), false, true],
    ['parked', car('P', 0), true, false],
    ['parked with the brake', car('P', 0, brake), false, true],
    ['parked with the brake, speed unknown', car('P', null, brake), false, true],
    ['speed unknown', car('D', null, brake), true, false],
    ['gear unknown', car(null, 0), false, true],
  ])('%s', (_, state, was, shown) => expect(showGearStrip(state, was)).toBe(shown));
});
