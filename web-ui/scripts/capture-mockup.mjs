// Saves a 1920 x 1080 picture of each mockup screen to design/screens.
// Run with: npm run capture-mockup (uses the Google Chrome already on this computer).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const design = fileURLToPath(new URL('../../design/', import.meta.url));
const names = ['driving-day', 'driving-night', 'signalling-left', 'slow-parking', 'parked'];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary' };

const server = createServer(async (req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname);
  try {
    const body = await readFile(join(design, 'mockup', path === '/' ? 'index.html' : path));
    res.setHeader('Content-Type', types[extname(path) || '.html'] ?? 'application/octet-stream');
    res.end(body);
  } catch {
    res.statusCode = 404;
    res.end();
  }
}).listen(0, '127.0.0.1');
await new Promise((done) => server.once('listening', done));

const browser = await chromium.launch({ channel: 'chrome' });
try {
  // With "reduce motion" on, the mockup jumps straight to each finished screen and holds still.
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.addStyleTag({
    content: `#ctl,#credit{display:none!important} main{padding:0!important;display:block!important}
      #stage{width:1920px!important;height:1080px!important;border-radius:0!important}`,
  });
  await page.waitForSelector('#load.done', { state: 'attached', timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  for (const [i, name] of names.entries()) {
    await page.evaluate((id) => document.getElementById(id).click(), `s${i}`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(design, 'screens', `${name}.png`) });
    console.log(name);
  }
} finally {
  await browser.close();
  server.close();
}
