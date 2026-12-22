import { Color, Mesh, PlaneGeometry, Scene, ShaderMaterial, type IUniform } from 'three';
import { CORNERS } from '../car/state.ts';
import type { Motion } from '../motion.ts';

/** Shared by all the shaders below. x is across the road and z is along it, in metres. */
const VERTEX = `
varying vec2 p;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  p = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
/** The road and the path, bent into a part of a circle that starts at the rear wheels. */
const REAR_AXLE = '1.38';
const BENT_VERTEX = `
varying vec2 p;
uniform float curve;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  p = world.xz;
  // Not past a quarter turn or so, or a tight turn would circle back to the car.
  float most = 1.5 / max(abs(curve), .001);
  float s = clamp(p.y + ${REAR_AXLE}, -most, most);
  float turn = curve * s, h = turn * .5;
  float chord = s * (abs(h) < .001 ? 1. : sin(h) / h);
  world.x = chord * sin(h) + p.x * cos(turn);
  world.z = chord * cos(h) - p.x * sin(turn) - ${REAR_AXLE};
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const HELPERS = `
varying vec2 p;
uniform float night;
// How far ahead to draw. In a sharp turn it fades out before the bend stops.
float reach(float far, float curve) { return min(far, 1.45 / max(abs(curve), .001) - ${REAR_AXLE}); }
float down(float a, float b, float x) { return 1. - smoothstep(a, b, x); }
// 1 inside a stripe. Its edge is never sharper than a pixel, so far lines don't shimmer.
float stripe(float distance, float half_, float soft, float pixel) {
  float e = max(soft, pixel * .75);
  return down(half_ - e, half_ + e, distance);
}`;

const ROAD = `
uniform float offset, opacity, curve;
void main() {
  float ax = abs(p.x), z = p.y;
  float px = fwidth(p.x), pz = fwidth(p.y);
  vec3 surface = mix(vec3(.718, .749, .776), vec3(.125, .153, .176), night);
  vec3 line = mix(vec3(1.), vec3(.498, .545, .58), night);
  float edge = stripe(abs(ax - 5.5), .06, .015, px);
  // A 2.3 m dash every 5.2 m.
  float along = abs(mod(z + offset + 20. - 1.15 + 2.6, 5.2) - 2.6);
  float dash = stripe(abs(ax - 1.85), .06, .015, px) * stripe(along, 1.125, .025, pz);
  // The faint pool of headlight.
  float width = 1.3 + max(0., z - 2.) * .17;
  float pool = exp(-pow(p.x / width, 2.)) * smoothstep(2., 6., z) * down(8., 34., z) * night;
  vec3 c = mix(surface, line, max(edge * .75, dash)) + pool * vec3(.13, .135, .12);
  float end = reach(150., curve);
  gl_FragColor = vec4(c, down(5.7, 7.1, ax) * down(end * .21, end, z) * opacity);
}`;

/** A little narrower than the car, in metres. */
const PATH_WIDTH = 1.5;
const PATH = `
uniform float opacity, curve;
void main() {
  float x = abs(p.x) / ${PATH_WIDTH / 2}, z = p.y;
  float end = reach(115., curve);
  vec3 c = mix(vec3(.247, .525, .878), vec3(.239, .561, .878), night);
  gl_FragColor = vec4(c, down(.93, 1., x) * down(end * .2, end, z) * smoothstep(.5, 4.5, z) * .9 * opacity);
}`;

const PLAIN = `
uniform float opacity;
void main() {
  vec3 c = mix(vec3(1.), vec3(.157, .188, .216), night);
  gl_FragColor = vec4(c, down(.25, 1., length(p) / 6.5) * mix(.9, 1., night) * opacity);
}`;

const CONTACT_SHADOW = `
void main() {
  float x = abs(p.x) / 1.55, z = abs(p.y) / 3.25;
  float r = pow(pow(x, 3.2) + pow(z, 4.2), 1. / 3.6);
  vec3 c = mix(vec3(.086, .118, .149), vec3(0.), night);
  gl_FragColor = vec4(c, down(.42, 1., r) * mix(.74, .95, night));
}`;

