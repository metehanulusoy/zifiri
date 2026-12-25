import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/game.ts';
import { ZOMBIE_KINDS } from '../src/data/zombies.ts';
import { playAll } from './bot/crew.ts';
import type { Level, LightHabit } from './bot/skill.ts';
import type { NightResult, Task } from './bot/night.ts';

const HELP = `Plays the nights of the story without drawing them and counts who lives.

  npm run sim -- --days 10 --runs 200 --difficulty normal

  --days        nights of one game (10)
  --runs        games per line (40)
  --difficulty  easy | normal | hard | nightmare (normal)
  --skill       novice | average | expert, several with commas (average)
  --light       timed | on | off | torch, several with commas (timed)
  --from        first night to play (1)
  --each        every night on its own, not only up to the first death
  --scale       multiplies the budget of every night (1)
  --crowd       most zombies at once, 120 on a phone (300)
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
    crowd: { type: 'string', default: '300' },
    workers: { type: 'string', default: String(availableParallelism()) },
    help: { type: 'boolean', default: false },
  },
});
if (v.help) {
  console.log(HELP);
  process.exit(0);
}

function number(name: 'from' | 'days' | 'runs' | 'scale' | 'crowd' | 'workers'): number {
  const n = Number(v[name]);
  if (n > 0) return n;
  console.error(`--${name} takes one number above 0, not "${v[name]}".\n\n${HELP}`);
  process.exit(1);
}

const from = number('from');
const days = number('days') - from + 1;
const runs = number('runs');
const scale = number('scale');
const crowd = number('crowd');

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
    scale,
    crowd,
  })),
);

const started = performance.now();
const results = await playAll(tasks, number('workers'));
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
