import type { Cost } from '../data/items.ts';
import { TICKS } from '../data/game.ts';
import { WORK } from '../data/loot.ts';
import { NOISE } from '../data/player.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../data/structures.ts';
import { MAP } from '../world/grid.ts';
import { canPay, pay } from './bag.ts';
import { Ev } from './bus.ts';
import { acting, advance, begin, cancel } from './economy/acts.ts';
import { handOver, layDown } from './economy/drops.ts';
import { distance2, midX, midY, reaches, structure } from './economy/places.ts';
import { canBuild, costOf, siteMiddle, WALLS } from './economy/site.ts';
import {
  cropOf,
  handBack,
  isFresh,
  lacksFor,
  mend,
  noteBuilt,
  raise,
  refundOf,
  repairRate,
} from './economy/works.ts';
import { edgeStructure, TILES } from './gridmap.ts';
import { KIND_LIST, removeStructure } from './hurt.ts';
import { isBeset } from './near.ts';
import { From, makeNoise } from './noise.ts';
import { say } from './say.ts';
import type { Deed, Sim, System } from './sim.ts';
import type { Focus, GameState, Structure } from './state.ts';
import { DT } from './time.ts';

export { canBuild, costOf, isFresh, refundOf };

/** A building site as one number, so that it fits into the running action. */
const pack = (kind: StructureKind, x: number, y: number, rot: number): number =>
  (y * MAP + x) * 128 + KIND_LIST.indexOf(kind) * 4 + (rot & 3);

/** The site the player is hammering at, or null. The picture shows it as a half-finished frame. */
export function siteOf(s: GameState): { kind: StructureKind; x: number; y: number; rot: number } | null {
  const { action } = s.player;
  return action?.kind === 'build' ? unpack(action.id) : null;
}

function unpack(id: number): { kind: StructureKind; x: number; y: number; rot: number } {
  const tile = Math.floor(id / 128);
  return { kind: KIND_LIST[(id >> 2) & 31], x: tile % MAP, y: Math.floor(tile / MAP), rot: id & 3 };
}

/** Blows of the hammer and the noise they make while something is being built, mended or taken down. */
function hammer(sim: Sim, x: number, y: number, t: number, radius: number): void {
  if (t === 0 || Math.floor(t / WORK.stroke) !== Math.floor((t + DT) / WORK.stroke))
    sim.bus.emit(Ev.Repairing, x, y);
  if (t === 0 || sim.s.tick % TICKS === 0) makeNoise(sim, x, y, radius, From.Work);
}

function finishBuilding(sim: Sim, id: number): void {
  const { s } = sim;
  const { kind, x, y, rot } = unpack(id);
  const why = canBuild(sim, kind, x, y, rot);
  if (why) {
    say(sim, why);
    return;
  }
  pay(s, costOf(s, kind));
  const old = STRUCTURES[kind].place === 'edge' ? edgeStructure(sim, y * MAP + x + (rot & 1 ? TILES : 0)) : null;
  if (old) {
    const back = refundOf(s, old);
    removeStructure(sim, old, false);
    handBack(sim, back, sim.s.player.x, sim.s.player.y);
  }
  noteBuilt(s, raise(sim, kind, x, y, rot));
}

/** What the next level of a structure is and what it costs, or null when there is none. */
export function nextLevel(s: GameState, st: Structure): { kind: StructureKind; level: number; cost: Cost } | null {
  if (st.kind === 'workbench')
    return st.level < BUILD.benchLevels ? { kind: st.kind, level: st.level + 1, cost: costOf(s, st.kind) } : null;
  const k = WALLS.indexOf(st.kind);
  if (k < 0 || k === WALLS.length - 1) return null;
  return { kind: WALLS[k + 1], level: 1, cost: costOf(s, WALLS[k + 1]) };
}

