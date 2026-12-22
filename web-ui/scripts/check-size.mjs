// Fails if the built web app grows past its limits. Run after `npm run build`.
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

/** In KB. Code is counted compressed, because that is close to what the browser has to read. */
const LIMITS = { '.js': 350, '.glb': 1100, everything: 2600 };

const dist = new URL('../dist/', import.meta.url).pathname;
const used = { '.js': 0, '.glb': 0, everything: 0 };
for (const file of await readdir(dist, { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue;
  const body = await readFile(join(file.parentPath, file.name));
  const type = extname(file.name);
  used.everything += body.length / 1024;
  if (type in used) used[type] += (type === '.js' ? gzipSync(body).length : body.length) / 1024;
}
for (const [what, limit] of Object.entries(LIMITS)) {
  const over = used[what] > limit;
  console.log(`${over ? 'TOO BIG' : 'ok     '} ${what}: ${used[what].toFixed(0)} KB of ${limit} KB`);
  if (over) process.exitCode = 1;
}
