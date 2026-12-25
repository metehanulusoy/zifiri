import { datan2 } from '../../core/dmath.ts';
import { TRADER, WARES, WORTH } from '../../data/happenings.ts';
import { ITEMS, type ItemId } from '../../data/items.ts';
import { RECIPES } from '../../data/recipes.ts';
import { BASE_LEVELS } from '../../data/structures.ts';
import { MAP, TILE } from '../../world/grid.ts';
import { handOver } from '../economy/drops.ts';
import { ITEM_IDS, itemIndex } from '../economy/ids.ts';
import { mindTorch } from '../economy/slots.ts';
import { FlowField } from '../flow.ts';
import { withinReach } from '../interact.ts';
import { makeStack } from '../bag.ts';
import { say, tally } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import type { GameState, Stack } from '../state.ts';
import { DT } from '../time.ts';
import { source } from '../zombie/steer.ts';
import type { Kind } from './kinds.ts';
import { acting, dice, Stage, type Entry } from './plan.ts';
import { isOpen, near, openPlace, pickSpot, tileOf, type Point } from './place.ts';

/** The peddler while he is about. The object is reused. */
export interface Trader extends Point {
  angle: number;
  moving: boolean;
  /** Seconds since he came into sight. */
  t: number;
  /** Has his cart open. */
  open: boolean;
}

interface Way {
  sim: Sim;
  goal: number;
  /** From far away to the place where he stops, and the pixels covered at each point. */
  points: Point[];
  length: number[];
}

let way: Way | null = null;
let field: FlowField | null = null;

/** Where he comes from. The way depends on the map only, so it can be laid again after loading. */
function layWay(sim: Sim, e: Entry): Way {
  const goal = tileOf(e.x, e.y);
  if (way?.sim === sim && way.goal === goal) return way;
  field ??= new FlowField(96, 96);
  field.aim(source(sim), e.x, e.y);
  field.run(1e9);
  const f = field;
  const straight = TRADER.way * 10;
  // Not much longer than the way the crow flies: he takes the road and does not climb over fences.
  const start = openPlace(
    sim,
    e.x,
    e.y,
    TRADER.way * TILE * 0.8,
    TRADER.way * TILE,
    goal,
    (x, y) => f.at(Math.floor(x / TILE), Math.floor(y / TILE)) < straight * 1.35,
  );
  const points: Point[] = [];
  let tile = start ? tileOf(start.x, start.y) : -1;
  while (tile >= 0 && points.length < 90) {
    const tx = tile % MAP;
    const ty = (tile - tx) / MAP;
    points.push({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });
    tile = f.next(source(sim), tx, ty);
  }
  points.push({ x: e.x, y: e.y });
  const length = [0];
  for (let k = 1; k < points.length; k++) {
    const d = Math.sqrt((points[k].x - points[k - 1].x) ** 2 + (points[k].y - points[k - 1].y) ** 2);
    length.push(length[k - 1] + d);
  }
  way = { sim, goal, points, length };
  return way;
}

const him: Trader = { x: 0, y: 0, angle: 0, moving: false, t: 0, open: false };

/** Where the peddler is now, or null when he is not in town. */
export function traderNow(sim: Sim): Trader | null {
  const e = acting(sim.s, 'trader');
  if (!e) return null;
  const { points, length } = layWay(sim, e);
  const total = length[length.length - 1];
  const walk = total / TRADER.walk;
  const t = (sim.s.t - e.at) * DT;
  const back = t > walk + TRADER.stays;
  const gone = back ? total - (t - walk - TRADER.stays) * TRADER.walk : t * TRADER.walk;
  if (back && gone <= 0) return null;
  const d = Math.min(total, gone);
  let k = 1;
  while (k < length.length - 1 && length[k] < d) k++;
  const a = points[Math.max(0, k - 1)];
  const b = points[Math.min(points.length - 1, k)];
  const seg = length[k] - length[k - 1];
  const q = seg > 0 ? (d - length[k - 1]) / seg : 1;
  him.x = a.x + (b.x - a.x) * q;
  him.y = a.y + (b.y - a.y) * q;
  him.moving = d < total;
  him.open = !him.moving;
  him.t = t;
  const { player: p } = sim.s;
  if (!him.moving) him.angle = datan2(p.y - him.y, p.x - him.x);
  else him.angle = back ? datan2(a.y - b.y, a.x - b.x) : datan2(b.y - a.y, b.x - a.x);
  return him;
}

const slot = (k: number): string => 'offer.' + k;

/** What lies on the cart, by place; null where it has been sold. */
export function tradeOffers(s: GameState): ({ stack: Stack; price: number } | null)[] {
  const out: ({ stack: Stack; price: number } | null)[] = [];
  for (let k = 0; k < TRADER.offers; k++) {
    const v = s.story.flags[slot(k)] ?? 0;
    const stack = v === 0 ? null : makeStack(ITEM_IDS[v % 128], Math.floor(v / 128));
    out.push(stack && { stack, price: priceOf(stack) });
  }
  return out;
}

const valueOf = (id: ItemId): number => WORTH[id] ?? 0;