/** Why a structure cannot be taken down, as a text key; empty when it can. */
export function canDismantle(s: GameState, st: Structure): string {
  if (st.id === s.base.bed) return 'why.homeBed';
  return st.store?.some(q => q) ? 'why.notEmpty' : '';
}

function finishDismantling(sim: Sim, id: number): void {
  const { s } = sim;
  const st = structure(s, id);
  if (!st) return;
  const why = canDismantle(s, st);
  if (why) {
    say(sim, why);
    return;
  }
  const back = refundOf(s, st);
  // Cans and nails that were not used up yet are worth as much as the frame.
  if (st.kind === 'generator') back.fuel = (back.fuel ?? 0) + Math.floor(st.fuel);
  const x = midX(st);
  const y = midY(st);
  if (st.kind === 'turret' && st.fuel >= 1)
    layDown(sim, s.player.x, s.player.y, { id: 'nails', n: Math.floor(st.fuel) });
  // Nobody digs up a ripe bed or empties a full butt without taking what is in it.
  const crop = cropOf(st);
  removeStructure(sim, st, false);
  handBack(sim, back, x, y);
  if (crop) handOver(sim, crop);
}

function finishUpgrade(sim: Sim, id: number): void {
  const { s } = sim;
  const st = structure(s, id);
  const next = st ? nextLevel(s, st) : null;
  if (!st || !next) return;
  if (!canPay(s, next.cost)) {
    say(sim, 'why.material');
    return;
  }
  pay(s, next.cost);
  st.level = next.level;
  st.hp = STRUCTURES[st.kind].hp;
  sim.bus.emit(Ev.Built, midX(st), midY(st), st.id, KIND_LIST.indexOf(st.kind));
  say(sim, 'say.bench', { n: st.level });
}

/** Own structure the player can lay hands on, or null with a word why not. */
function atHand(sim: Sim, id: number): Structure | null {
  const st = structure(sim.s, id);
  if (!st) return null;
  if (reaches(sim, st, BUILD.reach)) return st;
  say(sim, 'why.far');
  return null;
}

/** The nearest damaged structure of a certain sort that the player can reach. */
function damaged(sim: Sim, reach: number, fits: (st: Structure) => boolean): Structure | null {
  const { s } = sim;
  let best: Structure | null = null;
  let score = reach * reach;
  for (const st of s.structures) {
    if (!st || st.hp > STRUCTURES[st.kind].hp - 0.5) continue;
    const d2 = distance2(s, st);
    if (d2 > score || !reaches(sim, st, reach) || !fits(st)) continue;
    score = d2;
    best = st;
  }
  return best;
}

/** While they are hammering at a wall it matters to know why nothing can be done about it. */
function short(sim: Sim, reach: number): (Focus & { rank: number }) | null {
  const { s } = sim;
  const st = damaged(sim, reach, q => STRUCTURES[q.kind].place === 'edge' && isBeset(s, midX(q), midY(q)));
  if (!st) return null;
  const arg = `@item.${lacksFor(s, st)}`;
  return { kind: 'structure', id: st.id, x: midX(st), y: midY(st), label: 'do.short', arg, hold: 0, rank: 5 };
}

