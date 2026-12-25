import type { Game } from '../../src/app/app.ts';
import { ticksAt } from '../../src/app/address.ts';
import { QUEST_IDS, type QuestId } from '../../src/data/quests.ts';
import { BAG, type ItemId } from '../../src/data/items.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { isFree } from '../../src/sim/collide.ts';
import { household } from '../../src/sim/economy/places.ts';
import { Who } from '../../src/sim/gridmap.ts';
import { spotsOf } from '../../src/sim/happenings/place.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { nightLength } from '../../src/sim/time.ts';
import { TILT } from '../../src/input/math.ts';
import { MAP, TILE } from '../../src/world/grid.ts';

const sim = (): Sim => (window as unknown as { zifiri: Game }).zifiri.sim!;
const houseAt = (x: number, y: number): number =>
  sim().world.building[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)];

export type At = readonly [number, number];

/** What the test wants to know after every press. */
export function look() {
  const { zifiri } = window as unknown as { zifiri: Game };
  const { s } = sim();
  const p = s.player;
  return {
    quest: QUEST_IDS[s.story.quest] as QuestId,
    screen: zifiri.ui.current as string | null,
    mode: p.mode as string,
    does: p.focus?.label ?? '',
    flags: { ...s.story.flags } as Record<string, number>,
    over: s.over as string,
    ending: s.ending as string,
    story: s.mode as string,
    day: s.day,
    t: s.t,
    people: household(s),
    kinds: s.structures.filter(q => q !== null).map(q => q.kind as string),
    carrying: p.carrying,
    vehicle: p.vehicle,
    x: p.x,
    y: p.y,
  };
}

/** Lays the page of the skills and the lines for developers aside. */
export function begin(): void {
  const { screen } = (window as unknown as { zifiri: Game }).zifiri;
  screen.over = null;
  Object.assign(sim().s.player, { xp: 0, picks: 0, offer: [] });
}

/** Everybody within this many pixels lies down. The story is meant here, not the fight. */
export function calm(x: number, y: number, r = 300): void {
  const { zombies: z } = sim().s;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && (z.x[i] - x) ** 2 + (z.y[i] - y) ** 2 < r * r) z.alive[i] = 0;
}

/** Sets the player beside a point, in the same room, with his face to it. */
export function carry(x: number, y: number, near = 12): At {
  const world = sim();
  const { player: p } = world.s;
  let best: At = [x, y];
  let score = Infinity;
  for (let r = near; r <= near + 14; r += 2)
    for (let a = 0; a < 32; a++) {
      const px = x + Math.cos((a * Math.PI) / 16) * r;
      const py = y + Math.sin((a * Math.PI) / 16) * r;
      if (!isFree(world, px, py, 5, Who.Friend)) continue;
      const v = r + (houseAt(px, py) === houseAt(x, y) ? 0 : 100);
      if (v < score) [score, best] = [v, [px, py]];
    }
  calm(x, y);
  Object.assign(p, { x: best[0], y: best[1], hp: 100, infection: 0, food: 90, water: 90 });
  return best;
}

export const spots = (kind: string): At[] => spotsOf(sim().world, kind).map(q => [q.x, q.y] as const);

/** Puts something into the bag, never into the hand. */
export function give(id: ItemId, n = 1): void {
  const { slots } = sim().s.player;
  const at = slots.findIndex((q, i) => i >= BAG.hot && q === null);
  slots[at < 0 ? slots.length - 1 : at] = makeStack(id, n);
}

export function person(role: string): { at: At; id: number; state: string; hurt: boolean } | null {
  const p = sim().s.people.find(q => q.role === role && q.state !== 'dead' && q.state !== 'gone');
  return p ? { at: [p.x, p.y], id: p.id, state: p.state, hurt: p.hurt } : null;
}

/** Brings somebody who follows along to where the player is. */
export function bring(id: number): void {
  const { people, player } = sim().s;
  const p = people.find(q => q.id === id);
  if (p) Object.assign(p, { x: player.x + 10, y: player.y + 6 });
}

/** Where the truck stands and where its bonnet is. */
export function truck(): { at: At; hood: At } {
  const v = sim().s.vehicles.find(q => q.kind === 'truck')!;
  return { at: [v.x, v.y], hood: [v.x + Math.cos(v.angle) * 34, v.y + Math.sin(v.angle) * 34] };
}

export const home = (): At => [sim().s.base.x, sim().s.base.y];

/** The place of a structure at home. */
export function structure(kind: string): At | null {
  const st = sim().s.structures.find(q => q?.kind === kind);
  return st ? [st.x * TILE + 8, st.y * TILE + 8] : null;
}

export function jump(quest: QuestId): void {
  sim().s.story.quest = QUEST_IDS.indexOf(quest);
}

/** Nothing hurts the player any more: a base of the first day would not stand the tenth night. */
export function shield(): void {
  sim().debug.god = true;
}

export function flag(name: string, n = 1): void {
  sim().s.story.flags[name] = n;
}

/** The base as somebody has it who took care of it for ten days. */
export function settle(level: number, people: number): void {
  const { s } = sim();
  s.base.level = level;
  for (const p of s.people) {
    if (household(s) >= people) break;
    if (p.state === 'waiting') Object.assign(p, { state: 'base', x: s.base.x + 20, y: s.base.y + 10, hurt: false });
  }
}

/** Sets the clock, a little earlier when something has to happen at the full hour. */
export function clock(day: number, hour: number, early = 0): void {
  const { s } = sim();
  s.day = day;
  s.t = ticksAt(hour, nightLength(s)) - early;
}

/** Where on the page the mouse has to be to look from the player towards a place of the town. */
export function pointAt(x: number, y: number): At {
  const { screen } = (window as unknown as { zifiri: Game }).zifiri;
  const { player: p } = sim().s;
  const eye = { angle: 0, px: 0, py: 0, scale: 1, inVehicle: false };
  screen.aim(eye);
  const box = screen.surface.getBoundingClientRect();
  const a = screen.stage!.cam.angle;
  const [dx, dy] = [x - p.x, y - p.y];
  const u = dx * Math.cos(a) - dy * Math.sin(a);
  const v = (dx * Math.sin(a) + dy * Math.cos(a)) * TILT;
  return [box.left + eye.px + u * eye.scale, box.top + eye.py + v * eye.scale];
}
