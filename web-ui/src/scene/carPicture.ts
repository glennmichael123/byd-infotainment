import {
  Box3,
  CustomBlending,
  DirectionalLight,
  Group,
  Mesh,
  NearestFilter,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLASS, type Glass } from '../car/state.ts';
import { DESIGN } from '../layout.ts';
import { litWindows } from './litWindows.ts';
import { createMaterials } from './materials.ts';
import { PIVOT } from './pivot.ts';

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Where the amber lamp's light falls, just below and inside the lamp, for the left side. */
const LAMP: readonly [number, number, number] = [0.86, 0.92, -2.2];
/** Room for the picture grows in steps, so it isn't made again for every pixel. */
const STEP_PX = 64;

export interface Frame {
  /** The size of the canvas in real pixels. */
  width: number;
  height: number;
  /** The part of the 1920 x 1080 picture the camera shows, in layout pixels. */
  view: { x: number; y: number; width: number; height: number };
}

/**
 * The car, drawn into its own small picture and kept. It is drawn again only when the view,
 * the light or a lamp changes, which is what keeps the app light (issue 78). Only this
 * picture has smoothed edges, so they cost memory for the car's area and not the screen's.
 */
export class CarPicture {
  /** Lay this over the ground, last. */
  readonly quad: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly scene = new Scene();
  /** Holds the car, to turn it. */
  private readonly body = new Group();
  private readonly materials = createMaterials();
  private readonly lamps: { left: Mesh[]; right: Mesh[] } = { left: [], right: [] };
  private readonly windows: Record<Glass, Mesh>;
  private readonly key = new DirectionalLight(0xffffff);
  private readonly fill = new DirectionalLight(0xc6daee);
  private readonly corners: Vector3[] = [];
  private readonly point = new Vector3();
  private readonly environment: { texture: Scene['environment']; dispose(): void };
  private target: WebGLRenderTarget;
  private readonly uniforms = {
    picture: { value: null as WebGLRenderTarget['texture'] | null },
    /** Left, bottom, right and top on the canvas, from -1 to 1. */
    place: { value: new Vector4() },
    /** The part of the picture in use. */
    used: { value: new Vector2() },
    /** Middle of the lamp light in x and y, and its size, in pixels of the picture. */
    lampLeft: { value: new Vector3() },
    lampRight: { value: new Vector3() },
    lit: { value: new Vector2() },
  };

