import { Color, Mesh, PlaneGeometry, Scene, ShaderMaterial, type IUniform } from 'three';
import { CORNERS } from '../car/state.ts';
import { LANE_M } from '../laneMotion.ts';
import { DASH_REPEAT_M, type Motion } from '../motion.ts';

/** Shared by all the shaders below. x is across the shape and z is along it, in metres from what it turns around. */
const VERTEX = `
uniform float ahead;
varying vec2 p;
void main() {
  p = vec2(position.x, ahead - position.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
const HELPERS = `
varying vec2 p;
uniform float night;
float down(float a, float b, float x) { return 1. - smoothstep(a, b, x); }`;

/** The faint pool of headlight. It goes where the car points. */
const HEADLIGHT = `
uniform float opacity;
void main() {
  float width = 1.3 + (p.y - 2.) * .17;
  float pool = exp(-pow(p.x / width, 2.)) * smoothstep(2., 6., p.y) * down(8., 34., p.y);
  gl_FragColor = vec4(.93, .96, .86, pool * down(9., 12., abs(p.x)) * night * .14 * opacity);
}`;

/**
 * Lane lines on the plain background, for show: the car doesn't tell us where the real ones are.
 * Two lanes, with a broken line between them and a solid one at each side. The car normally
 * drives in the right lane, in the middle of the screen. Left is above 0.
 */
const ROAD = `
uniform float opacity, offset, turned;
// 1 inside a line. Its edge is never sharper than a pixel, so far lines don't shimmer.
float line(float middle) {
  float e = max(.015, fwidth(p.x) * .75);
  return down(.07 - e, .07 + e, abs(p.x - middle));
}
void main() {
  // A 2.3 m dash every ${DASH_REPEAT_M} m.
  float along = abs(mod(p.y + offset + 20., ${DASH_REPEAT_M}) - ${DASH_REPEAT_M / 2});
  float e = max(.025, fwidth(p.y) * .75);
  float dash = down(1.15 - e, 1.15 + e, along);
  float side = max(line(${-LANE_M / 2}), line(${LANE_M * 1.5}));
  float lines = max(line(${LANE_M / 2}) * dash, side * .6);
  vec3 c = mix(vec3(.56, .6, .64), vec3(.56, .61, .65), night);
  // Its near end is out of sight, except while the road is turned.
  float near = mix(1., smoothstep(-12., -4., p.y), turned);
  gl_FragColor = vec4(c, lines * near * down(18., 84., p.y) * opacity);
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
  const lineOpacity = uniform(1);
  const offset = uniform(0);
  const turned = uniform(0);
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
        uniforms: { night, ahead: uniform(z), ...uniforms },
        vertexShader: VERTEX,
        fragmentShader: HELPERS + body,
      }),
    );
    // Flat first, and then turned on the ground.
    mesh.rotation.set(-Math.PI / 2, 0, 0, 'YXZ');
    mesh.position.z = z;
    mesh.renderOrder = order++;
    mesh.updateMatrixWorld();
    mesh.matrixAutoUpdate = false;
    scene.add(mesh);
    return mesh;
  };
  /** Turns a shape around the middle of the car, and moves it aside. */
  const turn = (mesh: Mesh, ahead: number, angle: number, aside: number) => {
    if (mesh.rotation.y === angle && mesh.position.x === aside + ahead * Math.sin(angle)) return;
    mesh.rotation.y = angle;
    mesh.position.x = aside + ahead * Math.sin(angle);
    mesh.position.z = ahead * Math.cos(angle);
    mesh.updateMatrix();
  };
  const light = flat(24, 32, 18, HEADLIGHT, { opacity: roadOpacity });
  const road = flat(14.8, 104, 39, ROAD, { opacity: lineOpacity, offset, turned });
  const plain = flat(13, 13, 0, PLAIN, { opacity: plainOpacity });
  const shadow = flat(5.2, 7.2, 0, CONTACT_SHADOW);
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
      lineOpacity.value = motion.lines;
      offset.value = motion.roadOffset;
      turned.value = Math.min(1, Math.abs(motion.roadTurn) * 4);
      turn(light, 18, motion.heading, motion.aside);
      turn(road, 39, motion.roadTurn, 0);
      turn(shadow, 0, motion.heading, motion.aside);
      light.visible = motion.road > 0 && motion.night > 0;
      road.visible = motion.lines > 0;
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
