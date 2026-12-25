import { execFileSync } from 'node:child_process';
import { it } from 'vitest';

it('builds the hundred towns that are written down', { timeout: 120_000 }, () => {
  // In a Node of its own: inside the test runner the same work takes three times as long.
  execFileSync(process.execPath, ['tools/towns.ts', '--check'], { stdio: 'pipe' });
});
