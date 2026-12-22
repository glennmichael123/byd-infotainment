import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

// The oldest browser engine the screens must run on is set once, in package.json
// under "browserslist". The car is expected to run Android 10, whose WebView may be
// years old, so the floor is Chrome 74 until the car shows its real version
// (issues 3 and 7). The build target and both linters (eslint-plugin-compat and
// stylelint-no-unsupported-browser-features) all read that one value.
const floor = /^chrome >= (\d+)$/.exec(pkg.browserslist[0] ?? '');
if (!floor) throw new Error('package.json browserslist must be a single "chrome >= N" entry.');

export default defineConfig({
  plugins: [react()],
  // Relative paths, so the files load from inside the Android app.
  base: './',
  build: { target: `chrome${floor[1]}` },
});
