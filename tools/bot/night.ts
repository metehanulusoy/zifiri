import { TICKS, type Difficulty } from '../../src/data/game.ts';
import { SPECIAL, ZOMBIES, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { CAUSE_KIND, Ev } from '../../src/sim/bus.ts';
import { createState, openSim } from '../../src/sim/create.ts';
import { step, SYSTEMS } from '../../src/sim/index.ts';
import { setEdgeKind, TILES } from '../../src/sim/gridmap.ts';
import { equip } from '../../src/sim/kit.ts';
import { siteMiddle, tileReason } from '../../src/sim/economy/site.ts';
import { setUp } from '../../src/sim/economy/works.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { ZFlag } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { Edge, MAP, TILE, type World } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';
import { Bot } from './brain.ts';
import { GRADE, type Level, type LightHabit } from './skill.ts';

export interface Task {
  seed: number;
  /** First and last night. */
  from: number;
  to: number;
  difficulty: Difficulty;
  level: Level;
  habit: LightHabit;
  /** Every night on its own instead of one after the other until the first death. */
  each: boolean;
  /** Multiplies the budget of the whole story, for finding the right size. */
  scale: number;
  /** Most zombies at once: 300 on a computer, 120 on a phone. */
  crowd?: number;
}

export interface NightResult {
  day: number;
  alive: boolean;
  hp: number;
  /** Who struck last, as an index into ZOMBIE_KINDS, -1 for anything else. */
  cause: number;
  /** Health lost to every kind. */
  harm: number[];
  seconds: number;
  /** Budget of the waves that were announced. */
  spent: number;
  /** Zombies killed, by the numbers of By. */
  kills: number[];
  shots: number;
  walls: number;
}

/** The night needs no animals, no quests and no visitors. */
const IDLE = new Set(['animals', 'nature', 'happenings', 'quest', 'vehicle', 'loot', 'craft', 'achievements']);
export const NIGHT_SYSTEMS: readonly System[] = SYSTEMS.filter(q => !IDLE.has(q.name));

let town: { seed: number; world: World } | null = null;

function freshTown(seed: number): World {
  if (town?.seed !== seed) town = { seed, world: generateTown(seed) };
  return structuredClone(town.world);
}

/** Five torches and five fires around the house instead of electricity. */
function onlyFire(sim: Sim): void {
  const { s } = sim;
  for (const st of s.structures) if (st?.kind === 'projector' || st?.kind === 'generator') st.on = false;
  for (let k = 0; k < 10; k++) {
    const kind = k < 5 ? 'torchStand' : 'campfire';
    const a = (k / 10) * Math.PI * 2;
    for (let r = 100; r < 220; r += 8) {
      const x = Math.floor((s.base.x + Math.cos(a) * r) / 16);
      const y = Math.floor((s.base.y + Math.sin(a) * r) / 16);
      if (sim.world.building[y * MAP + x] !== 0 || tileReason(sim, kind, x, y) !== '') continue;
      const at = siteMiddle(kind, x, y, 0);
      if ((at.x - s.base.x) ** 2 + (at.y - s.base.y) ** 2 > 380 ** 2) continue;
      setUp(sim, kind, x, y, 0, { fuel: 400 });
      break;
    }
  }
}

/** Whoever defends a house leaves the doors between its rooms open. */
function openInside(sim: Sim): void {
  const { world: w, s } = sim;
  const at = (tx: number, ty: number): number => w.building[ty * MAP + tx];
  const id = at(Math.floor(s.base.x / TILE), Math.floor(s.base.y / TILE));
  const b = w.buildings.find(q => q.id === id);
  if (!b) return;
  for (let y = b.y; y < b.y + b.l; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      const t = y * MAP + x;
      if (at(x, y - 1) === id && w.edgeN[t] === Edge.Door) setEdgeKind(sim, t, Edge.DoorOpen);
      if (at(x - 1, y) === id && w.edgeW[t] === Edge.Door) setEdgeKind(sim, TILES + t, Edge.DoorOpen);
    }
}

/** The base as it stands on that evening, with the bot inside. */
export function openNight(task: Task, day: number): { sim: Sim; bot: Bot } {
  const { difficulty, crowd: cap } = task;
  const s = createState({ seed: task.seed * 131 + day, mode: 'story', difficulty, day, cap });
  const sim = openSim(s, freshTown(task.seed), NIGHT_SYSTEMS, true);
  // The town has filled up as in any other game. From here on only the horde is counted.
  s.custom.count = task.scale;
  equip(sim, day, GRADE[task.level]);
  openInside(sim);
  if (task.habit === 'torch') onlyFire(sim);
  s.t = NIGHT_START - 46 * TICKS;
  // The minute in which a beginner is spared is long over when the first night comes.
  s.tick = SPECIAL.mercyTime * TICKS;
  return { sim, bot: new Bot(sim, task.level, task.habit, task.seed * 977 + day) };
}

function playNight(task: Task, day: number): NightResult {
  const { sim, bot } = openNight(task, day);
  const { s } = sim;
  const { player: p } = s;
  const out: NightResult = {
    day,
    alive: true,
    hp: 0,
    cause: -1,
    harm: ZOMBIE_KINDS.map(() => 0),
    seconds: 0,
    spent: 0,
    kills: [0, 0, 0, 0, 0, 0, 0],
    shots: 0,
    walls: 0,
  };
  let ticks = 0;
  let warns = 0;
  let clear = 0;
  for (; ticks < (46 + 300) * TICKS; ticks++) {
    sim.input = bot.think();
    step(sim, NIGHT_SYSTEMS);
    const { bus } = sim;
    for (let e = 0; e < bus.n; e++) {
      const t = bus.type[e];
      if (t === Ev.Killed) out.kills[bus.c(e)]++;
      else if (t === Ev.Shot) out.shots++;
      else if (t === Ev.StructureBroken) out.walls++;
      else if (t === Ev.Hurt) {
        out.cause = Math.floor(bus.c(e) / CAUSE_KIND) - 1;
        if (out.cause >= 0) out.harm[out.cause] += bus.a(e);
      }
    }
    bus.clear();
    const { night, zombies: z } = s;
    if (night.warned > warns) {
      warns = night.warned;
      out.spent += night.waves[warns - 1].budget;
    }
    if (p.mode === 'dead' || p.hp <= 0) {
      out.alive = false;
      break;
    }
    // The next morning, or the end of the story on the last night.
    if (s.day !== day || s.over !== '') break;
    if (ticks % TICKS !== 0 || night.waves.length === 0) continue;
    if (night.queue.length > 0 || night.waves.some(w => w.state !== 2)) {
      clear = 0;
      continue;
    }
    // With the last wave dead the rest of the night is sleep.
    let left = 0;
    for (let i = 0; i < z.n; i++)
      if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Wave) !== 0) left += ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].cost;
    clear = left === 0 ? clear + 1 : 0;
    if (clear > 2) break;
  }
  out.hp = Math.max(0, p.hp);
  out.seconds = ticks / TICKS;
  return out;
}

export function play(task: Task): NightResult[] {
  const out: NightResult[] = [];
  for (let day = task.from; day <= task.to; day++) {
    const r = playNight(task, day);
    out.push(r);
    if (!r.alive && !task.each) break;
  }
  return out;
}
