import { defineConfig } from '@playwright/test';

const url = 'http://localhost:5199';

// The development server, because the production build has no simulator. One that is
// already running is used as it is.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  snapshotPathTemplate: '{testDir}/approved/{platform}/{arg}{ext}',
  // Small differences are fine. A label moved by a few pixels is not.
  expect: { toHaveScreenshot: { maxDiffPixels: 150 } },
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
