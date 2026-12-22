import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative paths, so the files load from inside the Android app.
  base: './',
  build: {
    // The car is expected to run Android 10 with an old WebView. Chrome 74 is the
    // floor until the car shows its real version (issues 3 and 7).
    target: 'chrome74',
  },
});
