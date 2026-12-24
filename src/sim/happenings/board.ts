import { hash2f } from '../../core/rng.ts';
import { BOARD, INCOME, REGION_GOODS } from '../../data/happenings.ts';
import { MATERIALS, type MaterialId } from '../../data/items.ts';
import { SEARCH } from '../../data/loot.ts';
import { POPULATION, REGION_KEYS, REGIONS, type RegionKey } from '../../data/regions.ts';
import { handOver } from '../economy/drops.ts';
import { withinReach } from '../interact.ts';
import { containerOf } from '../loot.ts';
import { say, tally } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import type { GameState } from '../state.ts';
import { dice, type Entry } from './plan.ts';
import { isOpenNear, tileOf, touchPoint } from './place.ts';

/** A job on the morning board, ready to be read by the notebook and the map. */
export interface Job {
  region: RegionKey;
  danger: number;
  item: MaterialId;
  n: number;
  x: number;
  y: number;
  /** 0 still open, 1 done, 2 too late. */
  state: number;
}

export const JOB = 'job';
const Open = 0;
const Done = 1;
const Late = 2;

/** A job is saved in one number: material, amount, region and the prop that holds the reward. */
const pack = (item: number, n: number, region: number, prop: number): number =>
  item + n * 8 + region * 1024 + prop * 16384;
const itemOf = (e: Entry): MaterialId => MATERIALS[e.n % 8];
const amountOf = (e: Entry): number => Math.floor(e.n / 8) % 128;
const regionIn = (e: Entry): RegionKey => REGION_KEYS[(Math.floor(e.n / 1024) % 16) - 1];
export const propOf = (e: Entry): number => Math.floor(e.n / 16384);

/** The jobs of today, in the order in which they hang on the board. */
export function jobsOf(s: GameState): Job[] {
  return s.story.events
    .filter(e => e.kind === JOB)
    .map(e => {
      const region = regionIn(e);
      return {
        region,
        danger: REGIONS[region].danger,
        item: itemOf(e),
        n: amountOf(e),
        x: e.x,
        y: e.y,
        state: e.state,
      };
    });
}

export function highestDanger(day: number): number {
  return BOARD.maxDanger[Math.min(day, BOARD.maxDanger.length - 1)];
}

/** What a job pays: four fifths of a day's income in the safest region, a fifth more than a day in the worst. */
export function reward(item: MaterialId, danger: number): number {
  const day = INCOME[item];
  const [lo, hi] = BOARD.share;
  const n = Math.round(day * (lo + ((hi - lo) * (danger - 1)) / 4));
  return Math.max(Math.ceil(day * lo), Math.min(Math.floor(day * hi), n));
}

/** Regions with work today: a safe one, one of the hardest that are allowed, and any other. */
function chooseRegions(sim: Sim): RegionKey[] {
  const { s, world } = sim;
  const most = highestDanger(s.day);
  const list = REGION_KEYS.filter(
    k =>
      REGION_GOODS[k] !== undefined &&
      REGIONS[k].danger <= most &&
      (k !== 'lab' || s.day >= POPULATION.labOpens) &&
      world.areas.some(a => a.key === k),
  ).sort((a, b) => dice(s, JOB, REGION_KEYS.indexOf(a)) - dice(s, JOB, REGION_KEYS.indexOf(b)));
  const out: RegionKey[] = [];
  const take = (ok: (danger: number) => boolean): void => {
    const k = list.findIndex(r => ok(REGIONS[r].danger));
    if (k >= 0) out.push(...list.splice(k, 1));
  };
  take(d => d <= 2);
  take(d => d >= most - 1);
  while (out.length < BOARD.jobs && list.length > 0) take(() => true);
  return out;
}

/** Furniture and crates somebody can open; the safe belongs to its own story and a bin holds no such heap. */
const UNFIT = new Set<string>(['safe', 'bin']);

/** One box per region that nobody has searched yet and that can be reached on foot. */
function findStash(sim: Sim, region: number): number {
  const { s, world } = sim;
  let best = -1;
  let score = Infinity;
  world.props.forEach((p, i) => {
    const at = tileOf(p.x, p.y);
    if (world.region[at] !== region) return;
    const v = hash2f(i, s.day, s.seed);
    if (v >= score) return;
    const kind = containerOf(world, i);
    if (!kind || UNFIT.has(kind) || (s.boxes.get(i)?.day ?? 0) > 0 || !isOpenNear(sim, p.x, p.y)) return;
    score = v;
    best = i;
  });
  return best;
}

/** Hangs up the jobs of the morning. */
export function postJobs(sim: Sim): void {
  const { s, world } = sim;
  const { events } = s.story;
  if (s.day < BOARD.from) return;
  const used = new Set<MaterialId>();
  let posted = 0;
  for (const key of chooseRegions(sim)) {
    const region = REGION_KEYS.indexOf(key) + 1;
    const prop = findStash(sim, region);
    if (prop < 0) continue;
    const goods = REGION_GOODS[key]!;
    const from = Math.floor(dice(s, JOB, 40 + region) * goods.length);
    const turned = goods.map((_, k) => goods[(from + k) % goods.length]);
    const item = turned.find(m => !used.has(m)) ?? turned[0];
    used.add(item);
    const { x, y } = world.props[prop];
    const n = pack(MATERIALS.indexOf(item), reward(item, REGIONS[key].danger), region, prop);
    events.push({ kind: JOB, at: s.t, state: Open, x, y, n });
    posted++;
  }
  if (posted > 0) say(sim, 'event.job.warn');
}

/** At dusk the board is empty again. */
export function closeJobs(sim: Sim): void {
  let late = false;
  for (const e of sim.s.story.events) {
    if (e.kind !== JOB || e.state !== Open) continue;
    e.state = Late;
    late = true;
  }
  if (late) say(sim, 'event.job.over');
}

/** The marked box of a job gives its reward on top of whatever else is inside. */
export const jobDeed: Deed = {
  kind: JOB,
  find(sim, x, y) {
    const { events } = sim.s.story;
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (e.kind !== JOB || e.state !== Open || Math.abs(e.x - x) > 64 || Math.abs(e.y - y) > 64) continue;
      const at = touchPoint(sim.world, propOf(e), x, y);
      if (!withinReach(sim, at.x, at.y, SEARCH.reach + 11)) continue;
      return { kind: JOB, id: i, x: at.x, y: at.y, label: 'event.do.job', arg: '', hold: BOARD.hold, rank: 1 };
    }
    return null;
  },
  done(sim, id) {
    const e = sim.s.story.events[id];
    if (e?.kind !== JOB || e.state !== Open) return;
    e.state = Done;
    const n = amountOf(e);
    const item = itemOf(e);
    handOver(sim, { id: item, n });
    tally(sim, 'jobs');
    say(sim, 'event.job.done', { n, item: `@item.${item}` });
  },
};
