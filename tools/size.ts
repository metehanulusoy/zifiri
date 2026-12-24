/**
 * Fails when the finished game has grown too large for a quick start on a phone.
 *   node tools/size.ts [folder]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const KB = 1024;
/** The whole folder as it lies on the server, and all scripts together as they travel. */
const LIMIT = { folder: 5 * KB * KB, scripts: 500 * KB } as const;

const dir = process.argv[2] ?? 'dist';
const files = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter(d => d.isFile())
  .map(d => {
    const file = join(d.parentPath, d.name);
    const data = readFileSync(file);
    return { name: relative(dir, file), size: data.length, sent: gzipSync(data, { level: 9 }).length };
  })
  .sort((a, b) => b.size - a.size);

const kb = (n: number): string => `${(n / KB).toFixed(1)} KB`;
for (const f of files)
  console.log(`${f.name.padEnd(36)} ${kb(f.size).padStart(10)}  gzip ${kb(f.sent).padStart(9)}`);

const sum = {
  folder: files.reduce((n, f) => n + f.size, 0),
  scripts: files.filter(f => f.name.endsWith('.js')).reduce((n, f) => n + f.sent, 0),
};
let failed = files.length === 0;
if (failed) console.error(`${dir} is empty`);
for (const key of ['folder', 'scripts'] as const) {
  const share = Math.round((sum[key] / LIMIT[key]) * 100);
  const line = `${key.padEnd(8)} ${kb(sum[key])} of ${kb(LIMIT[key])}, ${share} %`;
  if (sum[key] <= LIMIT[key]) console.log(line);
  else {
    console.error(`${line}: too large`);
    failed = true;
  }
}
if (failed) process.exitCode = 1;
