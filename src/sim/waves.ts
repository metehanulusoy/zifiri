import { angleDiff, clamp, datan2, dcos, dsin, ipow, PI, TAU } from '../core/dmath.ts';
import { DIFFICULTY } from '../data/game.ts';
import { ENDLESS, GIANT_WAVES, NIGHTS, WAVES } from '../data/nights.ts';
import { HEAT } from '../data/player.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import { TILE } from '../world/grid.ts';
import { Ev } from './bus.ts';
import { FAR } from './flow.ts';
import { glareFactor } from './glare.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import { countAlive, hidden, spawnZombie } from './spawn.ts';
import { createNight, ZFlag, ZState, type GameState, type Wave } from './state.ts';
import { DT, isFinal, isNight, isRed, nightLength, NIGHT_START, Part } from './time.ts';

const KINDS = ZOMBIE_KINDS.length;
const SHEPHERD = ZOMBIE_KINDS.indexOf('shepherd');
const GIANT = ZOMBIE_KINDS.indexOf('giant');

/** Seconds since nightfall. */
export const nightTime = (s: GameState): number => (s.t - NIGHT_START) * DT;

/** What the horde may spend on a night before light and noise are counted. */
export function nightBudget(s: GameState): number {
  const { day } = s;
  let v: number;
  if (day <= NIGHTS.length) v = NIGHTS[day - 1].budget;
  else {
    v = ENDLESS.redBase * ipow(ENDLESS.grow, day - NIGHTS.length);
    if (!isRed(day)) v *= ENDLESS.calmShare;
  }
  return Math.min(ENDLESS.most, v * DIFFICULTY[s.difficulty].budget * s.custom.count);
}

export function isBig(s: GameState): boolean {
  return isRed(s.day) || isFinal(s);
}

/** Heat in the base's surroundings, 0..100, and how loud each of the eight sides is. */
function loudness(s: GameState): { near: number; side: number } {
  const sides = new Array<number>(8).fill(0);
  let near = 0;
  for (let c = 0; c < s.heat.length; c++) {
    const h = s.heat[c];
    if (h <= 0) continue;
    const dx = ((c % HEAT.cells) + 0.5) * HEAT.cell - s.base.x;
    const dy = (Math.floor(c / HEAT.cells) + 0.5) * HEAT.cell - s.base.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < HEAT.cell) near = Math.max(near, h);
    if (d < 200 || d > HEAT.cell * 6) continue;
    sides[(Math.round(datan2(dy, dx) / (PI / 4)) + 8) % 8] += h;
  }
  let side = -1;
  for (let k = 0; k < 8; k++) if (sides[k] >= WAVES.loudAt && (side < 0 || sides[k] > sides[side])) side = k;
  return { near, side };
}

/** Is there ground from which the base can be reached in this direction? */
function wayPoint(sim: Sim, cx: number, cy: number, angle: number): { x: number; y: number } | null {
  const { wave } = sim.rng;
  for (let tries = 0; tries < 26; tries++) {
    const a = angle + wave.range(-0.05, 0.05) * tries;
    const d = wave.range(WAVES.near, WAVES.far);
    const x = cx + dcos(a) * d;
    const y = cy + dsin(a) * d;
    if (!hidden(sim, x, y)) continue;
    if (sim.flow.base.at(Math.floor(x / TILE), Math.floor(y / TILE)) !== FAR) return { x, y };
  }
  return null;
}

/** Decides at dusk when the waves come and from where. */
export function planNight(sim: Sim): void {
  const { s, rng } = sim;
  const big = isBig(s);
  const plan = big ? WAVES.red : WAVES.normal;
  const stretch = nightLength(s) / nightLength({ ...s, custom: { ...s.custom, night: 1 } });
  const { side } = loudness(s);
  const turn = rng.wave.range(0, TAU);
  const sides = [0, 1, 2, 3, 4].map(k => angleDiff(0, turn + (k * TAU) / 5));
  s.night = createNight();
  s.night.waves = plan.shares.map((share, k) => {
    const ways = rng.wave.shuffle([...sides]).slice(0, plan.ways);
    if (side >= 0 && k < 2) ways[0] = (side * PI) / 4;
    return { at: (WAVES.first + k * plan.gap) * stretch, budget: share / 100, ways, state: 0 as const };
  });
}

/** May the wave that is `left` waves before the last one of the night bring a giant? */
const giantsAllowed = (day: number, left: number): boolean =>
  left < GIANT_WAVES[Math.min(day, GIANT_WAVES.length) - 1];

/**
 * Turns a budget into kinds, drawn by weight. What is left over goes to the next wave.
 * `last` counts the waves still to come after this one: the final wave always shows what is new that night.
 */
