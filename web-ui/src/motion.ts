import { CORNERS, type Corner, type Signal } from './car/state.ts';
import { LaneMotion } from './laneMotion.ts';
import type { View, Warnings } from './screen.ts';
import { mixPose, VIEWS, type Pose } from './views.ts';

/** What the screen should end up showing. */
export interface Target {
  /** null = unknown, so the road stands still. */
  speedKmh: number | null;
  /** null = unknown, so the car stands straight. */
  steeringDeg: number | null;
  view: View;
  night: boolean;
  signal: Signal;
  warnings: Warnings;
}

/** Lane dashes repeat every 5.2 m. Wrapping at 100 of them keeps the numbers small. */
export const DASH_REPEAT_M = 5.2;
const WRAP_M = DASH_REPEAT_M * 100;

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
  /** Lane changes and turns. Only on the road. */
  private lane = new LaneMotion();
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

  // The car stands straight in the middle in the views without a road.
  /** How far the car is turned now, in radians. Left is above 0. */
  get heading() {
    return this.lane.heading * this.road;
  }
  /** How far the car is from the middle, in metres. Left is above 0. */
  get aside() {
    return this.lane.offCentre * this.road;
  }
  /** How far the road is turned, in radians. */
  get roadTurn() {
    return this.lane.roadTurn;
  }
  /** 0 = no lane lines, 1 = all of them. */
  get lines() {
    return this.lane.lines * this.road;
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
    let steering = false;
    if (snap) this.lane = new LaneMotion();
    else {
      const onRoad = target.view === 'road' && target.speedKmh !== null;
      steering = this.lane.step(dt, this.speedKmh, onRoad ? target.steeringDeg : null, target.signal);
      // Halfway around, the old road moves the other way.
      const along = Math.cos(this.lane.turned) * (this.speedKmh / 3.6) * dt;
      this.roadOffset = (this.roadOffset + along + WRAP_M) % WRAP_M;
    }

    if (target.view !== this.view) {
      // Setting off again, in the right lane.
      if (this.view === 'parked') this.lane = new LaneMotion();
      this.view = target.view;
      this.from = this.pose;
      this.swing = 0;
    }
    this.swing = snap ? 1 : Math.min(1, this.swing + dt / SWING_S);
    this.arrived = this.swing === 1;
    this.pose = this.arrived ? VIEWS[this.view] : mixPose(this.from, VIEWS[this.view], ease(this.swing));

    const road = target.view === 'road' ? 1 : 0;
    this.road = snap ? road : settle(this.road, road, follow(dt, road ? 2.4 : 5), 0.004);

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
      steering ||
      this.night !== night ||
      fading ||
      warning ||
      signalling
    );
  }
}
