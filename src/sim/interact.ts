import { clamp } from '../core/dmath.ts';
import { TICKS } from '../data/game.ts';
import { PLAYER } from '../data/player.ts';
import { sees } from '../world/cast.ts';
import { EDGE_BLOCKS } from '../world/grid.ts';
import { Btn } from './input.ts';
import { Ev } from './bus.ts';
import { isInner } from './hurt.ts';
import { nextPlace } from './loot.ts';
import { isBeset } from './near.ts';
import { ahead } from './reach.ts';
import type { Deed, Sim, System, Target } from './sim.ts';
import type { Focus } from './state.ts';
import { DT } from './time.ts';

/** Labels that only say why nothing can be done here. No key belongs in front of them. */
export const REASONS: ReadonlySet<string> = new Set(['act.locked', 'act.needBar', 'act.blocked', 'do.short']);

let deeds = new Map<string, Deed>();

/** Called once with all systems; collects everything the player can do near something. */
export function collectDeeds(systems: readonly System[]): void {
  deeds = new Map(systems.flatMap(s => s.deeds ?? []).map(d => [d.kind, d]));
}

/** Walls between the player and a thing keep hands off; doors and windows themselves are fine. */
export function withinReach(sim: Sim, x: number, y: number, reach: number = PLAYER.reach): boolean {
  const { player: p } = sim.s;
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d > reach) return false;
  if (d < 12) return true;
  // Look at a point a little before the thing, so furniture against a wall still counts.
  const k = (d - 9) / d;
  return sees(sim.world, p.x, p.y, p.x + dx * k, p.y + dy * k, EDGE_BLOCKS);
}

/** Cosine of the angle within which something counts as the thing the player is looking at. */
const MEANT = 0.77;

/** With one of the dead this near nobody means to read, to rummage or to turn a lamp while there is a door to close. */
const DANGER = 80;
const LEISURE: ReadonlySet<string> = new Set([
  ...['note', 'search', 'body', 'refit', 'trunk', 'lamp', 'listen', 'trade', 'job', 'safe', 'talk', 'bed'],
  ...['pet', 'feed', 'water', 'fish', 'tea', 'forage', 'chop', 'cook', 'harvest'],
]);

/** What the player looks at comes first. Only without that the nearest thing of the most urgent kind is offered. */
function look(sim: Sim): Focus | null {
  const { player: p } = sim.s;
  const danger = isBeset(sim.s, p.x, p.y, DANGER);
  let best: Target | null = null;
  let score = Infinity;
  for (const d of deeds.values()) {
    const f = d.find(sim, p.x, p.y, PLAYER.reach);
    if (!f) continue;
    const dx = f.x - p.x;
    const dy = f.y - p.y;
    const later = (f.calls || ahead(sim, f.x, f.y) >= MEANT ? 0 : 1e5) + (danger && LEISURE.has(d.kind) ? 2e5 : 0);
    const v = later + f.rank * 1000 + Math.sqrt(dx * dx + dy * dy);
    if (v < score) {
      score = v;
      best = f;
    }
  }
  if (!best) return null;
  const { rank: _rank, calls: _calls, ...focus } = best;
  return focus;
}

/** Searching goes on from one place to the next for as long as the key is held. */
const SERIES: ReadonlySet<string> = new Set(['search', 'body']);
/** Games in which the key is still held after such a search. */
const searching = new WeakSet<Sim>();

function begin(sim: Sim, f: Focus): void {
  const { player: p, story } = sim.s;
  const keeps = deeds.get(f.kind)?.keeps ?? '';
  p.focus = f;
  p.action = { kind: 'deed:' + f.kind, id: f.id, t: (story.flags[keeps] ?? 0) / TICKS, total: f.hold, slot: -1 };
  p.mode = 'act';
  if (f.kind === 'search') sim.bus.emit(Ev.SearchStart, f.x, f.y);
}

/** On to the next place, unless there is something to look at, no room left in the bag, or one of the dead is near. */
function goOn(sim: Sim, kind: string): void {
  const { player: p } = sim.s;
  if (p.box || !p.slots.includes(null) || isBeset(sim.s, p.x, p.y, DANGER)) return;
  const f = nextPlace(sim, kind);
  if (f && withinReach(sim, f.x, f.y, PLAYER.reach + 10)) begin(sim, f);
}

/** The interact key: finds what is near, counts the holding time and does the deed. */
export const interact: System = {
  name: 'interact',
  init(sim) {
    sim.s.player.focus = null;
  },
  step(sim) {
    const { s, input } = sim;
    const { player: p } = s;
    const free = p.mode === 'free' && p.vehicle < 0;
    const working = p.action?.kind.startsWith('deed:') ?? false;
    const held = (input.buttons & Btn.Interact) !== 0;
    if (!held) searching.delete(sim);
    if (!free && !working) {
      p.focus = null;
      return;
    }
    if (working) {
      const a = p.action!;
      const deed = deeds.get(a.kind.slice(5));
      const f = p.focus;
      if (
        !deed ||
        !held ||
        !f ||
        !withinReach(sim, f.x, f.y, PLAYER.reach + 10) ||
        deed.during?.(sim, a.id) === false
      ) {
        p.action = null;
        p.mode = 'free';
        return;
      }
      a.t = clamp(a.t + DT, 0, a.total);
      if (deed.keeps) s.story.flags[deed.keeps] = Math.round(a.t * TICKS);
      if (a.t < a.total) return;
      p.action = null;
      p.mode = 'free';
      deed.done(sim, a.id);
      if (!SERIES.has(deed.kind)) return;
      searching.add(sim);
      goOn(sim, deed.kind);
      return;
    }
    if (s.tick % 4 === 0 || (sim.pressed & Btn.Interact) !== 0) p.focus = look(sim);
    if (searching.has(sim) && s.tick % 4 === 0) goOn(sim, 'body');
    if ((sim.pressed & Btn.Interact) === 0 || !p.focus) return;
    const f = p.focus;
    const deed = deeds.get(f.kind);
    if (!deed) return;
    if (f.hold <= 0) {
      deed.done(sim, f.id);
      return;
    }
    begin(sim, f);
  },
  on: {
    [Ev.Hurt](sim, e) {
      const { player: p } = sim.s;
      if (p.mode === 'act' && !isInner(sim.bus.c(e))) {
        p.mode = 'free';
        p.action = null;
      }
    },
  },
};
