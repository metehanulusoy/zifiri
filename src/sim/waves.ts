import { angleDiff, clamp, datan2, dcos, dsin, ipow, PI, TAU } from '../core/dmath.ts';
import { DIFFICULTY } from '../data/game.ts';
import { ENDLESS, GIANT_WAVES, NIGHTS, WAVES } from '../data/nights.ts';
import { PACK } from '../data/pack.ts';
import { HEAT } from '../data/player.ts';
import { SPECIAL, ZOMBIES, ZOMBIE_KINDS, type ZombieKind } from '../data/zombies.ts';
import { TILE } from '../world/grid.ts';
import { inBase } from './bag.ts';
import { Ev } from './bus.ts';
import { FAR } from './flow.ts';
import { glareFactor } from './glare.ts';
import { From } from './noise.ts';
import { makeRoom, nearestQuarter } from './population.ts';
import { say } from './say.ts';
import { LANDED } from './shots.ts';
import type { Sim, System } from './sim.ts';
import { countAlive, hidden, spawnZombie } from './spawn.ts';
import { createNight, ZFlag, ZState, type GameState, type Wave } from './state.ts';
import { DT, isFinal, isNight, isRed, nightLength, NIGHT_START, Part } from './time.ts';
import { leaveTrail, packWaits, quarry, shines } from './zombie/horde.ts';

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
  const plan = isBig(s) ? WAVES.red : WAVES.normal;
  const pack = s.day === PACK.night;
  const stretch = nightLength(s) / nightLength({ ...s, custom: { ...s.custom, night: 1 } });
  const { side } = loudness(s);
  const turn = rng.wave.range(0, TAU);
  const sides = [0, 1, 2, 3, 4].map(k => angleDiff(0, turn + (k * TAU) / 5));
  s.night = createNight();
  leaveTrail(s);
  s.night.waves = (pack ? PACK.shares : plan.shares).map((share, k) => {
    const ways = rng.wave.shuffle([...sides]).slice(0, pack && k === PACK.wave ? PACK.ways : plan.ways);
    if (side >= 0 && k < 2) ways[0] = (side * PI) / 4;
    const at = pack ? PACK.at[k] : WAVES.first + k * plan.gap;
    return { at: at * stretch, budget: share / 100, ways, state: 0 as const };
  });
}

/** What a wave may spend before light and noise are counted. */
const plain = (s: GameState, w: Wave): number => w.budget * nightBudget(s);

/** Does this kind come tonight for the first time? */
const isNew = (s: GameState, k: ZombieKind): boolean => ZOMBIES[k].firstDay === s.day && ZOMBIES[k].weight > 0;

/** What one of each new kind costs beyond the share of the wave that has to show them all. */
function missing(s: GameState, w: Wave): number {
  let v = -plain(s, w);
  for (const k of ZOMBIE_KINDS) if (isNew(s, k)) v += ZOMBIES[k].cost;
  return Math.max(0, v);
}

/**
 * What wave `k` leaves on the account. The last share alone may be too small for the new kinds, so the waves before
 * it save up for them: the nearest ones first, and none more than half of its share.
 */
function aside(s: GameState, k: number): number {
  const { waves } = s.night;
  const last = waves.length - 1;
  if (k === last) return 0;
  let lack = missing(s, waves[last]);
  let saved = 0;
  for (let j = 0; j < last; j++)
    if (j > k) lack -= plain(s, waves[j]) / 2;
    else saved += plain(s, waves[j]) / 2;
  return Math.max(0, Math.min(lack, saved));
}

/** May the wave that is `left` waves before the last one of the night bring a giant? */
const giantsAllowed = (day: number, left: number): boolean =>
  left < GIANT_WAVES[Math.min(day, GIANT_WAVES.length) - 1];

/**
 * Turns a budget into up to `most` kinds, drawn by weight, and tells what is left over.
 * `last` counts the waves still to come after this one: the final wave always shows what is new that night.
 */
