import { expect, test, type Page } from '@playwright/test';
import { open } from './open.ts';

const cost = (page: Page) => page.evaluate(() => ({ ...window.simulator!.cost }));
/** Frames and car drawings during a time. */
async function during(page: Page, ms: number) {
  const before = await cost(page);
  await page.waitForTimeout(ms);
  const after = await cost(page);
  return { frames: after.frames - before.frames, carDraws: after.carDraws - before.carDraws, calls: after.calls };
}

test('without the car file there is a short message and everything else still works', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/car.glb*', (route) => route.abort());
  await open(page, 'slow-parking');
  await expect(page.getByText("The 3D car couldn't load.")).toBeVisible();
  await expect(page.getByTestId('speed')).toHaveText('3');
  await expect(page.getByTestId('battery')).toHaveText('76%');
  await expect(page.getByRole('status')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('the numbers show before the car has loaded', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route('**/car.glb*', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/?screen=driving-day');
  await expect(page.getByTestId('loading')).toHaveText(/^Loading your car/);
  await expect(page.getByTestId('speed')).toHaveText('42');
  release();
  await expect(page.getByTestId('loading')).toHaveCount(0);
});

test('the 3D comes back after Android takes the graphics away', async ({ page }) => {
  await open(page, 'parked');
  const lose = () =>
    page.evaluate(() =>
      document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(),
    );
  await page.evaluate(() => document.querySelector('canvas')!.setAttribute('data-old', ''));
  const before = (await cost(page)).carDraws;
  await lose();
  await expect(page.locator('canvas:not([data-old])')).toBeVisible();
  await expect.poll(async () => (await cost(page)).carDraws).toBeGreaterThan(before);
  await expect(page.getByTestId('no3d')).toHaveCount(0);
});

test.describe('moving', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  // Timing needs the computer to itself.
  test.describe.configure({ mode: 'serial' });

  test('parked draws nothing at all', async ({ page }) => {
    await page.goto('/?screen=parked');
    await page.getByTestId('loading').waitFor({ state: 'detached' });
    await page.waitForTimeout(500);
    expect(await during(page, 1500)).toMatchObject({ frames: 0, carDraws: 0 });
  });

  test('signalling draws at most 30 times a second, and steady driving draws nothing', async ({ page }) => {
    await page.goto('/?screen=driving-day');
    await page.getByTestId('loading').waitFor({ state: 'detached' });
    await page.waitForTimeout(500);
    expect(await during(page, 1500)).toMatchObject({ frames: 0, carDraws: 0 });
    await page.evaluate(() => window.simulator!.change({ signal: 'left' }));
    const { frames, calls } = await during(page, 2000);
    expect(frames).toBeGreaterThan(20);
    expect(frames).toBeLessThanOrEqual(64);
    expect(calls).toBeLessThanOrEqual(6);
  });

  test('slow frames lower the number of pixels, and the screen stays right', async ({ page }) => {
    // Make every frame take 60 ms.
    await page.addInitScript(() => {
      const real = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) =>
        real((time) => {
          const until = performance.now() + 60;
          while (performance.now() < until);
          callback(time);
        });
    });
    await page.goto('/?screen=signalling-left');
    const canvas = page.locator('main canvas');
    await expect(canvas).toHaveAttribute('width', '1920');
    await expect.poll(async () => (await cost(page)).level, { timeout: 20_000 }).toBeGreaterThanOrEqual(1);
    await expect(canvas).toHaveAttribute('width', /^(1536|1248)$/);
    expect((await canvas.boundingBox())!.width).toBe(1920);
  });

  test('driving, slowing down, parking and turning back halfway ends in the right place', async ({ page }) => {
    await page.goto('/?screen=driving-day');
    await page.getByTestId('loading').waitFor({ state: 'detached' });
    const labels = page.getByTestId('wheel');
    await page.evaluate(() => window.simulator!.change({ gear: 'P', speedKmh: 0 }));
    await page.waitForTimeout(700);
    await expect(labels).toHaveCount(0); // The camera is still moving.
    await page.evaluate(() => window.simulator!.change({ gear: 'R', speedKmh: 0 }));
    await page.waitForTimeout(300);
    await page.evaluate(() =>
      window.simulator!.change({
        parking: { frontLeft: 'clear', frontRight: 'clear', rearLeft: 'veryClose', rearRight: 'clear' },
      }),
    );
    // Straight away, even while the camera moves.
    await expect(page.getByRole('status')).toHaveText(['Very close, rear left'], { timeout: 200 });
    await page.evaluate(() => window.simulator!.change({ gear: 'P', speedKmh: 0 }));
    await expect(labels).toHaveCount(4);
    await expect(page.getByRole('status')).toHaveCount(0);
  });

  test('left, right and hazard blink the arrows, and stop at once', async ({ page }) => {
    await page.goto('/?screen=driving-day');
    await page.getByTestId('loading').waitFor({ state: 'detached' });
    const left = page.getByRole('img', { name: 'Signalling left' });
    const right = page.getByRole('img', { name: 'Signalling right' });
    for (const [signal, l, r] of [
      ['left', 1, 0],
      ['right', 0, 1],
      ['hazard', 1, 1],
    ] as const) {
      await page.evaluate((s) => window.simulator!.change({ signal: s }), signal);
      await expect(left).toHaveCount(l);
      await expect(right).toHaveCount(r);
      await expect(left.or(right)).toHaveCount(0); // The dark half of the blink.
      await expect(left.or(right)).toHaveCount(l + r);
      await page.evaluate(() => window.simulator!.change({ signal: 'off' }));
      await expect(left.or(right)).toHaveCount(0, { timeout: 150 });
    }
  });
});