/** What goes into one piece of everything that can be made at home, in points. */
const inIt = new Map(
  RECIPES.map(({ makes, n, cost, from }) => {
    const parts = Object.entries(cost).reduce((a, [id, k]) => a + valueOf(id as ItemId) * k, 0);
    return [makes, (parts + (from ? valueOf(from) : 0)) / n];
  }),
);

/** Points for a whole stack. Worn weapons are worth less. */
function points(stack: Stack, each: number): number {
  const q = ITEMS[stack.id].group === 'weapon' ? 0.3 + 0.7 * (stack.q ?? 1) : 1;
  return Math.floor(each * stack.n * q * 4) / 4;
}

/**
 * What he gives for a stack; nothing for things of the story. He pays for what is in it and not for the work, or two
 * handfuls of metal, made into nails, would buy his whole cart.
 */
export const worth = (stack: Stack): number =>
  points(stack, Math.min(valueOf(stack.id), inIt.get(stack.id) ?? Infinity));

/** He has to live from it, too. */
export const priceOf = (stack: Stack): number => Math.ceil(points(stack, valueOf(stack.id)) * TRADER.margin);

/** Loads the cart for today, never the same thing twice. */
function load(s: GameState): void {
  const list = WARES.filter(w => w.day <= s.day);
  for (let k = 0; k < TRADER.offers; k++) {
    let sum = 0;
    for (const w of list) sum += w.weight;
    let r = dice(s, 'trader', 10 + k) * sum;
    let i = list.findIndex(w => (r -= w.weight) < 0);
    if (i < 0) i = list.length - 1;
    const w = list.splice(i, 1)[0];
    s.story.flags[slot(k)] = w ? itemIndex(w.id) + 128 * w.n : 0;
  }
}

function pack(s: GameState): void {
  for (let k = 0; k < TRADER.offers; k++) delete s.story.flags[slot(k)];
}

function closeStall(sim: Sim, key: string): void {
  const { player: p } = sim.s;
  if (p.box?.kind !== 'trade') return;
  p.box = null;
  if (key) say(sim, key);
}

export const trader: Kind = {
  place(sim, e) {
    const { base, day } = sim.s;
    const outside = Math.min(BASE_LEVELS.radius * 0.6, 200);
    const at =
      pickSpot(sim, 'trader', 5, q => near(base, q.x, q.y, TRADER.near) && isOpen(sim, q.x, q.y)) ??
      openPlace(sim, base.x, base.y, 70, outside, day * 8 + 2) ??
      openPlace(sim, base.x, base.y, outside, TRADER.near, day * 8 + 2);
    if (!at) return false;
    e.x = at.x;
    e.y = at.y;
    return true;
  },
  warn(sim) {
    say(sim, 'event.trader.warn');
    return true;
  },
  begin(sim) {
    load(sim.s);
  },
  step(sim, e) {
    if (e.state !== Stage.Acting || sim.s.tick % 6 !== 0) return;
    const he = traderNow(sim);
    if (!he) {
      e.state = Stage.Over;
      pack(sim.s);
      closeStall(sim, 'event.trader.closed');
      return;
    }
    if (he.open && (e.n & 1) === 0) {
      e.n |= 1;
      say(sim, 'event.trader.here');
    } else if (he.moving && (e.n & 3) === 1) {
      e.n |= 2;
      closeStall(sim, '');
      say(sim, 'event.trader.leave');
    }
    const { player: p } = sim.s;
    if (p.box?.kind === 'trade' && !near(he, p.x, p.y, 64)) p.box = null;
  },
  end(sim) {
    pack(sim.s);
    closeStall(sim, 'event.trader.closed');
  },
};

export const tradeDeed: Deed = {
  kind: 'trade',
  find(sim, _x, _y, reach) {
    if (sim.s.player.box) return null;
    const he = traderNow(sim);
    if (!he?.open || !withinReach(sim, he.x, he.y, reach + 6)) return null;
    return { kind: 'trade', id: 0, x: he.x, y: he.y, label: 'event.do.trade', arg: '', hold: 0, rank: 1 };
  },
  done(sim) {
    if (traderNow(sim)?.open) sim.s.player.box = { kind: 'trade', id: 0 };
  },
};

/** Goods against goods: what is laid down must be worth at least what is taken. */
export function trade(sim: Sim, give: readonly number[], take: readonly number[]): void {
  const { s } = sim;
  const { slots } = s.player;
  if (s.player.box?.kind !== 'trade' || !traderNow(sim)?.open) return;
  const given = [...new Set(give)].filter(i => slots[i] && worth(slots[i]!) > 0);
  const offers = tradeOffers(s);
  const taken = [...new Set(take)].filter(k => offers[k]);
  if (taken.length === 0) return;
  let have = 0;
  let need = 0;
  for (const i of given) have += worth(slots[i]!);
  for (const k of taken) need += offers[k]!.price;
  if (have < need) {
    say(sim, 'event.trader.short');
    return;
  }
  mindTorch(s, () => {
    for (const i of given) slots[i] = null;
  });
  for (const k of taken) {
    s.story.flags[slot(k)] = 0;
    handOver(sim, offers[k]!.stack);
  }
  tally(sim, 'trades');
  say(sim, 'event.trader.deal');
}
