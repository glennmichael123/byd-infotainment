import type { Signal } from './car/state.ts';

/**
 * From one lane line to the next, in metres. The road has two lanes: the right one, where the
 * car normally drives, and the left one for overtaking.
 */
export const LANE_M = 3.7;

/** The car from front wheel to back wheel, in metres. */
const WHEELBASE_M = 2.765;
/** Turns of the steering wheel for one of the front wheels. A usual value, not measured on this car. */
const STEERING_RATIO = 15;
/** A steering wheel this close to the middle, in degrees, counts as straight. */
const STEADY_DEG = 1;
/** No normal drive pushes sideways harder than this, in m/s². So a turn at speed is always a wide one. */
const MOST_PUSH = 5;

/** Turning this tightly, in metres, is a side turn or a U-turn, and not a lane change or a bend. */
const TIGHT_M = 30;
/**
 * At this speed or lower. Drivers rarely push sideways harder than 2.5 m/s² in a turn, which is
 * about 16 km/h around a tight corner (8 m) and 25 km/h around a wide one (20 m).
 */
const TURN_KMH = 30;
/** And it has to turn this far first, in radians. */
const TURN_FROM = 0.35;
/** The turn is over once the wheels have pointed nearly straight for this long. */
const TURN_OVER_S = 0.35;
const TURN_OVER_M = 80;

/** Heading this far aside, in metres, is a lane change: sooner with the signal on. */
const CROSS_M = { signalled: 0.5, plain: 0.8 };
/** Looks this far ahead, so the car doesn't stop at the line first. */
const AHEAD_S = 0.6;
/** Signalling below this speed means a turn is coming, not a lane change. */
const CHANGE_KMH = 25;
/** Pushing sideways harder than this, in m/s², is never just a bend, so there is no need to wait and see. */
const FIRM_PUSH = 2.6;
/**
 * Straightening up after a lane change takes some steering the other way. So right after one,
 * going back takes heading this far aside, in metres.
 */
const BACK_M = 1.4;
const SETTLED_S = 0.8;
/** Where there is no lane, the car only leans this far, in radians and in metres. */
const EDGE = { angle: 0.08, aside: 0.3 };
/** Holding the wheel to one side for longer than this is a bend in the road. */
const BEND_S = { signalled: 3.5, plain: 2.2 };
/** Until the lane change is sure, the car stays inside its own lines. */
const MOST_ASIDE_M = 0.6;
/** The most the car leans into a lane change, in radians. About 9 degrees. */
const MOST_LEAN = 0.16;

const limit = (x: number, most: number) => Math.max(-most, Math.min(most, x));

/** A number that starts and stops gently, and never swings past its goal. */
class Eased {
  value: number;
  speed = 0;
  constructor(value = 0) {
    this.value = value;
  }

  /** true once it has arrived. */
  to(goal: number, dt: number, rate: number) {
    const away = this.value - goal;
    if (Math.abs(away) < 0.0004 && Math.abs(this.speed) < 0.0004) {
      this.value = goal;
      this.speed = 0;
      return true;
    }
    const push = this.speed + rate * away;
    const left = Math.exp(-rate * dt);
    this.value = goal + (away + push * dt) * left;
    this.speed = (this.speed - rate * push * dt) * left;
    return false;
  }
}

/**
 * Guesses from speed, steering and signal whether the car changes lanes, follows a bend or
 * turns off, and moves the car and the lines to match. For show only: it knows nothing of the
 * real road. Left is above 0, like x in the 3D. Angles are in radians.
 */
export class LaneMotion {
  /** The lane lines: 0 = gone, as in the middle of a turn. */
  lines = 1;
  /** The car has left the lanes and is turning off or around. */
  turning = false;
  /** How far the car has turned since it last went straight. */
  turned = 0;

  // Where the car, the road and the camera point.
  private readonly car = new Eased();
  private road = 0;
  private readonly camera = new Eased();
  /** Where the car is, from the middle of the right lane, in metres. */
  private readonly place = new Eased();
  /** 0 = in the right lane, 1 = in the left lane. It stays there until the car steers back. */
  private lane = 0;

  /** The guess: how the car points in its lane, and how far aside that has brought it. */
  private angle = 0;
  private aside = 0;
  /** The most the wheel was turned to this side. */
  private peak = 0;
  /** For how long the wheel has been held to this side, or straight. */
  private side = 0;
  private held = 0;
  private straight = 0;
  /** How much the wheel was turned over the last second or so. */
  private usual = 0;
  /** The wheel has not rested since the last lane change. */
  private fresh = false;

  /** How far the car is turned on the screen. */
  get heading() {
    return this.car.value - this.camera.value;
  }
  /** How far the car is from the middle of the screen, in metres. */
  get offCentre() {
    return this.place.value;
  }
  /** How far the road is turned on the screen. */
  get roadTurn() {
    return this.road - this.camera.value;
  }

  /** `steeringDeg`: right is above 0, null = unknown. Says whether anything is still moving. */
  step(dt: number, speedKmh: number, steeringDeg: number | null, signal: Signal): boolean {
    const parts = Math.max(1, Math.ceil(dt * 30 - 0.01));
    let moving = false;
    for (let i = 0; i < parts; i++) moving = this.part(dt / parts, speedKmh, steeringDeg ?? 0, signal);
    return moving;
  }