function shop(sim: Sim, budget: number, last: number, most: number): { kinds: number[]; left: number } {
  const { s, rng } = sim;
  const { zombies: z } = s;
  const kinds: number[] = [];
  /** Part of the wave may be waiting outside already. */
  const out = new Set<number>();
  for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Gathering) !== 0) out.add(z.kind[i]);
  const weights = ZOMBIE_KINDS.map(k => (ZOMBIES[k].firstDay <= s.day ? ZOMBIES[k].weight : 0));
  let left = budget;
  const buy = (k: number): boolean => {
    const { cost } = ZOMBIES[ZOMBIE_KINDS[k]];
    if (cost > left + 1e-6) return false;
    left -= cost;
    kinds.push(k);
    if (k === GIANT) weights[k] = 0;
    return true;
  };
  if (!giantsAllowed(s.day, last) || out.has(GIANT)) weights[GIANT] = 0;
  if (last === 0)
    for (let k = 0; k < KINDS; k++) if (weights[k] > 0 && isNew(s, ZOMBIE_KINDS[k]) && !out.has(k)) buy(k);
  for (let misses = 0; misses < 8 && left >= ZOMBIES.walker.cost && kinds.length < most;)
    if (!buy(rng.wave.weighted(weights))) misses++;
  return { kinds, left };
}

/** Lets wave `k` shop with its share and whatever is on the account of the night, where the rest goes back to. */
function buy(sim: Sim, k: number, share: number, most = Infinity): number[] {
  const { night } = sim.s;
  const kept = aside(sim.s, k);
  const { kinds, left } = shop(sim, share + night.carry - kept, night.waves.length - 1 - k, most);
  night.carry = left + kept;
  return kinds;
}

/** How many more may step onto the stage; idle ones out of sight make room for up to `want`. */
function places(sim: Sim, want: number): number {
  const room = sim.s.cap - countAlive(sim);
  return room < want ? room + makeRoom(sim, want - room) : room;
}

/**
 * Long before a wave is announced most of it sets out, a few in every tick: what its share buys without light and
 * noise. The account goes below zero by that much, so `warn` only adds what is missing.
 */
function muster(sim: Sim, k: number): void {
  const { s, rng } = sim;
  const { night } = s;
  const w = night.waves[k];
  const share = plain(s, w);
  if (share + night.carry < ZOMBIES.walker.cost || places(sim, WAVES.perTick) <= 0) return;
  for (const kind of buy(sim, k, share, WAVES.perTick))
    if (!send(sim, w, kind, rng.wave.int(w.ways.length))) night.carry += ZOMBIES[ZOMBIE_KINDS[kind]].cost;
  night.carry -= share;
}

function warn(sim: Sim, k: number): void {
  const { s, rng } = sim;
  const { night, base } = s;
  const w = night.waves[k];
  w.state = 1;
  night.warned = k + 1;
  const { near } = loudness(s);
  const share = plain(s, w) * glareFactor(s) * (1 + (WAVES.heatShare * near) / HEAT.full);
  base.trace = 0;
  base.traceT = 0;
  const kinds = rng.wave.shuffle(buy(sim, k, share));
  // With a full stage the end of the line may wait for long: the shepherd does not stand there.
  if (isFinal(s) && k === WAVES.bossWave - 1) kinds.unshift(SHEPHERD);
  for (const kind of kinds) night.queue.push(kind + rng.wave.int(w.ways.length) * KINDS);
  w.budget = share;
  for (const a of w.ways) {
    const x = base.x + dcos(a) * WAVES.near;
    const y = base.y + dsin(a) * WAVES.near;
    sim.bus.emit(Ev.WaveWarn, x, y, a, k + 1, night.waves.length);
    sim.bus.emit(Ev.Birds, x, y);
  }
}

