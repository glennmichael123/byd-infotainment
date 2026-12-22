import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { fit } from './layout.ts';
import { cameraPosition, project, VIEWS, WHEELS } from './views.ts';

describe('fit', () => {
  it.each([
    [1920, 1080, 1, 1920, 1080],
    [1920, 1200, 1, 1920, 1200],
    [640, 990, 0.5, 1280, 1980],
    [960, 990, 0.75, 1280, 1320],
    [1920, 960, 960 / 1080, 2160, 1080],
    [1280, 640, 640 / 1080, 2160, 1080],
    [2560, 1300, 1300 / 1080, 2126.77, 1080],
  ])('%i x %i', (w, h, scale, width, height) => {
    const f = fit(w, h);
    expect(f.scale).toBeCloseTo(scale);
    expect(f.width).toBeCloseTo(width, 1);
    expect(f.height).toBeCloseTo(height, 1);
  });
});

describe('camera views', () => {
  it('stand where they were chosen to', () => {
    const near = (a: readonly number[], b: number[]) => a.forEach((n, i) => expect(n).toBeCloseTo(b[i]!));
    near(cameraPosition(VIEWS.road), [0, 7.8, -17.2]);
    near(cameraPosition(VIEWS.above), [0, 13.6, -7.4]);
    near(cameraPosition(VIEWS.parked), [-6.2, 3.6, -8.2]);
  });

  it.each(['road', 'above', 'parked'] as const)('places labels where three.js draws, from %s', (view) => {
    const pose = VIEWS[view];
    const camera = new PerspectiveCamera(pose.fov, 1920 / 1080);
    camera.position.set(...cameraPosition(pose));
    camera.lookAt(...pose.lookAt);
    camera.setViewOffset(1920, 1080, 0, pose.shift, 1920, 1080);
    camera.updateMatrixWorld();
    for (const wheel of Object.values(WHEELS)) {
      const v = new Vector3(...wheel).project(camera);
      const p = project(wheel, pose);
      expect(p.x).toBeCloseTo(v.x * 960, 3);
      expect(p.y).toBeCloseTo(-v.y * 540, 3);
    }
  });
});
