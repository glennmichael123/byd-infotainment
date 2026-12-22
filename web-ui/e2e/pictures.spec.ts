import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { open } from './open.ts';
import { PRESET_NAMES } from '../src/sim/simulator.ts';

/**
 * Compares every screen with its approved picture. Mac and Linux draw letters and 3D a little
 * differently, so the approved pictures come from the GitHub checks: run the "Approved
 * pictures" workflow and save what it makes in e2e/approved. On a Mac this is skipped, unless
 * you make your own with: npm run test:screens -- pictures --update-snapshots
 */
const approved = (name: string) =>
  test.skip(
    process.platform !== 'linux' &&
      test.info().config.updateSnapshots === 'missing' &&
      !existsSync(test.info().snapshotPath(name)),
    'Approved pictures are made on Linux',
  );

for (const screen of PRESET_NAMES)
  test(screen, async ({ page }) => {
    approved(`${screen}.png`);
    await open(page, screen);
    await expect(page).toHaveScreenshot(`${screen}.png`);
  });

test('gear strip and distances', async ({ page }) => {
  approved('gear-strip.png');
  await open(page, 'parked', { brake: true });
  await page.getByTestId('battery').click();
  await expect(page).toHaveScreenshot('gear-strip.png');
});