/** Part of the horde follows the trail of whoever is out at night; on the last night it only wants the player. */
function centre(sim: Sim): { x: number; y: number; hunt: boolean } {
  const { s, rng } = sim;
  const { base } = s;
  const { x, y } = quarry(s);
  const hunt = !inBase(s, x, y) && s.player.mode !== 'dead' && (isFinal(s) || rng.wave.chance(WAVES.hunters));
  return hunt ? { x, y, hunt } : { x: base.x, y: base.y, hunt };
}

/** Puts one of wave `w` into the world on one of its ways. False when there is no hidden place at the moment. */
function send(sim: Sim, w: Wave, kind: number, way: number): boolean {
  const { s } = sim;
  const c = centre(sim);
  const at = wayPoint(sim, c.x, c.y, w.ways[way % w.ways.length]);
  if (!at) return false;
  const flags = ZFlag.Wave | (w.state === 2 ? 0 : ZFlag.Gathering) | (c.hunt ? ZFlag.Hunter : 0);
  if (spawnZombie(sim, at.x, at.y, ZOMBIE_KINDS[kind], ZState.Wander, flags) < 0) return false;
  s.night.spawned++;
  if (kind === SHEPHERD) say(sim, 'say.shepherd');
  return true;
}

/** The pack has stood in the dark long enough: the one closest to the house screams, and all of them come. */
function scream(sim: Sim): void {
  const { base, zombies: z } = sim.s;
  let best = -1;
  let score = Infinity;
  for (let i = 0; i < z.n; i++) {
    const d2 = (z.x[i] - base.x) ** 2 + (z.y[i] - base.y) ** 2;
    if (z.alive[i] === 0 || (z.flags[i] & ZFlag.Gathering) === 0 || d2 >= score) continue;
    score = d2;
    best = i;
  }
  if (best >= 0) sim.bus.emit(Ev.Scream, z.x[best], z.y[best], SPECIAL.screamRadius);
}

function start(sim: Sim, k: number): void {
  const { s } = sim;
  const { zombies: z, night } = s;
  const w = night.waves[k];
  if (packWaits(s)) scream(sim);
  w.state = 2;
  for (let i = 0; i < z.n; i++) z.flags[i] &= ~ZFlag.Gathering;
  sim.bus.emit(Ev.WaveStart, s.base.x, s.base.y, w.ways[0], k + 1, night.waves.length);
}