export function shop(sim: Sim, budget: number, last = 0): { kinds: number[]; left: number } {
  const { s, rng } = sim;
  const kinds: number[] = [];
  const weights = ZOMBIE_KINDS.map(k => (ZOMBIES[k].firstDay <= s.day ? ZOMBIES[k].weight : 0));
  let left = budget;
  const buy = (k: number): boolean => {
    const { cost } = ZOMBIES[ZOMBIE_KINDS[k]];
    if (cost > left) return false;
    left -= cost;
    kinds.push(k);
    if (k === GIANT) weights[k] = 0;
    return true;
  };
  if (!giantsAllowed(s.day, last)) weights[GIANT] = 0;
  if (last === 0)
    for (let k = 0; k < KINDS; k++) if (weights[k] > 0 && ZOMBIES[ZOMBIE_KINDS[k]].firstDay === s.day) buy(k);
  for (let misses = 0; misses < 8 && left >= ZOMBIES.walker.cost;) if (!buy(rng.wave.weighted(weights))) misses++;
  return { kinds, left };
}

function warn(sim: Sim, k: number): void {
  const { s, rng } = sim;
  const { night, base } = s;
  const w = night.waves[k];
  w.state = 1;
  night.warned = k + 1;
  const { near } = loudness(s);
  const share = w.budget * nightBudget(s) * glareFactor(s) * (1 + (WAVES.heatShare * near) / HEAT.full);
  base.trace = 0;
  base.traceT = 0;
  const bought = shop(sim, share + night.carry, night.waves.length - 1 - k);
  night.carry = bought.left;
  if (isFinal(s) && k === WAVES.bossWave - 1) bought.kinds.push(SHEPHERD);
  rng.wave.shuffle(bought.kinds);
  for (const kind of bought.kinds) night.queue.push(kind + rng.wave.int(w.ways.length) * KINDS);
  w.budget = share;
  for (const a of w.ways) {
    const x = base.x + dcos(a) * WAVES.near;
    const y = base.y + dsin(a) * WAVES.near;
    sim.bus.emit(Ev.WaveWarn, x, y, a, k + 1, night.waves.length);
    sim.bus.emit(Ev.Birds, x, y);
  }
}

/** The horde follows whoever is out at night; on the last night it only wants the player. */
function centre(sim: Sim): { x: number; y: number; hunt: boolean } {
  const { s, rng } = sim;
  const { player: p, base } = s;
  const away = (p.x - base.x) ** 2 + (p.y - base.y) ** 2 > WAVES.awayAt * WAVES.awayAt;
  const hunt = away && p.mode !== 'dead' && (isFinal(s) || rng.wave.chance(WAVES.hunters));
  return hunt ? { x: p.x, y: p.y, hunt } : { x: base.x, y: base.y, hunt };
}

function send(sim: Sim, code: number): boolean {
  const { s, rng } = sim;
  const w = s.night.waves[s.night.warned - 1];
  const kind = code % KINDS;
  const angle = w.ways[Math.floor(code / KINDS) % w.ways.length];
  const c = centre(sim);
  const at = wayPoint(sim, c.x, c.y, angle);
  if (!at) return false;
  const waiting = w.state === 1 && !c.hunt;
  const flags = ZFlag.Wave | (waiting ? ZFlag.Gathering : 0) | (c.hunt ? ZFlag.Hunter : 0);
  const i = spawnZombie(sim, at.x, at.y, ZOMBIE_KINDS[kind], ZState.Wander, flags);
  if (i < 0) return false;
  const { zombies: z } = s;
  z.tx[i] = c.x + dcos(angle) * WAVES.gather + rng.wave.range(-50, 50);
  z.ty[i] = c.y + dsin(angle) * WAVES.gather + rng.wave.range(-50, 50);
  s.night.spawned++;
  if (kind === SHEPHERD) say(sim, 'say.shepherd');
  return true;
}

function start(sim: Sim, k: number): void {
  const { s } = sim;
  const { zombies: z, night } = s;
  const w = night.waves[k];
  w.state = 2;
  for (let i = 0; i < z.n; i++) z.flags[i] &= ~ZFlag.Gathering;
  sim.bus.emit(Ev.WaveStart, s.base.x, s.base.y, w.ways[0], k + 1, night.waves.length);
}

function empty(sim: Sim): void {
  const { s } = sim;
  const { queue } = s.night;
  let room = s.cap - countAlive(sim);
  for (let k = 0; k < WAVES.perTick && queue.length > 0 && room > 0; k++) {
    const code = queue.shift()!;
    if (send(sim, code)) room--;
    // No hidden place this time: back to the end of the line.
    else queue.push(code);
  }
}

