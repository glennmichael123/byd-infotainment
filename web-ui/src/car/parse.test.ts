import { describe, expect, it } from 'vitest';
import { parseMessage } from './parse.ts';
import { UNKNOWN_CAR } from './state.ts';

const car = (state: unknown, now: unknown = 1000) => {
  const message = parseMessage(JSON.stringify({ type: 'car', now, state }));
  return message?.type === 'car' ? message.state : null;
};
const at = (value: unknown, time: unknown = 990) => ({ value, at: time });

describe('car messages', () => {
  it('keeps good values with their times', () => {
    const state = {
      gear: at('D'),
      speedKmh: at(42.4),
      steeringDeg: at(-35.5),
      speedFromGps: false,
      batteryPercent: at(72),
      electricRangeKm: at(68),
      fuelPercent: at(80),
      fuelRangeKm: at(610),
      tyresPsi: at({ fl: 36, fr: 36, rl: 35, rr: 35 }),
      signal: at('left'),
      parking: at({ frontLeft: 'close', frontRight: 'veryClose', rearLeft: 'clear', rearRight: 'unknown' }),
      night: at(true),
      locked: at({ frontLeft: false, frontRight: true, rearLeft: null, rearRight: true }),
      bootOpen: at(true),
      windowsOpen: at({ frontLeft: true, frontRight: false, rearLeft: null, rearRight: false }),
      brake: at(false),
    };
    expect(car(state)).toEqual(state);
  });

  it('makes everything unknown when nothing is sent', () => {
    expect(car({})).toEqual({ ...UNKNOWN_CAR, speedFromGps: true });
  });

  it.each([
    ['gear', at('X')],
    ['gear', 'D'],
    ['speedKmh', at('42')],
    ['speedKmh', at(-1)],
    ['speedKmh', at(9999)],
    ['speedKmh', at(null)],
    ['speedKmh', at(42, 'now')],
    ['speedKmh', at(42, 1001)],
    ['speedKmh', { value: 42 }],
    ['batteryPercent', at(101)],
    ['fuelPercent', at(-3)],
    ['signal', at(true)],
    ['night', at('yes')],
    ['brake', at(1)],
    ['tyresPsi', at([36, 36, 35, 35])],
    ['parking', at('clear')],
  ])('makes a bad %s unknown and keeps the rest: %j', (key, value) => {
    const other = key === 'fuelRangeKm' ? 'gear' : 'fuelRangeKm';
    const state = car({ [key]: value, [other]: at(610) });
    expect(state?.[key as 'gear']).toBeNull();
    expect(state?.[other]).toEqual(at(610));
  });

  it('lets one tyre or one corner be unknown', () => {
    const state = car({
      tyresPsi: at({ fl: 36, fr: 'flat', rl: null }),
      parking: at({ frontLeft: 'clear', frontRight: 'maybe' }),
    });
    expect(state?.tyresPsi?.value).toEqual({ fl: 36, fr: null, rl: null, rr: null });
    expect(state?.parking?.value).toEqual({
      frontLeft: 'clear',
      frontRight: 'unknown',
      rearLeft: 'unknown',
      rearRight: 'unknown',
    });
  });
});

describe('other messages', () => {
  it.each([
    '',
    '{',
    'null',
    '[]',
    '5',
    '{"type":"other"}',
    '{"type":"car","now":"x","state":{}}',
    '{"type":"car","now":1}',
  ])('ignores %s', (json) => expect(parseMessage(json)).toBeNull());

  it('reads music in every state', () => {
    const music = (m: unknown) => parseMessage(JSON.stringify({ type: 'music', music: m }));
    expect(music({ access: false })).toEqual({ type: 'music', music: { access: false } });
    expect(music({ access: true, track: null })).toEqual({ type: 'music', music: { access: true, track: null } });
    expect(music({ access: true, track: { title: 'A', playing: true } })).toEqual({
      type: 'music',
      music: { access: true, track: { title: 'A', artist: '', playing: true } },
    });
    expect(music({ access: true, track: { title: 5, playing: true } })).toBeNull();
    expect(music({})).toBeNull();
  });

  it('reads the clock setting', () => {
    expect(parseMessage('{"type":"clock","hour12":false}')).toEqual({ type: 'clock', hour12: false });
    expect(parseMessage('{"type":"clock","hour12":"no"}')).toBeNull();
  });
});