function empty(sim: Sim): void {
  const { queue, waves, warned } = sim.s.night;
  if (queue.length === 0) return;
  let room = places(sim, queue.length);
  for (let k = 0; k < WAVES.perTick && queue.length > 0 && room > 0; k++) {
    const code = queue.shift()!;
    if (send(sim, waves[warned - 1], code % KINDS, Math.floor(code / KINDS))) room--;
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
  const horn = night.waves.some(w => w.state === 1);
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    // Nobody knows yet about those who gather before the horn.
    if ((z.flags[i] & ZFlag.Wave) !== 0 && (horn || (z.flags[i] & ZFlag.Gathering) === 0)) left++;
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
  // Around his bed they know where to find him; further out he gives himself away by a light, or by being loud.
  if (s.tick % 30 === 0 && (inBase(s) ? p.mode !== 'dead' : shines(sim))) leaveTrail(s);
  if (inBase(s, p.x, p.y) && p.mode !== 'dead') night.home += DT;
  for (let k = 0; k < night.waves.length; k++) {
    const w = night.waves[k];
    const early = packWaits(s) ? Infinity : WAVES.early;
    if (w.state === 0 && now >= w.at - early && (k === 0 || night.waves[k - 1].state === 2)) muster(sim, k);
    if (w.state === 0 && now >= w.at - WAVES.warn) warn(sim, k);
    if (w.state === 1) {
      if (p.mode !== 'dead' && now >= w.at - WAVES.quiet && now < w.at - WAVES.quiet + DT)
        sim.bus.emit(Ev.Hush, base.x, base.y);
      if (now >= w.at) start(sim, k);
    }
  }
  if (packWaits(s) && inBase(s) && p.mode !== 'dead') {
    const at = night.waves[PACK.wave].at - PACK.noticed;
    if (now >= at && now < at + DT) say(sim, 'say.pack');
  }
  empty(sim);
  if (s.tick % 30 === 0) tidy(sim);
}

/** At dawn the horde loses heart: who is not in a fight walks to the nearest quarter and lies down there. */
function dawn(sim: Sim): void {
  const { s } = sim;
  const { zombies: z, player: p, night } = s;
  const last = s.day - 1;
  const held = night.waves.length > 0 && p.mode !== 'dead';
  // Older games did not count. There every night so far is taken for one that was held.
  p.stats[HELD] ??= last - 1;
  if (held && (night.home >= nightLength(s) * DT * WAVES.homeShare || last === NIGHTS.length)) {
    p.stats[HELD]++;
    Object.assign(s.story.flags, { [WON]: last, [FELL]: night.killed });
    sim.bus.emit(Ev.NightWon, p.x, p.y, last);
  } else if (held) say(sim, 'say.nightAway');
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || (z.flags[i] & ZFlag.Wave) === 0) continue;
    z.flags[i] &= ~(ZFlag.Wave | ZFlag.Hunter | ZFlag.Gathering);
    const d2 = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (d2 < WAVES.staysAt * WAVES.staysAt || z.state[i] === ZState.Attack) continue;
    const home = nearestQuarter(sim, z.x[i], z.y[i]);
    if (!home) continue;
    z.region[i] = home.id;
    z.tx[i] = (home.x + home.w / 2) * TILE;
    z.ty[i] = (home.y + home.l / 2) * TILE;
    z.state[i] = ZState.Wander;
    z.flags[i] |= ZFlag.Migrating;
    z.t[i] = -WAVES.wayHome;
    z.goal[i] = 0;
  }
  s.night = createNight();
}

/** Flags: the last night that was held, and how many of the horde fell in it. */
export const WON = 'won';
export const FELL = 'fell';
/** The nights that were held, in the statistics. Whoever lies unconscious until dawn has held nothing. */
const HELD = 'held';

export const nightsHeld = ({ day, player }: GameState): number => player.stats[HELD] ?? day - 1;

export const waves: System = {
  name: 'waves',
  step(sim) {
    const { s } = sim;
    if (sim.debug.noWaves) return;
    if (isNight(s)) byNight(sim);
    else if (s.night.waves.length > 0) {
      // Until dark everybody sees where he goes. The first wave has to set out before nightfall.
      leaveTrail(s);
      if (nightTime(s) >= s.night.waves[0].at - WAVES.early) muster(sim, 0);
    }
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
    [Ev.Noise](sim, e) {
      const { bus, s } = sim;
      if (!isNight(s) || bus.a(e) <= WAVES.trailNoise || bus.b(e) === From.Zombie) return;
      // Whatever is loud within the player's reach is his own doing.
      if ((bus.x(e) - s.player.x) ** 2 + (bus.y(e) - s.player.y) ** 2 < 40 * 40) leaveTrail(s);
    },
    [Ev.Landed](sim, e) {
      const { bus, s } = sim;
      // What he throws burns or is loud where it comes down. Only the acid is not his.
      if (!isNight(s) || bus.a(e) === LANDED.acid) return;
      // What has fallen into the lake is looked for on the shore, or nobody would ever get there and give up.
      const { x, y } = sim.flow.base.nearest(bus.x(e), bus.y(e));
      leaveTrail(s, x, y);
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
  for (const w of s.night.waves) if (w.state === 0) v += plain(s, w);
  // Part of the next wave may stand outside already, paid from the account.
  if (v > 0) v += s.night.carry;
  for (const code of s.night.queue) v += ZOMBIES[ZOMBIE_KINDS[code % KINDS]].cost;
  const { zombies: z } = s;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Wave) !== 0) v += ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].cost;
  return clamp(v, 0, 5000);
}