/** Counts what is left of the horde, and lets time run when nothing is left to fear. */
function tidy(sim: Sim): void {
  const { s } = sim;
  const { zombies: z, night, player: p } = s;
  let left = night.queue.length;
  let near = false;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    if ((z.flags[i] & ZFlag.Wave) !== 0) left++;
    const d2 = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (d2 < 340 * 340 && (z.state[i] === ZState.Chase || z.state[i] === ZState.Attack)) near = true;
  }
  night.left = left;
  night.calm = !near && left === 0 && night.waves.length > 0 && night.waves.every(w => w.state === 2);
}

function byNight(sim: Sim): void {
  const { s } = sim;
  const { night, player: p, base } = s;
  if (night.waves.length === 0) planNight(sim);
  const now = nightTime(s);
  if ((p.x - base.x) ** 2 + (p.y - base.y) ** 2 < WAVES.awayAt * WAVES.awayAt && p.mode !== 'dead')
    night.home += DT;
  for (let k = 0; k < night.waves.length; k++) {
    const w = night.waves[k];
    if (w.state === 0 && now >= w.at - WAVES.warn) warn(sim, k);
    if (w.state === 1) {
      if (p.mode !== 'dead' && now >= w.at - WAVES.quiet && now < w.at - WAVES.quiet + DT)
        sim.bus.emit(Ev.Hush, base.x, base.y);
      if (now >= w.at) start(sim, k);
    }
  }
  empty(sim);
  if (s.tick % 30 === 0) tidy(sim);
}

/** At dawn the horde loses heart: who is not in a fight walks to the nearest quarter and lies down there. */
function dawn(sim: Sim): void {
  const { s, world } = sim;
  const { zombies: z, player: p, night } = s;
  const last = s.day - 1;
  const held = night.waves.length > 0 && p.mode !== 'dead';
  if (held && (night.home >= nightLength(s) * DT * WAVES.homeShare || last === NIGHTS.length))
    sim.bus.emit(Ev.NightWon, p.x, p.y, last);
  else if (held) say(sim, 'say.nightAway');
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || (z.flags[i] & ZFlag.Wave) === 0) continue;
    z.flags[i] &= ~(ZFlag.Wave | ZFlag.Hunter | ZFlag.Gathering);
    const d2 = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (d2 < WAVES.staysAt * WAVES.staysAt || z.state[i] === ZState.Attack) continue;
    let best = -1;
    let near = Infinity;
    for (const a of world.areas) {
      if (a.key === 'station' || a.key === 'lab') continue;
      const x = (a.x + a.w / 2) * TILE;
      const y = (a.y + a.l / 2) * TILE;
      const d = (z.x[i] - x) ** 2 + (z.y[i] - y) ** 2;
      if (d >= near) continue;
      near = d;
      best = a.id;
      z.tx[i] = x;
      z.ty[i] = y;
    }
    if (best < 0) continue;
    z.region[i] = best;
    z.state[i] = ZState.Wander;
    z.flags[i] |= ZFlag.Migrating;
    z.goal[i] = 0;
  }
  s.night = createNight();
}

export const waves: System = {
  name: 'waves',
  step(sim) {
    if (!sim.debug.noWaves && isNight(sim.s)) byNight(sim);
  },
  on: {
    [Ev.Phase](sim, e) {
      if (sim.debug.noWaves) return;
      const part = sim.bus.a(e);
      if (part === Part.Dawn) dawn(sim);
      if (part !== Part.Dusk) return;
      planNight(sim);
      // The first wave looks at the lights of dusk, not of the whole day.
      sim.s.base.trace = 0;
      sim.s.base.traceT = 0;
    },
    [Ev.Killed](sim, e) {
      const i = sim.bus.a(e);
      if ((sim.s.zombies.flags[i] & ZFlag.Wave) !== 0) sim.s.night.killed++;
    },
  },
};

/**
 * The wave everybody is waiting for: from eight seconds before it comes, and with somebody at the radio as soon as
 * the one before has reached the walls.
 */
export function nextWave(s: GameState): Wave | undefined {
  const { waves } = s.night;
  const warned = waves.find(w => w.state === 1);
  if (warned || !s.story.flags.radioHint) return warned;
  const next = waves.findIndex(w => w.state === 0);
  return next === 0 || waves[next - 1]?.state === 2 ? waves[next] : undefined;
}

/** Damage the rest of the night would have done, see death.ts. */
export function restOfNight(s: GameState): number {
  let v = 0;
  for (const w of s.night.waves) if (w.state === 0) v += w.budget * nightBudget(s);
  for (const code of s.night.queue) v += ZOMBIES[ZOMBIE_KINDS[code % KINDS]].cost;
  const { zombies: z } = s;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Wave) !== 0) v += ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].cost;
  return clamp(v, 0, 5000);
}
