import { TICKS } from '../../data/game.ts';
import type { ItemId } from '../../data/items.ts';
import { NEEDS, PLAYER } from '../../data/player.ts';
import { CHAIN } from '../../data/quests.ts';
import { WEAPON_IDS, WEAPONS } from '../../data/weapons.ts';
import { LIGHT_RULE, ZOMBIE_KINDS } from '../../data/zombies.ts';
import { TILE } from '../../world/grid.ts';
import { heldWeapon } from '../arms.ts';
import { countIn } from '../bag.ts';
import { isInHouse, nearestHole } from '../breach.ts';
import { Cause, CAUSE_KIND, Ev } from '../bus.ts';
import { kindIndex } from '../hurt.ts';
import { inDaylight, isIndoors, lightAt } from '../light.ts';
import { From } from '../noise.ts';
import type { Sim, System } from '../sim.ts';
import { ZFlag, ZState, type GameState } from '../state.ts';
import { daylight, isNight } from '../time.ts';

/** A piece of the way to the end: which text, the name it holds and a number. */
interface Link {
  key: string;
  what?: string;
  n?: number;
}
interface Moment extends Link {
  tick: number;
  n: number;
  /** Of a blow: the number Ev.Died would carry had it been the last one. */
  code?: number;
}

/** Plain words and numbers, so that the question after a death can carry them into a save. */
export type Told = Record<string, string | number>;

const kindName = (k: number): string => 'death.kind.' + ZOMBIE_KINDS[k];
const SPITTER = kindName(kindIndex('spitter'));
const SCREAMER = kindName(kindIndex('screamer'));
const BOOMER = kindIndex('boomer');
/** What goes off, by the number in Ev.Explosion. */
const BANGS = ['item.pipebomb', kindName(BOOMER), 'item.molotov'];
/** Ev.Landed: the only thing that is loud when it comes down. */
const FLARE = 3;

interface Memory {
  /** What happened in the last seconds. */
  lately: Moment[];
  /** The last sound that said what it is. Its noise follows in the same moment. */
  sound: { tick: number; key: string; what: string };
  told: Told;
}

/** Only a death asks for it, so it is kept beside the game and nobody saves it. */
const memories = new WeakMap<GameState, Memory>();

function memoryOf(s: GameState): Memory {
  let m = memories.get(s);
  if (!m) memories.set(s, (m = { lately: [], sound: { tick: -1, key: '', what: '' }, told: {} }));
  return m;
}

/** What the leaf of the calendar tells about this death. */
export const lastWords = (s: GameState): Told => memoryOf(s).told;

/** The last seconds, without what is older. */
function recent(s: GameState): Moment[] {
  const { lately } = memoryOf(s);
  while (lately.length > 0 && lately[0].tick < s.tick - CHAIN.seconds * TICKS) lately.shift();
  return lately;
}

function note(sim: Sim, key: string, what = '', n = 1): void {
  recent(sim.s).push({ tick: sim.s.tick, key, what, n });
}

const last = (sim: Sim, key: string, what?: string): Moment | undefined =>
  recent(sim.s).findLast(m => m.key === key && (what === undefined || m.what === what));

function heard(sim: Sim, key: string, what = ''): void {
  memoryOf(sim.s).sound = { tick: sim.s.tick, key, what };
}

/** Whose noise this is. */
function nameOf(sim: Sim, x: number, y: number, from: number): Link | null {
  const { player: p, vehicles, patches, tick } = sim.s;
  if (from === From.Step) {
    if (vehicles[p.vehicle]?.kind === 'bike') return { key: 'noise', what: 'ui.map.bike' };
    return { key: p.running ? 'run' : 'steps' };
  }
  if (from === From.Engine) return { key: 'noise', what: 'ui.map.truck' };
  if (from === From.Generator) return { key: 'noise', what: 'build.generator' };
  if (from === From.Work) return { key: 'work' };
  const { sound } = memoryOf(sim.s);
  if (sound.tick === tick) return sound;
  if (from === From.Weapon) return { key: 'fight' };
  // An alarm clock goes on ringing without a word.
  const rings = patches.some(q => q.kind === 'clock' && q.x === x && q.y === y);
  return rings ? { key: 'noise', what: 'item.clock' } : null;
}