/** The parking shadows. One shape, mirrored to each corner. Order as in CORNERS. */
const GLOW = `
uniform vec4 strength, red;
const vec3 AMBER = vec3(.933, .62, .039);
const vec3 RED = vec3(.886, .133, .102);
void main() {
  float d = length(max(vec2(0.), abs(p) - vec2(.62, 1.95)));
  float base = pow(down(.18, 2.1, d), 1.25);
  vec4 o = vec4(0.);
  for (int i = 0; i < 4; i++) {
    // Left is +x and the front is +z.
    vec2 q = p * vec2(i == 0 || i == 2 ? 1. : -1., i < 2 ? 1. : -1.);
    float shape = base * down(.8, 2.9, length(q - vec2(.95, 2.24))) * smoothstep(-.1, .7, q.x);
    float a = min(1., shape * 1.05) * strength[i];
    float t = a + o.a * (1. - a);
    o = vec4(t > 0. ? (mix(AMBER, RED, red[i]) * a + o.rgb * o.a * (1. - a)) / t : o.rgb, t);
  }
  gl_FragColor = o;
}`;

const uniform = <T>(value: T): IUniform<T> => ({ value });

/** Everything flat under the car. Small shaders, so it can move and fade cheaply. */
export function createGround() {
  const scene = new Scene();
  const background = new Color();
  scene.background = background;

  const night = uniform(0);
  const roadOpacity = uniform(1);
  const plainOpacity = uniform(0);
  const offset = uniform(0);
  const pathOpacity = uniform(0);
  const curve = uniform(0);
  const strength = uniform([0, 0, 0, 0]);
  const red = uniform([0, 0, 0, 0]);

  let order = 0;
  const flat = (
    width: number,
    length: number,
    z: number,
    body: string,
    uniforms: Record<string, IUniform> = {},
    bent = false,
  ) => {
    const mesh = new Mesh(
      new PlaneGeometry(width, length, 1, bent ? length : 1),
      new ShaderMaterial({
        transparent: true,
        // Drawn in order, with the car's picture last, so no depth is needed.
        depthWrite: false,
        depthTest: false,
        uniforms: { night, ...uniforms },
        vertexShader: bent ? BENT_VERTEX : VERTEX,
        fragmentShader: HELPERS + body,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.z = z;
    // It can bend out of the box three.js thinks it is in.
    mesh.frustumCulled = !bent;
    mesh.renderOrder = order++;
    mesh.updateMatrixWorld();
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return mesh;
  };
  const road = flat(14.2, 200, 55, ROAD, { offset, opacity: roadOpacity, curve }, true);
  const path = flat(PATH_WIDTH, 120, 59, PATH, { opacity: pathOpacity, curve }, true);
  const plain = flat(13, 13, 0, PLAIN, { opacity: plainOpacity });
  flat(3.1, 6.5, 0, CONTACT_SHADOW);
  const glow = flat(12, 12, 0, GLOW, { strength, red });

  const day = new Color('#eceff2');
  const dark = new Color('#0d1114');

  return {
    scene,
    update(motion: Motion) {
      night.value = motion.night;
      background.lerpColors(day, dark, motion.night);
      offset.value = motion.roadOffset;
      roadOpacity.value = motion.road;
      plainOpacity.value = 1 - motion.road;
      pathOpacity.value = motion.road * motion.path;
      curve.value = motion.curve;
      road.visible = motion.road > 0;
      path.visible = pathOpacity.value > 0;
      plain.visible = motion.road < 1;
      glow.visible = false;
      CORNERS.forEach((corner, i) => {
        const g = motion.glow[corner];
        strength.value[i] = g.strength * motion.pulse * (0.85 + 0.15 * g.red);
        red.value[i] = g.red;
        if (g.strength > 0) glow.visible = true;
      });
    },
    dispose() {
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          (o.geometry as PlaneGeometry).dispose();
          (o.material as ShaderMaterial).dispose();
        }
      });
    },
  };
}