  private part(dt: number, speedKmh: number, steeringDeg: number, signal: Signal): boolean {
    const v = speedKmh / 3.6;
    const wheels = (Math.max(0, Math.abs(steeringDeg) - STEADY_DEG) / STEERING_RATIO) * (Math.PI / 180);
    // 1 / the radius of the turn, and how fast the car turns.
    const curve = (-Math.sign(steeringDeg) * Math.tan(wheels)) / WHEELBASE_M;
    const rate = limit(v * curve, MOST_PUSH / Math.max(1, v));

    const side = Math.abs(curve) < 0.0006 ? 0 : Math.sign(curve);
    if (side !== this.side) this.peak = 0;
    // Turning a lot further than it was held is a new swerve, and not the same bend.
    const further = Math.abs(curve) > this.usual * 2.5 + 0.002;
    this.held = side !== 0 && side === this.side && !(further && this.held > 1) ? this.held + dt : 0;
    this.usual += (Math.abs(curve) - this.usual) * (1 - Math.exp(-dt));
    this.side = side;
    const nearlyStraight = Math.abs(curve) < (this.turning ? 1 / TURN_OVER_M : 0.0006);
    this.straight = nearlyStraight ? this.straight + dt : 0;

    this.turned += rate * dt;
    if (this.turning) this.turnOff();
    else this.stayOnTheRoad(dt, v, curve, rate, signal);

    const lines = this.turning ? 0 : 1;
    this.lines += (lines - this.lines) * (1 - Math.exp(-dt * (this.turning ? 6 : 4)));
    if (Math.abs(lines - this.lines) < 0.01) this.lines = lines;

    const goal = this.lane * LANE_M + limit(this.aside, MOST_ASIDE_M);
    const placed = this.place.to(goal, dt, 3.5);
    const lean = MOST_LEAN * Math.tanh(this.place.speed / 2);
    const pointed = this.car.to(this.road + (this.turning ? this.turned : lean), dt, this.turning ? 5 : 7);
    // After a turn the new lines show first. Then the camera swings in behind the car.
    const behind = this.camera.to(this.lines > 0.5 ? this.road : this.camera.value, dt, 1.8);
    if (behind && pointed && this.camera.value === this.road && this.road !== 0) {
      this.car.value -= this.road;
      this.camera.value = 0;
      this.road = 0;
    }

    const settled = placed && pointed && behind && this.lines === lines;
    return !settled || this.aside !== 0 || this.angle !== 0 || (this.turning && nearlyStraight);
  }

  private turnOff() {
    // The road may only jump to its new direction while its lines can't be seen.
    if (this.straight < TURN_OVER_S || this.lines > 0) return;
    this.road += this.turned;
    this.turning = false;
    this.turned = 0;
    this.fresh = false;
  }

  private stayOnTheRoad(dt: number, v: number, curve: number, rate: number, signal: Signal) {
    if (this.straight > 0.3 || (rate !== 0 && Math.sign(rate) !== Math.sign(this.turned))) this.turned = 0;
    const tight = v > 0 && v * 3.6 <= TURN_KMH && Math.abs(rate) > v / TIGHT_M;
    if (tight && Math.abs(this.turned) > TURN_FROM) {
      this.turning = true;
      this.lane = 0;
      this.angle = 0;
      this.aside = 0;
      this.peak = 0;
      return;
    }

    const coming = this.aside + v * Math.sin(this.angle) * AHEAD_S;
    const towards = Math.sign(coming);
    const signalled = v * 3.6 >= CHANGE_KMH && signal === (towards > 0 ? 'left' : 'right');
    const kind = signalled ? 'signalled' : 'plain';
    const bend = this.held > BEND_S[kind];
    const fade = (value: number, seconds: number, near: number) =>
      Math.abs(value) < near && (rate === 0 || bend) ? 0 : value * Math.exp(-dt / seconds);
    this.angle = bend ? fade(this.angle, 0.5, 0.001) : fade(this.angle + rate * dt, rate === 0 ? 0.6 : 2.5, 0.001);
    this.aside = fade(this.aside + v * Math.sin(this.angle) * dt, bend || this.straight > 0.5 ? 0.8 : 2.5, 0.01);

    if (this.fresh && this.straight > SETTLED_S) {
      this.fresh = false;
      this.angle = this.aside = 0;
      return;
    }
    const firm = v * Math.abs(rate) > FIRM_PUSH;
    this.peak = Math.max(this.peak, Math.abs(curve));
    // Otherwise, without a signal, wait until the wheel comes back. In a bend it wouldn't.
    const cameBack = Math.sign(curve) !== towards || Math.abs(curve) < this.peak * 0.4;
    const enough = this.fresh ? BACK_M : CROSS_M[kind];

    // There is no lane past the solid lines.
    const lane = this.lane + towards;
    if (lane !== 0 && lane !== 1) this.rest();
    else if (!bend && !tight && Math.abs(coming) > enough && (signalled || firm || cameBack)) {
      this.lane = lane;
      this.fresh = true;
      this.rest();
    }
  }

  /** The driver straightens up from here, so what is left of the swerve doesn't count. */
  private rest() {
    this.angle = limit(this.angle, EDGE.angle);
    this.aside = limit(this.aside, EDGE.aside);
  }
}