/** Came with the wave of this night: neither a noise nor a lamp has called him, he was on his way to the house. */
const isSent = (s: GameState, i: number): boolean => (s.zombies.flags[i] & ZFlag.Wave) !== 0 && isNight(s);

/** How many have turned towards a noise in this very moment. */
function turned(sim: Sim, x: number, y: number, r: number): number {
  const { zombies: z } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] !== ZState.Investigate || z.t[i] !== 0 || isSent(sim.s, i)) continue;
    if (Math.abs(z.tx[i] - x) > CHAIN.vague || Math.abs(z.ty[i] - y) > CHAIN.vague) continue;
    if ((z.x[i] - x) ** 2 + (z.y[i] - y) ** 2 <= r * r) n++;
  }
  return n;
}

/** What made the player easy to see, asked in the order in which the eyes judge it. Nothing when it was not his fault. */
function shown(sim: Sim): string {
  const { player: p } = sim.s;
  if (p.vehicle >= 0) return '';
  if (inDaylight(sim, p.x, p.y)) return p.crouch ? '' : 'sun';
  if (p.torch > 0) return 'torch';
  if (p.light.on && !p.light.dim) return 'lamp';
  return lightAt(sim, p.x, p.y) > LIGHT_RULE.bright ? 'under' : '';
}

/** Remembers what may matter in a moment. The quest system lends it its ears. */
export const traces: NonNullable<System['on']> = {
  [Ev.Shot]: (sim, e) => heard(sim, 'noise', 'item.' + WEAPON_IDS[sim.bus.a(e)]),
  [Ev.Landed](sim, e) {
    if (sim.bus.a(e) === FLARE) heard(sim, 'noise', 'item.flare');
  },
  [Ev.Explosion](sim, e) {
    const { bus } = sim;
    const { player: p } = sim.s;
    const what = BANGS[bus.b(e)];
    heard(sim, 'bang', what);
    note(sim, 'blast', what, Math.round(Math.sqrt((bus.x(e) - p.x) ** 2 + (bus.y(e) - p.y) ** 2) / TILE));
  },
  [Ev.Horn]: (sim, e) => heard(sim, 'noise', sim.bus.a(e) === 1 ? 'ui.map.bike' : 'set.act.horn'),
  [Ev.Glass]: sim => heard(sim, 'glass'),
  [Ev.Door]: sim => heard(sim, 'door'),
  [Ev.Crash]: sim => heard(sim, 'crash'),
  [Ev.Birds]: sim => heard(sim, 'birds'),
  [Ev.Scream]: sim => heard(sim, 'scream', SCREAMER),
  [Ev.Noise](sim, e) {
    const { bus } = sim;
    const { player: p } = sim.s;
    const x = bus.x(e);
    const y = bus.y(e);
    if ((x - p.x) ** 2 + (y - p.y) ** 2 > CHAIN.near * CHAIN.near) return;
    const n = turned(sim, x, y, bus.a(e));
    const by = n > 0 ? nameOf(sim, x, y, bus.b(e)) : null;
    if (by) note(sim, by.key, by.what, n);
  },
  [Ev.Noticed](sim, e) {
    if (sim.bus.c(e) === 1 && !isSent(sim.s, sim.bus.a(e))) note(sim, 'saw', shown(sim));
  },
  [Ev.NoStamina]: sim => note(sim, 'breath'),
  [Ev.DryFire](sim) {
    const { player: p } = sim.s;
    const def = WEAPONS[heldWeapon(p)?.id as keyof typeof WEAPONS];
    const spare = def?.type === 'gun' ? countIn(p.slots, def.ammo) : 0;
    note(sim, spare > 0 ? 'empty' : 'dry');
  },
  [Ev.Spit]: sim => note(sim, 'spat'),
  [Ev.Hurt](sim, e) {
    const code = sim.bus.c(e);
    const kind = Math.floor(code / CAUSE_KIND) - 1;
    if (kind < 0) return;
    note(sim, 'blow', kindName(kind), sim.bus.a(e));
    last(sim, 'blow')!.code = code;
  },
  [Ev.Died](sim, e) {
    memoryOf(sim.s).told = tell(sim, sim.bus.a(e));
  },
};

