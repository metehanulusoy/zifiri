import { clamp, dcos, dsin, PI } from '../core/dmath.ts';
import { DIMMED, LIGHTS, type LightKind } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { LIGHT_RULE } from '../data/zombies.ts';
import { castRay } from '../world/cast.ts';
import { EDGE_OPAQUE, MAP, TILE } from '../world/grid.ts';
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

const lamps: Lamp[] = [];
let count = 0;

function add(
  kind: LightKind,
  x: number,
  y: number,
  angle: number,
  id: number,
  range: number = LIGHTS[kind].range,
  extraCone = 0,
  glow = 1,
): void {
  if (count === lamps.length) lamps.push({ kind, x, y, range, dx: 1, dy: 0, cos: -2, id, glow });
  const l = lamps[count++];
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

/** All burning lights. The list is reused: read it, do not keep it. */
export function collectLamps(sim: Sim): { list: readonly Lamp[]; n: number } {
  const { s, world } = sim;
  const { player: p } = s;
  count = 0;
  const wide = hasSkill(s, 'wideBeam') ? SKILLS.wideBeam.value : 0;
  if (p.light.on && p.light.charge > 0 && p.mode !== 'dead' && s.vehicles[p.vehicle]?.kind !== 'truck')
    if (p.light.dim)
      add('flashlight', p.x, p.y, p.angle, -1, DIMMED.range, 0, DIMMED.peak / LIGHTS.flashlight.peak);
    else add('flashlight', p.x, p.y, p.angle, -1);
  if (p.torch > 0) add('torch', p.x, p.y, 0, -1);
  for (const st of s.structures) {
    if (!st) continue;
    const x = st.x * TILE + TILE / 2;
    const y = st.y * TILE + TILE / 2;
    if (st.kind === 'projector' && st.fuel > 0) add('projector', x, y, st.angle, st.id, undefined, wide, st.fuel);
    else if (st.kind === 'campfire' && st.fuel > 0) add('campfire', x, y, 0, st.id);
    else if (st.kind === 'torchStand' && st.fuel > 0) add('torch', x, y, 0, st.id);
  }
  for (const q of s.patches) {
    if (q.kind === 'flare') add('flare', q.x, q.y, 0, -1);
    else if (q.kind === 'candle') add('candle', q.x, q.y, 0, -1);
    else if (q.kind === 'fire') add('torch', q.x, q.y, 0, -1, q.radius + 46);
  }
  for (const v of s.vehicles) {
    if (v.kind !== 'truck' || !v.lights || (v.battery <= 0 && !v.engine)) continue;
    const c = dcos(v.angle);
    const d = dsin(v.angle);
    add('headlight', v.x + c * 20 - d * 5, v.y + d * 20 + c * 5, v.angle, v.id);
    if (v.spot) add('projector', v.x + c * 4, v.y + d * 4, v.angle, v.id, 200);
  }
  if (s.base.street)
    for (const l of world.lamps) if (s.edits.get(LAMP_KEY + l.prop) === 1) add('street', l.x, l.y, 0, l.prop);
  return { list: lamps, n: count };
}

/** Street lamps wired to the base are remembered next to the other world edits. */
export const LAMP_KEY = 7 * (1 << 20);

const stamp = new Int32Array(MAP * MAP).fill(-1);
const level = new Float32Array(MAP * MAP);
let owner: Sim | null = null;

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
  count = 0;
  const wide = hasSkill(s, 'wideBeam') ? SKILLS.wideBeam.value : 0;
  for (const st of s.structures)
    if (st?.kind === 'projector')
      add('projector', st.x * TILE + TILE / 2, st.y * TILE + TILE / 2, st.angle, st.id, undefined, wide);
  for (const l of world.lamps) if (s.edits.has(LAMP_KEY + l.prop)) add('street', l.x, l.y, 0, l.prop);
  for (let k = 0; k < count; k++)
    if (strength(lamps[k], x, y) >= LIGHT_RULE.dark && !isShaded(sim, lamps[k], x, y)) return true;
  return false;
}

/** Light level 0..1 on a tile from lamps and fire. Worked out ten times a second, only where somebody asks. */
export function lampLight(sim: Sim, x: number, y: number): number {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) return 0;
  if (owner !== sim) {
    owner = sim;
    stamp.fill(-1);
  }
  const i = ty * MAP + tx;
  const now = Math.floor(sim.s.tick / 6);
  if (stamp[i] === now) return level[i];
  stamp[i] = now;
  const cx = tx * TILE + TILE / 2;
  const cy = ty * TILE + TILE / 2;
  let sum = 0;
  const { list, n } = lampsNow(sim, now);
  for (let k = 0; k < n && sum < 1; k++) {
    const l = list[k];
    const v = strength(l, cx, cy);
    if (v <= 0) continue;
    const ex = cx - l.x;
    const ey = cy - l.y;
    const d = Math.sqrt(ex * ex + ey * ey);
    if (d > 10 && castRay(sim.world, l.x, l.y, ex / d, ey / d, d, EDGE_OPAQUE) < d - 5) continue;
    sum += v;
  }
  return (level[i] = Math.min(1, sum));
}

let lampStamp = -1;
let lampOwner: Sim | null = null;
let lampList: { list: readonly Lamp[]; n: number } = { list: lamps, n: 0 };

function lampsNow(sim: Sim, now: number): { list: readonly Lamp[]; n: number } {
  if (lampStamp !== now || lampOwner !== sim) {
    lampStamp = now;
    lampOwner = sim;
    lampList = collectLamps(sim);
  }
  return lampList;
}

export function isIndoors(sim: Sim, x: number, y: number): boolean {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  return tx >= 0 && ty >= 0 && tx < MAP && ty < MAP && sim.world.building[ty * MAP + tx] !== 0;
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
export function lightAt(sim: Sim, x: number, y: number): number {
  const lamp = lampLight(sim, x, y);
  const day = daylight(sim.s);
  if (day <= 0 || lamp >= 1) return lamp;
  if (!isIndoors(sim, x, y)) return Math.min(1, lamp + day);
  return nearWindow(sim, x, y) ? Math.min(1, lamp + day * 0.4) : lamp;
}

/** By day and in the open only the daylight row of the rule counts. */
export function inDaylight(sim: Sim, x: number, y: number): boolean {
  return daylight(sim.s) > 0.6 && !isIndoors(sim, x, y);
}
