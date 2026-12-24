import { DAY } from '../../data/game.ts';
import { ITEMS, MATERIALS, type ItemId } from '../../data/items.ts';
import { PEOPLE } from '../../data/people.ts';
import { RECIPES, type Recipe } from '../../data/recipes.ts';
import { STRUCTURES } from '../../data/structures.ts';
import { WEAPONS, WEAPON_IDS } from '../../data/weapons.ts';
import { LABOUR, WANTED } from '../../data/who.ts';
import { MAP, TILE } from '../../world/grid.ts';
import { countIn, makeStack } from '../bag.ts';
import { Ev } from '../bus.ts';
import { isFree } from '../collide.ts';
import { itemIndex } from '../economy/ids.ts';
import { atHome, isHome, midX, midY } from '../economy/places.ts';
import { structureKey, tilesOf, Who } from '../gridmap.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Person, Structure } from '../state.ts';
import { DT, isNight } from '../time.ts';
import type { Hearth, Mind } from './mind.ts';
import { buildingAt, fact, nameKey, note } from './roster.ts';
import { chests, fetch, ownStructure, putAway, stored } from './stores.ts';
import { faceTo, isLost, paceOf, walkTo } from './walk.ts';

const AWAKE = DAY.dawn + DAY.day + DAY.dusk;
/** Values of Mind.job besides structure numbers: at the bench, and finished for today. */
const BENCH = -2;
const DONE = -3;

/** Health points somebody can still put into the walls today. A mechanic in the house doubles it for all. */
export function handsFor(s: GameState): number {
  const share = Math.max(0, 1 - s.t / AWAKE);
  return PEOPLE.repairPerDay * share * (atHome(s, 'mechanic') ? PEOPLE.mechanicRepair : 1);
}

/** Where to stand at a structure: in the house when possible, else on the nearer side. */
function standAt(sim: Sim, p: Person, st: Structure): { x: number; y: number } | null {
  const { base } = sim.s;
  const home = buildingAt(sim.world, base.x, base.y);
  const t = st.y * MAP + st.x;
  const tiles = STRUCTURES[st.kind].place === 'edge' ? tilesOf(structureKey(st)) : [t + 1, t - 1, t + MAP, t - MAP];
  let best: { x: number; y: number } | null = null;
  let score = Infinity;
  for (const q of tiles) {
    const x = (q % MAP) * TILE + TILE / 2;
    const y = Math.floor(q / MAP) * TILE + TILE / 2;
    if (!isFree(sim, x, y, 3.5, Who.Friend)) continue;
    const outside = home !== 0 && buildingAt(sim.world, x, y) !== home;
    const v = (x - p.x) ** 2 + (y - p.y) ** 2 + (outside ? 1e6 : 0);
    if (v >= score) continue;
    score = v;
    best = { x, y };
  }
  return best;
}

/** The structure that needs a hammer most: half broken ones first, then the nearest. */
function worst(sim: Sim, h: Hearth, p: Person, m: Mind): number {
  const { s } = sim;
  let best = -1;
  let score = Infinity;
  for (const st of s.structures) {
    if (!st || st.id === m.skip || st.kind === 'spikes') continue;
    const share = st.hp / STRUCTURES[st.kind].hp;
    if (share > 0.995 || !isHome(s, st)) continue;
    // Two people do not hammer on the same board.
    if (s.people.some(q => q !== p && q.state === 'base' && q.job === 'repair' && h.minds[q.id]?.job === st.id))
      continue;
    const v = Math.sqrt((midX(st) - p.x) ** 2 + (midY(st) - p.y) ** 2) + (share < LABOUR.urgent ? 0 : 1000);
    if (v >= score) continue;
    score = v;
    best = st.id;
  }
  return best;
}

/** Hammering away at the damage of the night until the day's strength is used up. Returns false without work. */
export function repair(sim: Sim, h: Hearth, p: Person, m: Mind): boolean {
  const { s } = sim;
  if (isNight(s) || fact(s, p, 'hands') <= 0) return false;
  let st = m.job >= 0 ? s.structures[m.job] : null;
  if (!st || st.hp >= STRUCTURES[st.kind].hp) {
    if (s.tick % 20 !== p.id % 20) return st !== null;
    m.job = worst(sim, h, p, m);
    st = m.job >= 0 ? s.structures[m.job] : null;
    const at = st && standAt(sim, p, st);
    if (!st || !at) {
      if (st) m.skip = st.id;
      m.job = -1;
      return false;
    }
    p.tx = at.x;
    p.ty = at.y;
    m.moving = false;
  }
  if (!walkTo(sim, h, p, m, p.tx, p.ty, paceOf(p, false), 4)) {
    m.doing = 'stand';
    if (isLost(m)) {
      m.skip = st.id;
      m.job = -1;
      m.fails = 0;
    }
    return true;
  }
  m.doing = 'hammer';
  faceTo(p, midX(st), midY(st));
  m.beat -= DT;
  if (m.beat <= 0) stroke(sim, p, m, st);
  return true;
}