/** The advice that belongs to the first link. All others leave it to the one who struck. */
const TIPS: Record<string, string> = {
  glass: 'noise',
  door: 'noise',
  work: 'noise',
  crash: 'lure',
  birds: 'quiet',
  run: 'quiet',
  steps: 'quiet',
  fight: 'fight',
  scream: 'screamer',
  lamp: 'lamp',
  under: 'under',
  sun: 'sun',
  breath: 'breath',
  empty: 'empty',
  dry: 'dry',
  around: 'zombie',
  outside: 'outside',
  gap: 'gap',
};
const LOUD = new Set('noise bang scream glass door work crash birds run steps fight'.split(' '));

function tipOf({ key, what }: Link): string | undefined {
  if (key === 'bang') return what === BANGS[1] ? 'boomer' : 'bang';
  if (key === 'noise') return WEAPON_IDS.some(id => what === 'item.' + id) ? 'loud' : 'lure';
  return TIPS[key];
}

/** What would have stopped a slow death. Whoever had it in the bag all the time does not need to be sent for it. */
const CURES: readonly { cause: number; item: ItemId; tip: string }[] = [
  { cause: Cause.Bleeding, item: 'bandage', tip: 'hadBandage' },
  { cause: Cause.Infection, item: 'antibiotic', tip: 'hadPills' },
  { cause: Cause.Thirst, item: 'water', tip: 'hadWater' },
  { cause: Cause.Hunger, item: 'food', tip: 'hadFood' },
];

/** How the horde came: after the noise that most of them heard, or because they saw the player. */
function drawn(sim: Sim): Link[] {
  let loud: Moment | null = null;
  let seen = 0;
  for (const m of recent(sim.s)) {
    if (m.key === 'saw') seen++;
    else if (LOUD.has(m.key) && m.n >= (loud?.n ?? 0)) loud = m;
  }
  if (loud && loud.n >= seen)
    return [
      { key: loud.key, what: loud.what },
      { key: 'heard', n: loud.n },
    ];
  if (seen === 0) return [];
  const why = last(sim, 'saw')!.what;
  return [...(why ? [{ key: why }] : []), { key: 'saw', n: seen }];
}

/** How many stand within the reach of an arm. */
function around(sim: Sim): number {
  const { zombies: z, player: p } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] === ZState.Sleep) continue;
    if ((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < CHAIN.reach * CHAIN.reach) n++;
  }
  return n;
}

/** The nearest of a kind, which is the one who struck; -1 when there is none any more. */
function nearest(sim: Sim, kind: number): number {
  const { zombies: z, player: p } = sim.s;
  let best = -1;
  let near = Infinity;
  for (let i = 0; i < z.n; i++) {
    const d = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (z.alive[i] === 0 || z.kind[i] !== kind || d >= near) continue;
    near = d;
    best = i;
  }
  return best;
}

/** A wave comes whatever the player does. What decides is whether he stood outside, or where it got in to him. */
function besieged(sim: Sim, kind: number): Link[] {
  const { zombies: z, player: p } = sim.s;
  const i = nearest(sim, kind);
  if (i < 0 || !isSent(sim.s, i)) return [];
  if (!isInHouse(sim, p.x, p.y)) return isIndoors(sim, p.x, p.y) ? [] : [{ key: 'outside' }];
  const what = nearestHole(sim, z.x[i], z.y[i]);
  return what ? [{ key: 'gap', what }] : [];
}

