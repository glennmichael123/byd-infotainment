import { CORNERS, type Corner, type Signal } from './car/state.ts';
import type { View, Warnings } from './screen.ts';
import { mixPose, VIEWS, type Pose } from './views.ts';

/** What the screen should end up showing. */
export interface Target {
  /** null = unknown, so the road stands still. */
  speedKmh: number | null;
  /** null = unknown, so there is no path. */
  steeringDeg: number | null;
  view: View;
  night: boolean;
  signal: Signal;
  warnings: Warnings;
}

/** Lane dashes repeat every 5.2 m. Wrapping at 100 of them keeps the numbers small. */
export const DASH_REPEAT_M = 5.2;
const WRAP_M = DASH_REPEAT_M * 100;

/** The most the car turns on the screen, in radians. About 9 degrees, so it stays in its lane. */
const MOST_TURN = 0.16;
/** Small corrections, in degrees of the steering wheel, leave the car straight. */
const STEADY_DEG = 2;
/** From here on, turning the steering wheel further adds less and less. */
const FULL_DEG = 30;
/** How quickly the car follows the steering wheel. */
const EASE = 3.4;
/** How far the car turns for a steering wheel angle. Left is above 0, like x in the 3D. */
export const turnOf = (steeringDeg: number) => {
  const beyond = Math.max(0, Math.abs(steeringDeg) - STEADY_DEG);
  return -Math.sign(steeringDeg) * MOST_TURN * Math.tanh(beyond / FULL_DEG);
};

const SWING_S = 1.5;
const NIGHT_S = 1;
const BLINK_S = 0.72;
const BLINK_ON_S = 0.4;
/** Text and panels switch when the fading background is a middle grey, about #787a7c. */
const THEME_SWITCH = 0.78;

const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
/** How far to move towards a goal in `dt` seconds. The same for any frame rate. */
const follow = (dt: number, perSecond: number) => 1 - Math.exp(-dt * perSecond);
const settle = (from: number, to: number, k: number, near: number) =>
  Math.abs(to - from) <= near ? to : from + (to - from) * k;

/**
 * Everything on the screen that moves, as plain numbers. It knows nothing about the page
 * or the 3D. Call step() with the time passed; it says whether anything is still moving,
 * so drawing can stop when nothing is.
 */
export class Motion {
  speedKmh = 0;
  /** Metres driven, wrapped. */
  roadOffset = 0;
  /** 0 = the plain ground, 1 = the road. */
  road = 1;
  /** How far the steering turns the car. See turnOf. */
  private turn = 0;
  /** 0 = no path, because the steering is unknown. */
  path = 0;
  /** 0 = day, 1 = night. */
  night = 0;
  pose: Pose = VIEWS.road;
  /** false while the camera is still swinging. */
  arrived = true;
  /** strength: 0 to 1. red: 0 = amber, 1 = red. */
  readonly glow: Record<Corner, { strength: number; red: number }> = {
    frontLeft: { strength: 0, red: 0 },
    frontRight: { strength: 0, red: 0 },
    rearLeft: { strength: 0, red: 0 },
    rearRight: { strength: 0, red: 0 },
  };
  pulse = 1;
  blinkOn = false;

  private started = false;
  /** How fast that is changing. */
  private turning = 0;
  private from: Pose = VIEWS.road;
  private view: View = 'road';
  private swing = 1;
  private blinkTime = 0;
  private pulseTime = 0;

  /** Whether text and panels use the night colours yet. */
  get nightText() {
    return this.night >= THEME_SWITCH;
  }

  /** The next step goes straight to its target, as at the start. */
  snap() {
    this.started = false;
  }

  /** How far the car is turned now, in radians. It stands straight in the views without a road. */
  get heading() {
    return this.turn * this.road;
  }

  /** Starts and stops gently, and never swings past its goal. */
  private steer(goal: number, dt: number) {
    const away = this.turn - goal;
    const push = this.turning + EASE * away;
    if (dt === Infinity || (Math.abs(away) < 0.0002 && Math.abs(this.turning) < 0.0002)) {
      this.turn = goal;
      this.turning = 0;
      return;
    }
    const left = Math.exp(-EASE * dt);
    this.turn = goal + (away + push * dt) * left;
    this.turning = (this.turning - EASE * push * dt) * left;
  }

  /** `calm` = the system asks for less motion: changes happen at once and the road is still. */
  step(dt: number, target: Target, calm = false): boolean {
    const snap = calm || !this.started;
    this.started = true;

    // Readings arrive in steps. Close in on them fast enough that the number never lags.
    const speed = target.speedKmh ?? 0;
    this.speedKmh =
      snap || target.speedKmh === null || (speed === 0 && this.speedKmh < 1)
        ? speed
        : settle(this.speedKmh, speed, follow(dt, 8), 0.02);
    if (!calm) this.roadOffset = (this.roadOffset + (this.speedKmh / 3.6) * dt) % WRAP_M;

    if (target.view !== this.view) {
      this.view = target.view;
      this.from = this.pose;
      this.swing = 0;
    }
    this.swing = snap ? 1 : Math.min(1, this.swing + dt / SWING_S);
    this.arrived = this.swing === 1;
    this.pose = this.arrived ? VIEWS[this.view] : mixPose(this.from, VIEWS[this.view], ease(this.swing));

    const road = target.view === 'road' ? 1 : 0;
    this.road = snap ? road : settle(this.road, road, follow(dt, road ? 2.4 : 5), 0.004);

    const known = target.steeringDeg !== null;
    const turn = known ? turnOf(target.steeringDeg!) : 0;
    this.steer(turn, snap ? Infinity : dt);
    this.path = snap ? Number(known) : settle(this.path, Number(known), follow(dt, 6), 0.01);

    const night = target.night ? 1 : 0;
    this.night = snap
      ? night
      : night > this.night
        ? Math.min(night, this.night + dt / NIGHT_S)
        : Math.max(night, this.night - dt / NIGHT_S);

    let fading = false;
    let warning = false;
    for (const corner of CORNERS) {
      const level = target.warnings[corner];
      const glow = this.glow[corner];
      const goal = level ? 1 : 0;
      const red = level === 'veryClose' ? 1 : 0;
      if (level) {
        warning = true;
        // A new warning starts in its own colour. A change of colour takes about 0.2 s.
        glow.red = snap || glow.strength === 0 ? red : settle(glow.red, red, follow(dt, 14), 0.01);
      }
      glow.strength = snap ? goal : settle(glow.strength, goal, follow(dt, level ? 12 : 5), 0.01);
      if (glow.strength !== goal) fading = true;
    }
    this.pulseTime = warning && !calm ? this.pulseTime + dt : 0;
    this.pulse = 0.965 + 0.035 * Math.cos(this.pulseTime * 3.8);

    const signalling = target.signal !== 'off';
    this.blinkTime = signalling ? this.blinkTime + dt : 0;
    this.blinkOn = signalling && (calm || (this.blinkTime - dt) % BLINK_S < BLINK_ON_S);

    if (calm) return false;
    return (
      this.speedKmh > 0 ||
      !this.arrived ||
      this.road !== road ||
      this.turn !== turn ||
      this.path !== Number(known) ||
      this.night !== night ||
      fading ||
      warning ||
      signalling
    );
  }
}
