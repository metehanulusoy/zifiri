import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import type { Difficulty } from '../src/data/game.ts';
import { playAll } from './bot/crew.ts';
import type { Level, LightHabit } from './bot/skill.ts';
import type { NightResult, Task } from './bot/night.ts';

const HELP = `Plays the seven games by which the brief judges the balance and prints them as tables for docs/DENGE.md.
Ends with an error when a goal is missed.

  node tools/goals.ts --runs 200 --workers 8 [--only 1,3] [--crowd 120]

--crowd is the most zombies at once: 300 on a computer, 120 on a phone.`;

const { values: v } = parseArgs({
  options: {
    runs: { type: 'string', default: '200' },
    workers: { type: 'string', default: String(availableParallelism()) },
    only: { type: 'string', default: '' },
    crowd: { type: 'string', default: '300' },
    help: { type: 'boolean', default: false },
  },
});
if (v.help) {
  console.log(HELP);
  process.exit(0);
}

const DAYS = 10;
/** Points by which a light that is never put out has to do worse than one that is. */
const PRICE = 10;

interface Goal {
  name: string;
  level: Level;
  habit: LightHabit;
  difficulty: Difficulty;
  /** Percent of the games that may be won, from and to. Without it the line is compared with line 2. */
  range?: readonly [number, number];
}

const GOALS: readonly Goal[] = [
  { name: 'Usta', level: 'expert', habit: 'timed', difficulty: 'normal', range: [80, 95] },
  { name: 'Ortalama', level: 'average', habit: 'timed', difficulty: 'normal', range: [50, 70] },
  { name: 'Acemi', level: 'novice', habit: 'on', difficulty: 'normal', range: [10, 25] },
  { name: 'Ortalama, hiç ışık yakmadan', level: 'average', habit: 'off', difficulty: 'normal', range: [0, 5] },
  { name: 'Ortalama, yalnız ateşle', level: 'average', habit: 'torch', difficulty: 'normal', range: [0, 20] },
  { name: 'Ortalama, ışığı hiç söndürmeden', level: 'average', habit: 'on', difficulty: 'normal' },
  { name: 'Acemi', level: 'novice', habit: 'on', difficulty: 'easy', range: [75, 100] },
];
const NAMES: Partial<Record<Difficulty, string>> = { normal: 'Normal', easy: 'Kolay' };
const TIMED = 1;

const runs = Number(v.runs);
const chosen = v.only ? v.only.split(',').map(n => GOALS[Number(n) - 1]) : GOALS;
if (chosen.some(g => !g)) throw new Error(`--only takes numbers from 1 to ${GOALS.length}`);

const tasks: Task[] = chosen.flatMap(g =>
  Array.from({ length: runs }, (_, i) => ({
    seed: i + 1,
    from: 1,
    to: DAYS,
    difficulty: g.difficulty,
    level: g.level,
    habit: g.habit,
    each: false,
    scale: 1,
    crowd: Number(v.crowd),
  })),
);
const started = performance.now();
const results = await playAll(tasks, Number(v.workers));

const share = (n: number, of: number): number => (of === 0 ? 0 : (n / of) * 100);
/** How far the true share may lie from the measured one, in 95 of 100 measurements. */
const doubt = (p: number, n: number): number => 196 * Math.sqrt(((p / 100) * (1 - p / 100)) / n);
const whole = (r: NightResult[]): boolean => r.length === DAYS && r.every(q => q.alive);

const lines = chosen.map((goal, k) => {
  const mine = results.slice(k * runs, (k + 1) * runs);
  const nights = Array.from({ length: DAYS }, (_, d) => {
    const played = mine.map(r => r[d]).filter(Boolean);
    return { played: played.length, share: share(played.filter(q => q.alive).length, played.length) };
  });
  return { goal, won: share(mine.filter(whole).length, runs), nights };
});

const timed = lines.find(l => l.goal === GOALS[TIMED]);
let missed = 0;
const verdict = (fine: boolean): string => {
  if (!fine) missed++;
  return fine ? 'tutuyor' : '**tutmuyor**';
};

console.log(`${runs} oyun, on gece üst üste\n`);
console.log('| Bot | Zorluk | Hedef | Sonuç | |\n| --- | --- | --- | --- | --- |');
for (const { goal, won } of lines) {
  const result = `yüzde ${Math.round(won)} (± ${Math.round(doubt(won, runs))})`;
  const row = (aim: string, end: string): void =>
    console.log(`| ${goal.name} | ${NAMES[goal.difficulty]} | ${aim} | ${result} | ${end} |`);
  if (goal.range) {
    const [low, high] = goal.range;
    const aim = low === 0 ? `yüzde ${high} altı` : high === 100 ? `yüzde ${low} üstü` : `yüzde ${low}–${high}`;
    row(aim, verdict(won >= low && won <= high));
  } else if (timed) row(`yüzde ${Math.round(timed.won) - PRICE} altı`, verdict(won <= timed.won - PRICE));
  else row(`zamanında yakandan ${PRICE} puan düşük`, 'karşılaştırılmadı');
}

console.log('\nGece gece geçenlerin oranı, o geceye varan oyunlar içinde:\n');
console.log(
  `| Bot | ${Array.from({ length: DAYS }, (_, d) => d + 1).join(' | ')} |\n|${' --- |'.repeat(DAYS + 1)}`,
);
for (const { goal, nights } of lines)
  console.log(
    `| ${goal.name}, ${NAMES[goal.difficulty]} | ${nights.map(n => (n.played === 0 ? '–' : Math.round(n.share))).join(' | ')} |`,
  );

if (timed) {
  const [ninth, last] = timed.nights.slice(-2);
  const fine = last.share <= ninth.share;
  const tenth = (n: number): string => n.toFixed(1).replace('.', ',');
  console.log(
    `\nOrtalama botta 10. gece yüzde ${tenth(last.share)}, 9. gece yüzde ${tenth(ninth.share)}: ${verdict(fine)}`,
  );
}
console.error(`${Math.round((performance.now() - started) / 1000)} s`);
process.exit(missed > 0 ? 1 : 0);