/** What led to the blow, two links at most. A crowd tells most, then what lungs and hands could not do. */
function beginning(sim: Sim, kind: number): Link[] {
  const crowd = drawn(sim);
  const own = besieged(sim, kind);
  if (own.length === 0 && (crowd.at(-1)?.n ?? 0) >= CHAIN.crowd) return crowd;
  own.push(...['breath', 'empty', 'dry'].filter(key => last(sim, key)).map(key => ({ key })));
  const n = around(sim);
  if (n >= CHAIN.crowd) own.push({ key: 'around', n });
  return own.length > 0 ? own.slice(0, 2) : crowd;
}

/** Who gave the last blow and how he stood in the light. It was the nearest of his kind. */
function killer(sim: Sim, kind: number): Link {
  const i = nearest(sim, kind);
  const what = kindName(kind);
  if (i < 0) return { key: 'blow', what };
  const flags = sim.s.zombies.flags[i];
  if ((flags & ZFlag.Bright) !== 0) return { key: 'inLight', what };
  // By day it is dark only under a roof.
  if ((flags & ZFlag.Dark) !== 0) return daylight(sim.s) > 0.3 ? { key: 'inShade', what } : { key: 'inDark', what };
  return { key: (flags & ZFlag.Day) !== 0 ? 'inSun' : 'inDusk', what };
}

function links(sim: Sim, cause: number, kind: number): Link[] {
  const blow = last(sim, 'blow');
  const hit: Link[] = blow ? [{ key: 'blow', what: blow.what }] : [];
  const boom = last(sim, 'blast');
  switch (cause) {
    case Cause.Zombie:
      return kind < 0 ? [] : [...beginning(sim, kind), killer(sim, kind)];
    case Cause.Acid:
      if (kind >= 0) return [...beginning(sim, kind), { key: 'far', what: kindName(kind) }];
      return [...(last(sim, 'spat') ? [{ key: 'far', what: SPITTER }] : []), { key: 'acid' }];
    case Cause.Blast:
      return boom
        ? [
            { key: 'bang', what: boom.what },
            { key: 'away', n: Math.max(1, boom.n) },
          ]
        : [];
    case Cause.Fire:
      return [...(last(sim, 'blast', BANGS[2]) ? [{ key: 'bang', what: BANGS[2] }] : []), { key: 'fire' }];
    case Cause.Hunger:
      return [...hit, { key: 'hungry', n: Math.round(NEEDS.starveEvery / sim.s.harm) }];
    case Cause.Thirst:
      return [...hit, { key: 'thirsty', n: Math.round(NEEDS.thirstEvery / sim.s.harm) }];
    case Cause.Bleeding:
      return [...hit, { key: 'bleeding', n: PLAYER.bleedPerSecond * sim.s.harm }];
    default:
      return [];
  }
}

/** Whoever is struck down by a crowd bleeds as well. If the wound takes the last drop, it was still the crowd. */
function reason(sim: Sim, code: number): number {
  if (code % CAUSE_KIND !== Cause.Bleeding) return code;
  const blows = recent(sim.s).filter(m => m.key === 'blow');
  const taken = blows.reduce((sum, m) => sum + m.n, 0);
  return taken >= CHAIN.struck ? blows.at(-1)!.code! : code;
}

function tell(sim: Sim, died: number): Told {
  const code = reason(sim, died);
  const cause = code % CAUSE_KIND;
  const kind = Math.floor(code / CAUSE_KIND) - 1;
  const list = links(sim, cause, kind);
  const out: Told = { cause: code };
  // The blast itself does not know whose it was.
  if (cause === Cause.Blast && list[0]?.what === BANGS[1]) out.cause = code + CAUSE_KIND * (BOOMER + 1);
  list.forEach((l, k) => {
    out['link' + k] = l.key;
    if (l.what) out['what' + k] = l.what;
    if (l.n) out['n' + k] = l.n;
  });
  // One or two that came along do not decide it.
  const few = (list[1]?.n ?? CHAIN.crowd) < CHAIN.crowd;
  const tip =
    kind >= 0 && list.length > 1 && !few
      ? tipOf(list[0])
      : CURES.find(c => c.cause === cause && countIn(sim.s.player.slots, c.item) > 0)?.tip;
  if (tip) out.tip = tip;
  return out;
}