  constructor(renderer: WebGLRenderer, car: Object3D) {
    const generator = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    this.environment = generator.fromScene(room, 0.04);
    room.dispose();
    generator.dispose();
    this.scene.environment = this.environment.texture;
    this.key.position.set(-5, 9, -3);
    this.fill.position.set(6, 4, 1);
    this.scene.add(this.key, this.fill, this.body);
    this.body.add(car);

    car.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const name = (o.material as { name: string }).name;
      o.material = this.materials.byName[name] ?? this.materials.other;
      if (name === 'lampL') this.lamps.left.push(o);
      if (name === 'lampR') this.lamps.right.push(o);
    });
    this.scene.updateMatrixWorld(true);
    this.windows = litWindows(this.glass(car), this.materials.window);
    const { min, max } = new Box3().setFromObject(car);
    for (const x of [min.x, max.x])
      for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) this.corners.push(new Vector3(x, y, z));

    this.target = this.makeTarget(STEP_PX, STEP_PX, 4);
    this.quad = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        // The picture's colours are already multiplied by how solid they are.
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: this.uniforms,
        vertexShader: `
uniform vec4 place;
varying vec2 at;
void main() {
  at = position.xy * .5 + .5;
  gl_Position = vec4(mix(place.xy, place.zw, at), 0., 1.);
}`,
        // The amber light on the paint around a lit lamp is a soft tint, not a real light.
        fragmentShader: `
uniform sampler2D picture;
uniform vec2 used, lit;
uniform vec3 lampLeft, lampRight;
varying vec2 at;
float near(vec3 lamp, vec2 pixel) {
  vec2 d = (pixel - lamp.xy) / lamp.z;
  return exp(-dot(d, d) * 2.2);
}
void main() {
  vec2 pixel = at * used;
  vec4 c = texelFetch(picture, ivec2(pixel), 0);
  float tint = min(1., lit.x * near(lampLeft, pixel) + lit.y * near(lampRight, pixel));
  // Only light surfaces show it. Dark glass and the red lamps keep their colour.
  float pale = smoothstep(.25, .7, min(c.g, c.b) / max(c.a, .01));
  float bright = min(c.a, max(c.r, max(c.g, c.b)) * 1.2);
  gl_FragColor = vec4(mix(c.rgb, vec3(1., .74, .48) * bright, tint * pale), c.a);
}`,
      }),
    );
    this.quad.frustumCulled = false;
    this.quad.renderOrder = 100;
  }

  private glass(car: Object3D) {
    let glass: Mesh | undefined;
    car.traverse((o) => {
      if (o instanceof Mesh && o.material === this.materials.byName.glass) glass = o;
    });
    if (!glass) throw new Error('car.glb has no glass');
    return glass;
  }

  private makeTarget(width: number, height: number, samples: number) {
    return new WebGLRenderTarget(width, height, {
      samples,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      generateMipmaps: false,
    });
  }

  /** Smooth edges on or off. Off is one of the steps down on a slow screen. */
  setSmooth(on: boolean) {
    const samples = on ? 4 : 0;
    if (this.target.samples === samples) return;
    this.target.dispose();
    this.target = this.makeTarget(this.target.width, this.target.height, samples);
  }

  /** Draws the car again. `camera` must already stand in its place. */
  draw(
    renderer: WebGLRenderer,
    camera: PerspectiveCamera,
    frame: Frame,
    night: number,
    left: boolean,
    right: boolean,
    open: readonly Glass[],
    heading: number,
  ) {
    this.body.rotation.y = heading;
    this.body.position.set(-PIVOT * Math.sin(heading), 0, PIVOT * (1 - Math.cos(heading)));
    this.body.updateMatrixWorld();
    const { width, height, view } = frame;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const corner of this.corners) {
      const p = this.point.copy(corner).applyMatrix4(this.body.matrixWorld).project(camera);
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    // To whole pixels from the top left, with one to spare, and never past the canvas.
    const l = Math.max(0, Math.floor(((x0 + 1) / 2) * width) - 1);
    const r = Math.min(width, Math.ceil(((x1 + 1) / 2) * width) + 1);
    const t = Math.max(0, Math.floor(((1 - y1) / 2) * height) - 1);
    const b = Math.min(height, Math.ceil(((1 - y0) / 2) * height) + 1);
    const w = r - l;
    const h = b - t;
    this.quad.visible = w > 0 && h > 0;
    if (!this.quad.visible) return;

    if (w > this.target.width || h > this.target.height)
      this.target.setSize(
        Math.max(this.target.width, Math.ceil(w / STEP_PX) * STEP_PX),
        Math.max(this.target.height, Math.ceil(h / STEP_PX) * STEP_PX),
      );
    this.target.viewport.set(0, 0, w, h);

    this.scene.environmentIntensity = mix(0.66, 0.34, night);
    this.key.intensity = mix(1.35, 0.9, night);
    this.fill.intensity = mix(0.45, 0.6, night);
    this.materials.tail.emissiveIntensity = mix(0.7, 1.1, night);
    for (const name of GLASS) this.windows[name].visible = open.includes(name);
    for (const lamp of this.lamps.left) lamp.material = left ? this.materials.lit : this.materials.tail;
    for (const lamp of this.lamps.right) lamp.material = right ? this.materials.lit : this.materials.tail;

    const u = this.uniforms;
    const pixels = width / view.width;
    this.placeLamp(u.lampLeft.value, 1, camera, frame, l, b, pixels);
    this.placeLamp(u.lampRight.value, -1, camera, frame, l, b, pixels);
    u.lit.value.set(left ? 1 : 0, right ? 1 : 0);
    u.place.value.set((l / width) * 2 - 1, 1 - (b / height) * 2, (r / width) * 2 - 1, 1 - (t / height) * 2);
    u.used.value.set(w, h);
    u.picture.value = this.target.texture;

    // The same camera, but only the car's part of its picture.
    camera.setViewOffset(DESIGN.width, DESIGN.height, view.x + l / pixels, view.y + t / pixels, w / pixels, h / pixels);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(null);
    camera.setViewOffset(DESIGN.width, DESIGN.height, view.x, view.y, view.width, view.height);
  }

  private placeLamp(
    out: Vector3,
    side: 1 | -1,
    camera: PerspectiveCamera,
    { width, height }: Frame,
    left: number,
    bottom: number,
    pixels: number,
  ) {
    const p = this.point.set(LAMP[0] * side, LAMP[1], LAMP[2]).applyMatrix4(this.body.matrixWorld);
    const away = p.distanceTo(camera.position);
    p.project(camera);
    const metre = (DESIGN.height / 2 / Math.tan((camera.fov * Math.PI) / 360) / away) * pixels;
    out.set(((p.x + 1) / 2) * width - left, bottom - ((1 - p.y) / 2) * height, 0.62 * metre);
  }

  dispose() {
    this.target.dispose();
    this.environment.dispose();
    this.quad.geometry.dispose();
    this.quad.material.dispose();
    for (const name of GLASS) this.windows[name].geometry.dispose();
    const { byName, other, lit, window } = this.materials;
    for (const material of new Set([...Object.values(byName), other, lit, window])) material.dispose();
  }
}