const mending: Deed = {
  kind: 'structure',
  find(sim, _x, _y, reach) {
    const st = damaged(sim, reach, q => !lacksFor(sim.s, q));
    if (!st) return short(sim, reach);
    const { hp, place } = STRUCTURES[st.kind];
    // At a wall there is nothing else to do; a slightly scratched chest is opened rather than mended.
    const first = place === 'edge' || st.hp < hp * WORK.broken;
    return {
      kind: 'structure',
      id: st.id,
      x: midX(st),
      y: midY(st),
      label: 'do.repair',
      arg: `@build.${st.kind}`,
      hold: Math.max(0.1, (hp - st.hp) / repairRate(sim.s, st)),
      rank: first ? 1 : 4,
      // They are hammering at it. Nobody means the cupboard beside it then.
      calls: place === 'edge' && isBeset(sim.s, midX(st), midY(st)),
    };
  },
  during(sim, id) {
    const { s } = sim;
    const st = structure(s, id);
    if (!st) return false;
    const { t } = s.player.action!;
    hammer(sim, midX(st), midY(st), t, NOISE.repair);
    if (!mend(sim, st, repairRate(s, st) * DT)) {
      say(sim, 'why.material');
      return false;
    }
    // The horde looks for the weakest spot; let it notice when that has changed.
    if (s.tick % TICKS === 0) sim.grid.version++;
    if (st.hp < STRUCTURES[st.kind].hp) return true;
    mending.done(sim, id);
    return false;
  },
  done(sim, id) {
    const st = structure(sim.s, id);
    if (!st) return;
    if (lacksFor(sim.s, st)) {
      say(sim, 'why.material');
      return;
    }
    if (st.hp > STRUCTURES[st.kind].hp * 0.99) st.hp = STRUCTURES[st.kind].hp;
    sim.grid.version++;
    sim.bus.emit(Ev.Repaired, midX(st), midY(st), id);
  },
};

/** Work on something that already stands. */
const LATER_WORK = ['dismantle', 'upgrade'] as const;
/** Whoever was still walking when the order was given has so many seconds to stop. */
const HALT = 0.25;

/** Does the player turn his back on it and go? Walking breaks off all work of the hands. */
function leaves({ s, input }: Sim, st: Structure): boolean {
  const { player: p } = s;
  const dx = midX(st) - p.x;
  const dy = midY(st) - p.y;
  return input.mx * dx + input.my * dy < -0.3 * Math.sqrt(dx * dx + dy * dy);
}

/** Putting up, mending and taking down what the player builds. */
export const build: System = {
  name: 'build',
  step(sim) {
    const { s } = sim;
    const site = acting(sim, 'build');
    if (site) {
      const { kind, x, y, rot } = unpack(site.id);
      const at = siteMiddle(kind, x, y, rot);
      hammer(sim, at.x, at.y, site.t, NOISE.build);
    }
    for (const kind of LATER_WORK) {
      const a = acting(sim, kind);
      const st = a && structure(s, a.id);
      if (a && st && a.t > HALT && leaves(sim, st)) cancel(sim);
      else if (a && st) hammer(sim, midX(st), midY(st), a.t, NOISE.build);
    }
    const built = advance(sim, 'build');
    if (built) finishBuilding(sim, built.id);
    const down = advance(sim, 'dismantle');
    if (down) finishDismantling(sim, down.id);
    const better = advance(sim, 'upgrade');
    if (better) finishUpgrade(sim, better.id);
  },
  commands: {
    build(sim, { kind, x, y, rot }) {
      const why = canBuild(sim, kind, x, y, rot);
      if (why) say(sim, why);
      else begin(sim, 'build', pack(kind, x, y, rot), STRUCTURES[kind].time);
    },
    dismantle(sim, { id }) {
      const st = atHand(sim, id);
      if (!st) return;
      const why = canDismantle(sim.s, st);
      if (why) say(sim, why);
      else begin(sim, 'dismantle', id, STRUCTURES[st.kind].time * WORK.dismantle);
    },
    upgrade(sim, { id }) {
      const st = atHand(sim, id);
      const next = st ? nextLevel(sim.s, st) : null;
      if (!st) return;
      if (!next) say(sim, 'why.best');
      else if (next.kind !== st.kind) {
        const why = canBuild(sim, next.kind, st.x, st.y, st.rot);
        if (why) say(sim, why);
        else begin(sim, 'build', pack(next.kind, st.x, st.y, st.rot), STRUCTURES[next.kind].time);
      } else if (!canPay(sim.s, next.cost)) say(sim, 'why.material');
      else begin(sim, 'upgrade', id, STRUCTURES[st.kind].time);
    },
  },
  deeds: [mending],
};
