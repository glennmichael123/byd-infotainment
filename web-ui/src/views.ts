import type { Tyre } from './car/state.ts';
import { DESIGN } from './layout.ts';
import type { View } from './screen.ts';

type Vec3 = readonly [number, number, number];

/** A camera, kept as a turn around the car so moving between two never cuts through it. */
export interface Pose {
  distance: number;
  /** Angle around the car, and height angle, in radians. */
  around: number;
  up: number;
  lookAt: Vec3;
  /** Lens, in degrees. */
  fov: number;
  /** Moves the picture up, in layout pixels, so the bottom cards don't cover the car. */
  shift: number;
  /** Moves the picture right in a narrow window, so the gear strip doesn't cover anything. */
  aside: number;
}

function pose(position: Vec3, lookAt: Vec3, fov: number, shift: number, aside = 0): Pose {
  const x = position[0] - lookAt[0];
  const y = position[1] - lookAt[1];
  const z = position[2] - lookAt[2];
  const distance = Math.hypot(x, y, z);
  return { distance, around: Math.atan2(x, -z), up: Math.asin(y / distance), lookAt, fov, shift, aside };
}

export const VIEWS: Record<View, Pose> = {
  // The owner's choice: a bit further away than in the mockup.
  road: pose([0, 7.8, -17.2], [0, 0.2, 5.2], 25.2, 34),
  above: pose([0, 13.6, -7.4], [0, 0, 0.15], 25, 30),
  // From the front, with the driver's side showing, like the owner's photo.
  parked: pose([6.2, 2.9, 8.2], [0, 0.55, 0], 27, 22, 80),
};

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function mixPose(a: Pose, b: Pose, k: number): Pose {
  // By an equal share each moment, or a long way out would seem to rush off at the start.
  const distance = a.distance * (b.distance / a.distance) ** k;
  // What it looks at keeps pace with the distance, so the car doesn't dip on the way.
  const far = b.distance - a.distance;
  const aim = Math.abs(far) < 0.01 ? k : (distance - a.distance) / far;
  return {
    distance,
    around: mix(a.around, b.around, k),
    up: mix(a.up, b.up, k),
    lookAt: [
      mix(a.lookAt[0], b.lookAt[0], aim),
      mix(a.lookAt[1], b.lookAt[1], aim),
      mix(a.lookAt[2], b.lookAt[2], aim),
    ],
    fov: mix(a.fov, b.fov, k),
    shift: mix(a.shift, b.shift, k),
    aside: mix(a.aside, b.aside, k),
  };
}

export function cameraPosition({ distance, around, up, lookAt }: Pose): Vec3 {
  return [
    lookAt[0] + distance * Math.cos(up) * Math.sin(around),
    lookAt[1] + distance * Math.sin(up),
    lookAt[2] - distance * Math.cos(up) * Math.cos(around),
  ];
}

/**
 * Where a point in the scene lands, in layout pixels from the middle of the area. Plain
 * maths, so labels can be placed without the 3D. The camera always stands upright.
 */
export function project(point: Vec3, view: Pose): { x: number; y: number } {
  const eye = cameraPosition(view);
  const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const toCar = sub(view.lookAt, eye);
  const length = Math.hypot(...toCar);
  const forward: Vec3 = [toCar[0] / length, toCar[1] / length, toCar[2] / length];
  const flat = Math.hypot(forward[0], forward[2]);
  const right: Vec3 = [-forward[2] / flat, 0, forward[0] / flat];
  const up: Vec3 = [
    right[1] * forward[2] - right[2] * forward[1],
    right[2] * forward[0] - right[0] * forward[2],
    right[0] * forward[1] - right[1] * forward[0],
  ];
  const seen = sub(point, eye);
  const zoom = DESIGN.height / 2 / Math.tan((view.fov * Math.PI) / 360) / dot(seen, forward);
  return { x: dot(seen, right) * zoom, y: -dot(seen, up) * zoom - view.shift };
}

/** The middle of each wheel, from the car model. The car faces +z, so its left is +x. */
export const WHEELS: Record<Tyre, Vec3> = {
  fl: [0.804, 0.368, 1.361],
  fr: [-0.804, 0.368, 1.361],
  rl: [0.804, 0.368, -1.361],
  rr: [-0.804, 0.368, -1.361],
};

/** Along the middle of the car, from the front bumper over the bonnet and roof to the back. */
const OUTLINE: Vec3[] = [
  [0, 0.75, 2.38],
  [0, 1.05, 1.8],
  [0, 1.62, 0.5],
  [0, 1.68, -0.2],
  [0, 1.62, -1.4],
];

/** The highest point of the car on the screen, in layout pixels from the middle of the area. */
export function aboveCar(view: Pose, narrow: boolean): { x: number; y: number } {
  const y = Math.min(...OUTLINE.map((point) => project(point, view).y));
  return { x: project([0, 1.68, 0], view).x + (narrow ? view.aside : 0), y };
}
