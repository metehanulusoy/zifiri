import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { Worker } from 'node:worker_threads';
import type { Difficulty } from '../src/data/game.ts';
import { ZOMBIE_KINDS } from '../src/data/zombies.ts';
import type { Level, LightHabit } from './bot/skill.ts';
import type { NightResult, Task } from './bot/night.ts';

const HELP = `Plays the nights of the story without drawing them and counts who lives.

  npm run sim -- --days 10 --runs 200 --difficulty normal

  --days        nights of one game (10)
  --runs        games per line (40)
  --difficulty  novice | easy | normal | hard | nightmare (normal)
  --skill       novice | average | expert, several with commas (average)
  --light       timed | on | off | torch, several with commas (timed)
  --from        first night to play (1)
  --each        every night on its own, not only up to the first death
  --scale       multiplies the budget of every night (1)
  --workers     processor cores to use`;

const { values: v } = parseArgs({
  options: {
    days: { type: 'string', default: '10' },
    runs: { type: 'string', default: '40' },
    difficulty: { type: 'string', default: 'normal' },
    skill: { type: 'string', default: 'average' },
    light: { type: 'string', default: 'timed' },
    from: { type: 'string', default: '1' },
    each: { type: 'boolean', default: false },
    scale: { type: 'string', default: '1' },
    workers: { type: 'string', default: String(availableParallelism()) },
    help: { type: 'boolean', default: false },
  },
});
if (v.help) {
  console.log(HELP);
  process.exit(0);
}

const from = Number(v.from);
const days = Number(v.days) - from + 1;
const runs = Number(v.runs);

/** Hands the tasks to the workers one by one, so no core waits for a long game at the end. */
function playAll(tasks: Task[]): Promise<NightResult[][]> {
  const out: NightResult[][] = new Array(tasks.length);
  let next = 0;
  let open = 0;
  return new Promise((resolve, reject) => {
    for (let k = 0; k < Math.min(Number(v.workers), tasks.length); k++) {
      const worker = new Worker(new URL('./bot/worker.ts', import.meta.url));
      let current = -1;
      const feed = (): void => {
        if (next === tasks.length) {
          void worker.terminate();
          if (open === 0) resolve(out);
          return;
        }
        current = next++;
        open++;
        worker.postMessage(tasks[current]);
      };
      worker.on('message', (r: NightResult[]) => {
        out[current] = r;
        open--;
        feed();
      });
      worker.on('error', reject);
      feed();
    }
  });
}

/** In the order of By. */
const KILLERS = ['player', 'guard', 'turret', 'wire', 'fire', 'blast'];

const percent = (n: number, of: number): string =>
  of === 0 ? '  - ' : `${Math.round((n / of) * 100)}%`.padStart(4);

const lines = v.skill.split(',').flatMap(level => v.light.split(',').map(habit => ({ level, habit })));
const tasks: Task[] = lines.flatMap(({ level, habit }) =>
  Array.from({ length: runs }, (_, i) => ({
    seed: i + 1,
    from,
    to: from + days - 1,
    difficulty: v.difficulty as Difficulty,
    level: level as Level,
    habit: habit as LightHabit,
    each: v.each,
    scale: Number(v.scale),
  })),
);

const started = performance.now();
const results = await playAll(tasks);
console.log(
  `${runs} games of ${days} nights, ${v.difficulty}, budget x${v.scale}${v.each ? ', every night on its own' : ''}`,
);
console.log(
  `${''.padEnd(16)}${Array.from({ length: days }, (_, d) => String(from + d).padStart(6)).join('')}   all`,
);
lines.forEach(({ level, habit }, k) => {
  const mine = results.slice(k * runs, (k + 1) * runs);
  const nights = Array.from({ length: days }, (_, d) => mine.map(r => r[d]).filter(Boolean));
  const alive = nights.map(n => n.filter(q => q.alive).length);
  // Nights played one by one multiply to the chance of a whole game.
  const whole = v.each
    ? `${Math.round(alive.reduce((a, n) => (a * n) / runs, 1) * 100)}%`.padStart(4)
    : percent(mine.filter(r => r.length === days && r.every(q => q.alive)).length, runs);
  console.log(
    `${`${level} ${habit}`.padEnd(16)}${alive.map((n, d) => `  ${percent(n, nights[d].length)}`).join('')}  ${whole}`,
  );
  const mean = (f: (q: NightResult) => number): string =>
    nights
      .map(n => (n.length === 0 ? '-' : String(Math.round(n.reduce((a, q) => a + f(q), 0) / n.length))).padStart(6))
      .join('');
  console.log(`${'  health'.padEnd(16)}${mean(q => q.hp)}`);
  console.log(`${'  shots'.padEnd(16)}${mean(q => q.shots)}`);
  KILLERS.forEach((name, i) => console.log(`${`  by ${name}`.padEnd(16)}${mean(q => q.kills[i])}`));
  console.log(`${'  walls lost'.padEnd(16)}${mean(q => q.walls)}`);
  console.log(`${'  budget met'.padEnd(16)}${mean(q => q.spent)}`);
  const lost = nights.map(n => ZOMBIE_KINDS.map((_, i) => n.reduce((a, q) => a + q.harm[i], 0)));
  for (const rank of [0, 1, 2])
    console.log(
      `${(rank === 0 ? '  hurt most by' : '').padEnd(16)}${lost
        .map(l => {
          const best = l.map((h, i) => [h, i]).sort((a, b) => b[0] - a[0])[rank];
          return best[0] === 0 ? '     -' : ZOMBIE_KINDS[best[1]].slice(0, 5).padStart(6);
        })
        .join('')}`,
    );
});
console.log(`${Math.round((performance.now() - started) / 1000)} s`);
