import { Color, Mesh, PlaneGeometry, Scene, ShaderMaterial, type IUniform } from 'three';
import { CORNERS } from '../car/state.ts';
import type { Motion } from '../motion.ts';
import { PIVOT } from './pivot.ts';

/** Shared by all the shaders below. x is across the road and z is along it, in metres. */
const VERTEX = `
varying vec2 p;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  p = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const HELPERS = `
varying vec2 p;
uniform float night;
float down(float a, float b, float x) { return 1. - smoothstep(a, b, x); }
// The same point as seen from the car, which turns with the steering.
vec2 fromCar(vec2 p, float heading) {
  vec2 q = p - vec2(0., ${PIVOT.toFixed(2)});
  return vec2(q.x * cos(heading) - q.y * sin(heading), q.x * sin(heading) + q.y * cos(heading) + (${PIVOT.toFixed(2)}));
}`;

/** Solid lane lines on the plain background. For show: the car doesn't tell us where the real ones are. */
const ROAD = `
uniform float opacity, heading;
// 1 inside a line. Its edge is never sharper than a pixel, so far lines don't shimmer.
float line(float middle) {
  float e = max(.015, fwidth(p.x) * .75);
  return down(.07 - e, .07 + e, abs(abs(p.x) - middle));
}
void main() {
  // The car's own lane, and fainter ones for the lanes beside it.
  float lines = max(line(1.85), line(5.5) * .5);
  vec3 c = mix(vec3(.56, .6, .64), vec3(.56, .61, .65), night);
  // The faint pool of headlight.
  vec2 q = fromCar(p, heading);
  float width = 1.3 + max(0., q.y - 2.) * .17;
  float pool = exp(-pow(q.x / width, 2.)) * smoothstep(2., 6., q.y) * down(8., 34., q.y) * night * .14;
  float a = lines + pool * (1. - lines);
  c = mix(vec3(.93, .96, .86), c, lines / max(a, .001));
  gl_FragColor = vec4(c, a * down(5.7, 7.1, abs(p.x)) * down(18., 84., p.y) * opacity);
}`;

const PLAIN = `
uniform float opacity;
void main() {
  vec3 c = mix(vec3(1.), vec3(.157, .188, .216), night);
  gl_FragColor = vec4(c, down(.25, 1., length(p) / 6.5) * mix(.9, 1., night) * opacity);
}`;

const CONTACT_SHADOW = `
uniform float heading;
void main() {
  vec2 q = fromCar(p, heading);
  float x = abs(q.x) / 1.55, z = abs(q.y) / 3.25;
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
  const heading = uniform(0);
  const strength = uniform([0, 0, 0, 0]);
  const red = uniform([0, 0, 0, 0]);

  let order = 0;
  const flat = (width: number, length: number, z: number, body: string, uniforms: Record<string, IUniform> = {}) => {
    const mesh = new Mesh(
      new PlaneGeometry(width, length),
      new ShaderMaterial({
        transparent: true,
        // Drawn in order, with the car's picture last, so no depth is needed.
        depthWrite: false,
        depthTest: false,
        uniforms: { night, ...uniforms },
        vertexShader: VERTEX,
        fragmentShader: HELPERS + body,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.z = z;
    mesh.renderOrder = order++;
    mesh.updateMatrixWorld();
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return mesh;
  };
  const road = flat(14.2, 104, 39, ROAD, { opacity: roadOpacity, heading });
  const plain = flat(13, 13, 0, PLAIN, { opacity: plainOpacity });
  flat(5.2, 7.2, 0, CONTACT_SHADOW, { heading });
  const glow = flat(12, 12, 0, GLOW, { strength, red });

  const day = new Color('#eceff2');
  const dark = new Color('#0d1114');

  return {
    scene,
    update(motion: Motion) {
      night.value = motion.night;
      background.lerpColors(day, dark, motion.night);
      roadOpacity.value = motion.road;
      plainOpacity.value = 1 - motion.road;
      heading.value = motion.heading;
      road.visible = motion.road > 0;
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
