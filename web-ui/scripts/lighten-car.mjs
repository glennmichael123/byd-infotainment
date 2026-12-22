// Makes the light car the app uses from the original in design/mockup/car.glb.
// Run with: npm run lighten-car
//
// The app only ever sees the car from three cameras and the moves between them, so this
// finds every triangle that can be seen from there and leaves out the rest. Then it joins
// the parts that look the same, turns every triangle to face the camera, and simplifies.
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, quantize, reorder, simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { cameraPosition, mixPose, VIEWS } from '../src/views.ts';

const from = fileURLToPath(new URL('../../design/mockup/car.glb', import.meta.url));
const to = fileURLToPath(new URL('../src/scene/car.glb', import.meta.url));

/** Parts that look the same become one, so the car takes fewer draw calls. */
const LOOKS = {
  paint: ['CarPaint'],
  glass: ['glas', 'glass_surr', 'glass_Alph'],
  roof: ['roof_glass'],
  tail: ['red_glass', 'orange_glass', 'TL_Map'],
  lampL: ['lampL'],
  lampR: ['lampR'],
  tailLit: ['Tail_Light_Emis'],
  tailCover: ['TL_Alpha'],
  chrome: ['Chrome_Map_B', 'Chrome_Rim', 'chrome_Light', 'Badge'],
  grey: ['Metal_Map_TL', 'Metal_Map_B', 'caliper1'],
  mirror: ['mirrors'],
  headlight: ['HL_Map', 'Metal_Map_HL'],
  headlightCover: ['Light_Glass'],
  black: null, // everything else
};
/** Paint is kept whole: on its smooth panels even small changes show as dents. */
const WHOLE = new Set(['paint', 'roof']);
/** How much of the other looks to keep, and how far a surface may move, as a part of the car's size. */
const KEEP = 0.6;
const ERROR = 0.0006;
const SEE_THROUGH = new Set(['tail', 'lampL', 'lampR', 'tailCover', 'headlightCover']);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const source = await io.read(from);

// 1. Every triangle as plain numbers, in the car's own space.
const looks = Object.keys(LOOKS);
const lookOf = (name) => looks.find((look) => LOOKS[look]?.includes(name)) ?? 'black';
const positions = [];
const normals = [];
const lookIds = [];
for (const node of source.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const m = node.getWorldMatrix();
  for (const part of mesh.listPrimitives()) {
    const look = looks.indexOf(lookOf(part.getMaterial().getName()));
    const [index, position, normal] = [part.getIndices(), part.getAttribute('POSITION'), part.getAttribute('NORMAL')];
    for (let i = 0; i < index.getCount(); i++) {
      const [x, y, z] = position.getElement(index.getScalar(i), []);
      const [a, b, c] = normal.getElement(index.getScalar(i), []);
      for (let r = 0; r < 3; r++) positions.push(m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
      // Sizes are only ever scaled evenly here, so the same matrix turns the normals.
      const n = [0, 1, 2].map((r) => m[r] * a + m[4 + r] * b + m[8 + r] * c);
      const length = Math.hypot(...n) || 1;
      normals.push(n[0] / length, n[1] / length, n[2] / length);
      if (i % 3 === 0) lookIds.push(look);
    }
  }
}
const total = lookIds.length;

// 2. Which triangles can be seen, and from which side. A move turned back halfway can pass
// anywhere between the three views, so look from a grid of places between them.
const WIDTH = 1920;
const HEIGHT = 1080;
const STEPS = 9;
const front = new Uint32Array(total);
const back = new Uint32Array(total);
const depth = new Float32Array(WIDTH * HEIGHT);
const owner = new Int32Array(WIDTH * HEIGHT);

function look(pose) {
  const eye = cameraPosition(pose);
  const f = pose.lookAt.map((v, i) => v - eye[i]);
  const length = Math.hypot(...f);
  f.forEach((v, i) => (f[i] = v / length));
  const flat = Math.hypot(f[0], f[2]);
  const r = [-f[2] / flat, 0, f[0] / flat];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const zoom = HEIGHT / 2 / Math.tan((pose.fov * Math.PI) / 360);
  const screen = new Float32Array(total * 9);
  for (let i = 0; i < total * 3; i++) {
    const [x, y, z] = [positions[i * 3] - eye[0], positions[i * 3 + 1] - eye[1], positions[i * 3 + 2] - eye[2]];
    const away = x * f[0] + y * f[1] + z * f[2];
    screen[i * 3] = WIDTH / 2 + ((x * r[0] + z * r[2]) * zoom) / away;
    screen[i * 3 + 1] = HEIGHT / 2 - ((x * u[0] + y * u[1] + z * u[2]) * zoom) / away;
    screen[i * 3 + 2] = 1 / away;
  }
  // Solid parts hide things. See-through parts are tested against them, but hide nothing.
  const draw = (t, solid) => {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = screen.subarray(t * 9, t * 9 + 9);
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (area === 0) return;
    const side = area < 0 ? front : back; // y points down, so front faces turn the other way.
    const [x0, x1] = [
      Math.max(0, Math.floor(Math.min(ax, bx, cx))),
      Math.min(WIDTH - 1, Math.ceil(Math.max(ax, bx, cx))),
    ];
    const [y0, y1] = [
      Math.max(0, Math.floor(Math.min(ay, by, cy))),
      Math.min(HEIGHT - 1, Math.ceil(Math.max(ay, by, cy))),
    ];
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
        const w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * az + w1 * bz + w2 * cz;
        const at = y * WIDTH + x;
        if (solid) {
          if (z > depth[at]) {
            depth[at] = z;
            owner[at] = area < 0 ? t + 1 : -t - 1;
          }
        } else if (z >= depth[at]) side[t]++;
      }
  };
  depth.fill(0);
  owner.fill(0);
  const seeThrough = [];
  for (let t = 0; t < total; t++)
    if (SEE_THROUGH.has(looks[lookIds[t]])) seeThrough.push(t);
    else draw(t, true);
  for (const t of seeThrough) draw(t, false);
  for (const o of owner)
    if (o > 0) front[o - 1]++;
    else if (o < 0) back[-o - 1]++;
}
for (let i = 0; i <= STEPS; i++)
  for (let j = 0; j <= STEPS - i; j++) {
    const a = mixPose(VIEWS.road, VIEWS.above, i === STEPS ? 0 : j / (STEPS - i));
    look(mixPose(a, VIEWS.parked, i / STEPS));
  }