function stroke(sim: Sim, p: Person, m: Mind, st: Structure): void {
  const { s, bus, grid } = sim;
  const full = STRUCTURES[st.kind].hp;
  const pace = LABOUR.repair * (atHome(s, 'mechanic') ? PEOPLE.mechanicRepair : 1);
  const hands = fact(s, p, 'hands');
  const gain = Math.min(pace * LABOUR.stroke, hands, full - st.hp);
  m.beat = LABOUR.stroke;
  m.struck = s.tick;
  st.hp += gain;
  note(s, p, 'hands', hands - gain);
  bus.emit(Ev.Repairing, midX(st), midY(st));
  if (st.hp < full - 0.01) return;
  st.hp = full;
  m.job = -1;
  m.skip = -1;
  // The horde looks for weak spots; it has to notice that this one is gone.
  grid.version++;
  bus.emit(Ev.Repaired, midX(st), midY(st), st.id);
}

/** Is there a weapon in the house or in the player's hands that fires this? */
function isShot(s: GameState, id: ItemId): boolean {
  if (id === 'nails' && s.structures.some(st => st?.kind === 'turret' && isHome(s, st))) return true;
  return WEAPON_IDS.some(w => {
    const def = WEAPONS[w];
    return (
      def.type === 'gun' &&
      def.ammo === id &&
      (countIn(s.player.slots, w) > 0 || chests(s).some(slots => countIn(slots, w) > 0))
    );
  });
}

/** Can this be made at home with what lies in the chests? */
function makeable(s: GameState, r: Recipe): boolean {
  if (r.at >= 4) {
    if (!ownStructure(s, 'infirmary') || (r.at === 5 && !atHome(s, 'doctor'))) return false;
  } else if (r.at > 0 && (ownStructure(s, 'workbench')?.level ?? 0) < r.at) return false;
  if (r.from && stored(s, r.from) < 1) return false;
  return MATERIALS.every(m => !r.cost[m] || stored(s, m) >= r.cost[m]);
}

/** What the house needs most and has the material for, or null. */
export function nextPiece(s: GameState): Recipe | null {
  for (const { id, want } of WANTED) {
    const r = RECIPES.find(q => q.id === id);
    if (!r || stored(s, r.makes) + countIn(s.player.slots, r.makes) >= want) continue;
    if (ITEMS[r.makes].group === 'ammo' && !isShot(s, r.makes)) continue;
    if (makeable(s, r)) return r;
  }
  return null;
}

/** One useful thing a day, made where the tools are. Returns false when there is nothing to do. */
export function craft(sim: Sim, h: Hearth, p: Person, m: Mind): boolean {
  const { s } = sim;
  if (isNight(s) || m.job === DONE) return false;
  if (m.job !== BENCH) {
    if (s.tick % 30 !== p.id % 30) return false;
    if (fact(s, p, 'made') === s.day) {
      m.job = DONE;
      return false;
    }
    const r = nextPiece(s);
    if (!r) return false;
    const bench = r.at >= 4 ? ownStructure(s, 'infirmary') : ownStructure(s, 'workbench');
    const at = bench && standAt(sim, p, bench);
    p.tx = at ? at.x : p.x;
    p.ty = at ? at.y : p.y;
    m.job = BENCH;
    m.worked = 0;
    m.moving = false;
  }
  if (!walkTo(sim, h, p, m, p.tx, p.ty, paceOf(p, false), 4) && !isLost(m)) {
    m.doing = 'stand';
    return true;
  }
  m.doing = 'craft';
  m.worked += DT;
  if (m.worked < LABOUR.craft) return true;
  m.job = -1;
  m.fails = 0;
  const r = nextPiece(s);
  if (!r) return false;
  for (const id of MATERIALS) if (r.cost[id]) fetch(s, id, r.cost[id]);
  if (r.from) fetch(s, r.from, 1);
  putAway(sim, { ...makeStack(r.makes), n: r.n }, p.x, p.y);
  note(s, p, 'made', s.day);
  sim.bus.emit(Ev.Crafted, p.x, p.y, itemIndex(r.makes));
  say(sim, 'people.made', { item: `@item.${r.makes}`, n: r.n, name: nameKey(p) });
  return false;
}
