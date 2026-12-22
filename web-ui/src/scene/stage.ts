import { PerspectiveCamera, type Object3D, type WebGLRenderer } from 'three';
import type { Glass } from '../car/state.ts';
import type { Motion } from '../motion.ts';
import { DESIGN, fit } from '../layout.ts';
import { cameraPosition, type Pose } from '../views.ts';
import { CarPicture, type Frame } from './carPicture.ts';
import { createGround } from './ground.ts';
import { cost } from './status.ts';

/** Puts the ground and the car's picture together and draws them. */
export class Stage {
  private readonly ground = createGround();
  private readonly car: CarPicture;
  private readonly camera = new PerspectiveCamera(25, DESIGN.width / DESIGN.height, 0.5, 300);
  private readonly frame: Frame = { width: 0, height: 0, view: { x: 0, y: 0, width: 0, height: 0 } };
  private pose: Pose | null = null;
  // What the kept picture of the car was drawn with.
  private night = -1;
  private left = false;
  private right = false;
  private lit = '';
  private heading = 0;
  private aside = 0;
  private stale = true;

  constructor(
    private readonly renderer: WebGLRenderer,
    car: Object3D,
  ) {
    renderer.info.autoReset = false;
    this.car = new CarPicture(renderer, car);
    this.ground.scene.add(this.car.quad);
  }

  setSmooth(on: boolean) {
    this.car.setSmooth(on);
    this.stale = true;
  }

  /** While driving steadily this creates nothing new, so there is nothing to clean up. */
  draw(motion: Motion, left: boolean, right: boolean, open: readonly Glass[]) {
    const started = performance.now();
    const { renderer, frame, camera } = this;
    renderer.info.reset();

    const { width, height } = renderer.domElement;
    const resized = width !== frame.width || height !== frame.height;
    if (resized || motion.pose !== this.pose) {
      frame.width = width;
      frame.height = height;
      this.pose = motion.pose;
      this.aim(motion.pose);
      this.stale = true;
    }
    const lit = open.join();
    // In steps too small to see, so the last bit of a turn doesn't draw the car again and again.
    const heading = Math.round(motion.heading * 400) / 400;
    const aside = Math.round(motion.aside * 200) / 200;
    if (
      this.stale ||
      motion.night !== this.night ||
      left !== this.left ||
      right !== this.right ||
      lit !== this.lit ||
      heading !== this.heading ||
      aside !== this.aside
    ) {
      this.stale = false;
      this.night = motion.night;
      this.left = left;
      this.right = right;
      this.lit = lit;
      this.heading = heading;
      this.aside = aside;
      this.car.draw(renderer, camera, frame, motion.night, left, right, open, heading, aside);
      cost.carDraws++;
    }
    this.ground.update(motion);
    renderer.render(this.ground.scene, camera);

    cost.frames++;
    cost.calls = renderer.info.render.calls;
    cost.triangles = renderer.info.render.triangles;
    cost.frameMs = performance.now() - started;
  }

  private aim(pose: Pose) {
    const { camera } = this;
    const { width, height, view } = this.frame;
    const area = fit(width, height);
    view.width = area.width;
    view.height = area.height;
    view.x = (DESIGN.width - area.width) / 2;
    view.y = pose.shift + (DESIGN.height - area.height) / 2;
    camera.fov = pose.fov;
    camera.position.set(...cameraPosition(pose));
    camera.lookAt(...pose.lookAt);
    camera.updateMatrixWorld();
    camera.setViewOffset(DESIGN.width, DESIGN.height, view.x, view.y, view.width, view.height);
  }

  dispose() {
    this.car.dispose();
    this.ground.dispose();
  }
}
