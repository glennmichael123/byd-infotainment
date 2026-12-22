import type { Page } from '@playwright/test';
import type { PresetName, SimCar } from '../src/sim/simulator.ts';

/** Opens a screen with the clock fixed and the development panel hidden. */
export async function open(page: Page, screen: PresetName, car?: Partial<SimCar>) {
  await page.clock.setFixedTime(
    new Date(2026, 11, 22, screen === 'driving-night' ? 18 : 14, screen === 'driving-night' ? 42 : 10),
  );
  await page.goto(`/?screen=${screen}`);
  await page.getByTestId('simulator').waitFor();
  await page.addStyleTag({ content: '[data-testid=simulator] { display: none }' });
  await page.getByTestId('loading').waitFor({ state: 'detached' });
  if (car) await page.evaluate((part) => window.simulator!.change(part, true), car);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
}
