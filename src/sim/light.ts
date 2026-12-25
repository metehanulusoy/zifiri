import { clamp, dcos, dsin, PI } from '../core/dmath.ts';
import { DIMMED, FIRELIGHT, LIGHTS, type LightKind } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { LIGHT_RULE } from '../data/zombies.ts';
import { castRay } from '../world/cast.ts';
import { Edge, EDGE_OPAQUE, MAP, TILE, type World } from '../world/grid.ts';
import { hasSkill } from './bag.ts';
import type { Sim } from './sim.ts';
import { daylight } from './time.ts';

/** One lamp, flame or beam as the rules see it. The picture draws the same list. */
export interface Lamp {
  kind: LightKind;
  x: number;
  y: number;
  range: number;
  dx: number;
  dy: number;
  /** Cosine of half the cone, -2 for a round glow. */
  cos: number;
  /** Structure, patch or vehicle it belongs to, -1 for the player. */
  id: number;
  /** 0..1 while a floodlight warms up or cools down. */
  glow: number;
}

/** Is filled anew again and again without making new lamps. */
interface Lamps {
  readonly list: Lamp[];
  n: number;
}

/** What the rules of this tenth of a second go by. Nobody else may write into it. */
const ruling: Lamps = { list: [], n: 0 };
/** For everybody who only looks on. */
const passing: Lamps = { list: [], n: 0 };

function add(
  to: Lamps,
  kind: LightKind,
  x: number,
  y: number,
  angle: number,
  id: number,
  range: number = LIGHTS[kind].range,
  extraCone = 0,
  glow = 1,
): void {
  if (to.n === to.list.length) to.list.push({ kind, x, y, range, dx: 1, dy: 0, cos: -2, id, glow });
  const l = to.list[to.n++];
  const { cone } = LIGHTS[kind];
  l.kind = kind;
  l.x = x;
  l.y = y;
  l.range = range;
  l.id = id;
  l.glow = glow;
  l.dx = dcos(angle);
  l.dy = dsin(angle);
  l.cos = cone >= 360 ? -2 : dcos(((cone + extraCone) / 360) * PI);
}

function gather(sim: Sim, to: Lamps): Lamps {
  const { s, world } = sim;
  const { player: p } = s;
  to.n = 0;
  const wide = hasSkill(s, 'wideBeam') ? SKILLS.wideBeam.value : 0;
  if (p.light.on && p.light.charge > 0 && p.mode !== 'dead' && s.vehicles[p.vehicle]?.kind !== 'truck')
    if (p.light.dim)
      add(to, 'flashlight', p.x, p.y, p.angle, -1, DIMMED.range, 0, DIMMED.peak / LIGHTS.flashlight.peak);
    else add(to, 'flashlight', p.x, p.y, p.angle, -1);
  if (p.torch > 0) add(to, 'torch', p.x, p.y, 0, -1);
  for (const st of s.structures) {
    if (!st) continue;
    const x = st.x * TILE + TILE / 2;
    const y = st.y * TILE + TILE / 2;
    if (st.kind === 'projector' && st.fuel > 0)
      add(to, 'projector', x, y, st.angle, st.id, undefined, wide, st.fuel);
    else if (st.kind === 'campfire' && st.fuel > 0) add(to, 'campfire', x, y, 0, st.id);
    else if (st.kind === 'torchStand' && st.fuel > 0) add(to, 'torch', x, y, 0, st.id);
  }
  for (const q of s.patches) {
    if (q.kind === 'flare') add(to, 'flare', q.x, q.y, 0, -1);
    else if (q.kind === 'candle') add(to, 'candle', q.x, q.y, 0, -1);
    else if (q.kind === 'fire') add(to, 'torch', q.x, q.y, 0, -1, q.radius + 46);
  }
  for (const v of s.vehicles) {
    if (v.kind !== 'truck' || !v.lights || (v.battery <= 0 && !v.engine)) continue;
    const c = dcos(v.angle);
    const d = dsin(v.angle);
    add(to, 'headlight', v.x + c * 20 - d * 5, v.y + d * 20 + c * 5, v.angle, v.id);
    if (v.spot) add(to, 'projector', v.x + c * 4, v.y + d * 4, v.angle, v.id, 200);
  }
  if (s.base.street)
    for (const l of world.lamps) if (s.edits.get(LAMP_KEY + l.prop) === 1) add(to, 'street', l.x, l.y, 0, l.prop);
  return to;
}

/** All burning lights. The list is reused: read it, do not keep it. */
export const collectLamps = (sim: Sim): { readonly list: readonly Lamp[]; readonly n: number } =>
  gather(sim, passing);

/** Street lamps wired to the base are remembered next to the other world edits. */
export const LAMP_KEY = 7 * (1 << 20);

const stamp = new Int32Array(MAP * MAP).fill(-1);
const level = new Float32Array(MAP * MAP);
let owner: Sim | null = null;
/** The tenth of a second for which the ruling lamps were gathered. */
let gathered = -1;

/** Strength of one lamp at a point, without looking at walls. */
function strength(l: Lamp, x: number, y: number): number {
  const ex = x - l.x;
  const ey = y - l.y;
  const q = (ex * ex + ey * ey) / (l.range * l.range);
  if (q >= 1) return 0;
  let v = LIGHTS[l.kind].peak * l.glow * (1 - 0.85 * q);
  if (l.cos > -1) {
    const d = Math.sqrt(ex * ex + ey * ey);
    if (d > 6) {
      const k = ((ex * l.dx + ey * l.dy) / d - l.cos) / ((1 - l.cos) * 0.15);
      v *= clamp(k, 0, 1);
    }
  }
  return v;
}

