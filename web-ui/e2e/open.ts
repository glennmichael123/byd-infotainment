import type { Page } from '@playwright/test';
import type { PresetName, SimCar } from '../src/sim/simulator.ts';

/** Leaves out the 3D, for tests about everything else. It is far slower to draw than the rest. */
export const without3D = (page: Page) =>
  page.route('**/scene/CarView.tsx*', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `import { carStatus } from '/src/scene/status.ts';
        carStatus.set({ state: 'ready' });
        export default () => null;`,
    }),
  );

/** Opens a screen with the clock fixed and the development panel hidden. */
export async function open(page: Page, screen: PresetName, car?: Partial<SimCar>) {
  await page.clock.setFixedTime(
    new Date(2026, 11, 22, screen === 'driving-night' ? 18 : 14, screen === 'driving-night' ? 42 : 10),
  );
  await page.goto(`/?screen=${screen}`);
  await page.waitForFunction(() => window.simulator);
  await page.addStyleTag({ content: '[data-testid=simulator] { display: none }' });
  await page.getByTestId('loading').waitFor({ state: 'detached' });
  if (car) await page.evaluate((part) => window.simulator!.change(part, true), car);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}