// Also keep the neighbours of what was seen, so no gap can open at an edge between pixels.
const corner = (t, k) => [0, 1, 2].map((r) => Math.round(positions[(t * 3 + k) * 3 + r] * 5000)).join();
const touched = new Set();
for (let t = 0; t < total; t++)
  if (front[t] + back[t] > 0) for (let k = 0; k < 3; k++) touched.add(`${lookIds[t]},${corner(t, k)}`);

// 3. Build the light car.
const doc = new Document();
const buffer = doc.createBuffer();
const scene = doc.createScene('car');
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
let seen = 0;
const report = [];
for (const [id, name] of looks.entries()) {
  const p = [];
  const n = [];
  const add = (t, flip) => {
    for (const k of flip ? [0, 2, 1] : [0, 1, 2])
      for (let r = 0; r < 3; r++) {
        p.push(positions[(t * 3 + k) * 3 + r]);
        n.push(normals[(t * 3 + k) * 3 + r] * (flip ? -1 : 1));
      }
  };
  for (let t = 0; t < total; t++) {
    if (lookIds[t] !== id) continue;
    const near = [0, 1, 2].some((k) => touched.has(`${id},${corner(t, k)}`));
    if (front[t] + back[t] === 0 && !near) continue;
    seen++;
    // The app draws one side only, so each triangle must face the side it is seen from.
    if (back[t] <= front[t] || front[t] > 0) add(t, false);
    if (back[t] > 0) add(t, true);
  }
  if (!p.length) continue;
  const part = doc
    .createPrimitive()
    .setMaterial(doc.createMaterial(name))
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(p)).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(n)).setBuffer(buffer));
  weldPrimitive(part);
  const before = part.getIndices().getCount() / 3;
  if (!WHOLE.has(name)) simplifyPrimitive(part, { simplifier: MeshoptSimplifier, ratio: KEEP, error: ERROR });
  report.push([name, before, part.getIndices().getCount() / 3]);
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(part)));
}
await doc.transform(
  reorder({ encoder: MeshoptEncoder }),
  quantize({ quantizePosition: 14, quantizeNormal: 10 }),
  prune(),
);
doc.getRoot().getAsset().copyright =
  '2024 BYD Seal U DM-i by Ddiaz Design, CC BY-NC-SA 4.0. Changed: simplified, joined and repainted.';
await io.write(to, doc);
for (const [name, before, after] of report) console.log(name.padEnd(16), before, '->', after);
console.log(
  `${total} triangles, ${seen} can be seen, ${report.reduce((sum, r) => sum + r[2], 0)} kept in ${report.length} parts`,
);