function isShaded(sim: Sim, l: Lamp, x: number, y: number): boolean {
  const ex = x - l.x;
  const ey = y - l.y;
  const d = Math.sqrt(ex * ex + ey * ey);
  return d > 10 && castRay(sim.world, l.x, l.y, ex / d, ey / d, d, EDGE_OPAQUE) < d - 5;
}

/** True where the light of the base can reach, whether its switches are up right now or not. */
export function canBeLit(sim: Sim, x: number, y: number): boolean {
  const { s, world } = sim;
  passing.n = 0;
  const wide = hasSkill(s, 'wideBeam') ? SKILLS.wideBeam.value : 0;
  for (const st of s.structures)
    if (st?.kind === 'projector')
      add(passing, 'projector', st.x * TILE + TILE / 2, st.y * TILE + TILE / 2, st.angle, st.id, undefined, wide);
  for (const l of world.lamps) if (s.edits.has(LAMP_KEY + l.prop)) add(passing, 'street', l.x, l.y, 0, l.prop);
  const { list, n } = passing;
  for (let k = 0; k < n; k++)
    if (strength(list[k], x, y) >= LIGHT_RULE.dark && !isShaded(sim, list[k], x, y)) return true;
  return false;
}

/** Light level 0..1 in the middle of the tile around a point. */
function shine(sim: Sim, { list, n }: Lamps, x: number, y: number): number {
  const cx = Math.floor(x / TILE) * TILE + TILE / 2;
  const cy = Math.floor(y / TILE) * TILE + TILE / 2;
  let sum = 0;
  let fire = 0;
  for (let k = 0; k < n && sum < 1; k++) {
    const l = list[k];
    const v = strength(l, cx, cy);
    if (v <= 0 || isShaded(sim, l, cx, cy)) continue;
    if (FIRELIGHT.kinds.includes(l.kind)) fire += v;
    else sum += v;
  }
  return Math.min(1, sum + Math.min(FIRELIGHT.most, fire));
}

/**
 * Light level 0..1 on a tile from lamps and fire. Worked out ten times a second, only where somebody asks.
 * For the rules alone: who only looks on takes `lightSeen`, or a question of his would change the answers.
 */
export function lampLight(sim: Sim, x: number, y: number): number {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) return 0;
  if (owner !== sim) {
    owner = sim;
    stamp.fill(-1);
    gathered = -1;
  }
  const i = ty * MAP + tx;
  const now = Math.floor(sim.s.tick / 6);
  if (stamp[i] === now) return level[i];
  stamp[i] = now;
  if (gathered !== now) {
    gathered = now;
    gather(sim, ruling);
  }
  return (level[i] = shine(sim, ruling, x, y));
}

export function isIndoors(sim: Sim, x: number, y: number): boolean {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  return tx >= 0 && ty >= 0 && tx < MAP && ty < MAP && sim.world.building[ty * MAP + tx] !== 0;
}

/** Is there a room at this point, and not a single window in its walls? */
export function isWindowless(w: World, x: number, y: number): boolean {
  const id = w.room[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)];
  const r = id === 0 ? undefined : w.rooms.find(q => q.id === id);
  if (!r) return false;
  const glass = (kind: number): boolean =>
    kind === Edge.Window || kind === Edge.WindowBroken || kind === Edge.Shop || kind === Edge.ShopBroken;
  for (let i = r.x; i < r.x + r.w; i++)
    if (glass(w.edgeN[r.y * MAP + i]) || glass(w.edgeN[(r.y + r.l) * MAP + i])) return false;
  for (let j = r.y; j < r.y + r.l; j++)
    if (glass(w.edgeW[j * MAP + r.x]) || glass(w.edgeW[j * MAP + r.x + r.w])) return false;
  return true;
}

/** Is a window or open door letting the day in next to this point? */
function nearWindow(sim: Sim, x: number, y: number): boolean {
  const reach = 40;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const d = castRay(sim.world, x, y, dx, dy, reach, EDGE_OPAQUE);
    if (d >= reach && !isIndoors(sim, x + dx * reach, y + dy * reach)) return true;
  }
  return false;
}

/** What the light rule sees at a point: lamps plus, by day, the sky or a window. */
export const lightAt = (sim: Sim, x: number, y: number): number => withDay(sim, x, y, lampLight(sim, x, y));

/** The same for whoever only looks on: a picture, a helping hand, a player that is a program. */
export const lightSeen = (sim: Sim, x: number, y: number): number =>
  withDay(sim, x, y, shine(sim, gather(sim, passing), x, y));

function withDay(sim: Sim, x: number, y: number, lamp: number): number {
  const day = daylight(sim.s);
  if (day <= 0 || lamp >= 1) return lamp;
  if (!isIndoors(sim, x, y)) return Math.min(1, lamp + day);
  return nearWindow(sim, x, y) ? Math.min(1, lamp + day * 0.4) : lamp;
}

/** By day and in the open only the daylight row of the rule counts. */
export function inDaylight(sim: Sim, x: number, y: number): boolean {
  return daylight(sim.s) > 0.6 && !isIndoors(sim, x, y);
}
