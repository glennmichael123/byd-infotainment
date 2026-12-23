import { expect, test, type Page } from '@playwright/test';
import { open, without3D } from './open.ts';

test.beforeEach(({ page }) => without3D(page));

const SIZES = [
  [1920, 1080],
  [1920, 960],
  [1920, 1200],
  [1280, 640],
  [2560, 1300],
  // Split screen: a third, half and two thirds.
  [640, 990],
  [960, 990],
  [1280, 990],
] as const;

/** The box of every part that shows, in real pixels. */
const boxes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main > div:last-of-type > *')]
      .filter((e) => getComputedStyle(e).visibility === 'visible')
      .map((e) => {
        const { left, top, right, bottom } = e.getBoundingClientRect();
        return { name: e.className + ' ' + e.textContent, left, top, right, bottom };
      }),
  );

for (const [width, height] of SIZES) {
  test(`nothing is cut off or overlaps at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const screen of ['driving-day', 'slow-parking', 'parked'] as const) {
      await open(page, screen, {
        parking: { frontLeft: 'veryClose', frontRight: 'veryClose', rearLeft: 'veryClose', rearRight: 'unknown' },
        speedKmh: screen === 'driving-day' ? 110 : 2,
        brake: true,
        belt: null,
      });
      // The widest it gets: both distances showing.
      await page.getByTestId('battery').click();
      await expect(page.getByTestId('ranges')).toBeVisible();
      const all = await boxes(page);
      expect(all.length).toBeGreaterThan(5);
      for (const [i, a] of all.entries()) {
        expect(a.left, a.name).toBeGreaterThanOrEqual(0);
        expect(a.top, a.name).toBeGreaterThanOrEqual(0);
        expect(a.right, a.name).toBeLessThanOrEqual(width);
        expect(a.bottom, a.name).toBeLessThanOrEqual(height);
        for (const b of all.slice(i + 1)) {
          // The acceleration line lies on the edge of the gear strip on purpose.
          if (/^_effort/.test(a.name) && /^_strip/.test(b.name)) continue;
          const apart = a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 5 || b.bottom <= a.top + 5;
          expect(apart, `${screen}: "${a.name}" and "${b.name}"`).toBe(true);
        }
      }
    }
  });
}

test('unknown values show a dash, and nothing is made up', async ({ page }) => {
  await open(page, 'driving-day', {
    gear: null,
    speedKmh: null,
    fuelPercent: null,
    electricRangeKm: null,
    tyresPsi: { fl: 36, fr: null, rl: 35, rr: null },
  });
  await expect(page.getByTestId('speed')).toHaveText('–');
  await expect(page.getByRole('img', { name: 'Gear unknown' })).toBeVisible();
  await expect(page.getByTestId('battery')).toHaveText('–%');
  await expect(page.getByRole('region', { name: 'Tyre pressure' })).toHaveText('36Front L–Front R35Rear L–Rear R');
});

test('the speed never moves sideways', async ({ page }) => {
  await open(page, 'driving-day');
  const lefts = new Set<string>();
  for (const speedKmh of [20, 21, 41, 77, 88]) {
    await page.evaluate((s) => window.simulator!.change({ speedKmh: s }, true), speedKmh);
    await expect(page.getByTestId('speed')).toHaveText(String(speedKmh));
    lefts.add(await page.getByText('km/h').evaluate((e) => e.getBoundingClientRect().left.toFixed(2)));
  }
  expect([...lefts]).toHaveLength(1);
});

test('music: long names, paused, nothing playing, and asking for access only when parked', async ({ page }) => {
  await open(page, 'driving-day', {
    music: {
      access: true,
      track: { title: 'A very long title '.repeat(9), artist: 'Someone '.repeat(20), playing: true },
    },
  });
  const card = page.getByRole('region', { name: 'Now playing' });
  expect((await card.boundingBox())!.width).toBe(600);
  for (const name of ['Previous', 'Pause', 'Next']) {
    const box = (await card.getByRole('button', { name }).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(72);
  }
  await card.getByRole('button', { name: 'Pause' }).click();
  await expect(card.getByRole('button', { name: 'Play' })).toBeVisible();

  await page.evaluate(() => window.simulator!.change({ music: { access: true, track: null } }));
  await expect(card).toHaveCount(0);

  const allow = page.getByRole('button', { name: 'Allow music access' });
  await page.evaluate(() => window.simulator!.change({ music: { access: false } }));
  await expect(card).toHaveCount(0);
  await expect(allow).toHaveCount(0);
  await page.evaluate(() => window.simulator!.change({ gear: 'P', speedKmh: 0 }));
  await expect(allow).toBeVisible();
});

test('a tap on the battery shows both distances, and they hide after 5 seconds', async ({ page }) => {
  await page.clock.install();
  await page.goto('/?screen=driving-day');
  const battery = page.getByTestId('battery');
  const ranges = page.getByTestId('ranges');
  await expect(battery).toHaveText('76%');
  await expect(ranges).toHaveCount(0);

  await battery.click();
  await expect(ranges).toHaveText('68 km•610 km');
  await page.clock.runFor(4500);
  await expect(ranges).toBeVisible();
  await page.clock.runFor(1000);
  await expect(ranges).toHaveCount(0);

  await battery.click();
  await page.evaluate(() => window.simulator!.change({ electricRangeKm: null }));
  await expect(ranges).toHaveText('– km•610 km');
  await battery.click();
  await expect(ranges).toHaveCount(0);
});

test('the gear strip shows below 15 km/h, and follows the gear', async ({ page }) => {
  await open(page, 'driving-day');
  const strip = page.getByTestId('strip');
  const set = (car: object) => page.evaluate((c) => window.simulator!.change(c, true), car);
  await expect(strip).toBeHidden(); // 42 km/h
  await set({ speedKmh: 14, brake: true });
  await expect(strip).toBeVisible();
  const tops: number[] = [];
  for (const gear of ['P', 'R', 'N', 'D']) {
    await set({ gear, speedKmh: 0 });
    await expect(page.getByRole('img', { name: `Gear ${gear}` })).toBeVisible();
    tops.push((await page.getByTestId('strip-car').boundingBox())!.y);
  }
  // Park, Reverse is up, Neutral is back in the middle, and Drive is down, like the real shifter.
  expect(tops.map((top) => Math.round(top - tops[0]!))).toEqual([0, -124, 0, 144]);
  await set({ speedKmh: 20 });
  await expect(strip).toBeHidden();
});

test('the headlights and the belt, and unknown is never shown as fine', async ({ page }) => {
  await open(page, 'parked');
  const set = (car: object) => page.evaluate((c) => window.simulator!.change(c, true), car);
  const lights = page.getByTestId('headlights');
  const belt = page.getByTestId('belt');
  await expect(belt).toHaveAccessibleName("Driver's belt not fastened");
  await expect(lights).toHaveAccessibleName('Headlights off');
  await set({ headlights: 'high', belt: true });
  await expect(lights).toHaveAccessibleName('High beam on');
  await expect(belt).toHaveCount(0);
  await set({ headlights: null, belt: null });
  await expect(lights).toHaveText('?');
  await expect(belt).toHaveText('?');
});

test('parking messages, day and night', async ({ page }) => {
  await open(page, 'slow-parking', { night: true });
  await expect(page.getByRole('status')).toHaveText(['Close, front left', 'Very close, front right']);
  const parking = { frontLeft: 'clear', frontRight: 'clear', rearLeft: 'close', rearRight: 'veryClose' } as const;
  await page.evaluate((p) => window.simulator!.change({ parking: p, night: false }), parking);
  await expect(page.getByRole('status')).toHaveText(['Close, rear left', 'Very close, rear right']);
  await page.evaluate((p) => window.simulator!.change({ parking: { ...p, rearLeft: 'unknown' } }), parking);
  await expect(page.getByRole('status')).toHaveText(['Very close, rear right', 'Some parking sensors unavailable']);
  await page.evaluate(() => window.simulator!.change({ parking: null }));
  await expect(page.getByRole('status')).toHaveText(['Parking sensor data unavailable']);
});

test('without WebGL 2 there is a plain message and everything else still shows', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type === 'webgl2' ? null : (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof real;
  });
  await open(page, 'slow-parking');
  await expect(page.getByText("The 3D car can't be shown on this screen.")).toBeVisible();
  await expect(page.getByTestId('speed')).toHaveText('3');
  await expect(page.getByTestId('battery')).toHaveText('76%');
  await expect(page.getByRole('status')).toHaveCount(2);
});
