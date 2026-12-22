import { defineConfig } from '@playwright/test';

// GitHub's computers have no graphics chip, so the 3D is drawn very slowly there.
const slow = !!process.env.CI;
const url = 'http://localhost:5199';

// The development server, because the production build has no simulator. One that is
// already running is used as it is.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: slow ? 2 : 4,
  timeout: slow ? 120_000 : 30_000,
  snapshotPathTemplate: '{testDir}/approved/{platform}/{arg}{ext}',
  // Small differences are fine. A label moved by a few pixels is not.
  expect: { timeout: slow ? 30_000 : 5_000, toHaveScreenshot: { maxDiffPixels: 150 } },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: url,
    channel: 'chrome',
    viewport: { width: 1920, height: 1080 },
    // Less motion makes every screen settle at once and hold still.
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: { command: 'npx vite --port 5199 --strictPort', url, reuseExistingServer: true },
});
