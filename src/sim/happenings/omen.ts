import { dcos, dsin } from '../../core/dmath.ts';
import { DAY } from '../../data/game.ts';
import { WAVES } from '../../data/nights.ts';
import { LIGHT_RULE } from '../../data/zombies.ts';
import { MAP, TILE } from '../../world/grid.ts';
import { Ev } from '../bus.ts';
import { isIndoors, lampLight } from '../light.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import { DT, isNight } from '../time.ts';
import { nightTime } from '../waves.ts';
import { isOpen, near, tileOf, type Point } from './place.ts';

/** Set in `story.flags` as soon as he has been there, so that no saved game sees him twice. */
const SEEN = 'omen';
/** He comes after the second wave of the night has set out and is gone before the fourth one does. */
const AFTER = 1;
const BEFORE = 3;
/** Pixels between him and the player: the edge of the picture. */
const FAR = [166, 174, 158] as const;
/** Up in the picture, the way it is turned when a game begins. */
const UP = -0.96;
/**
 * Free tiles around him, and how much of the way to him leads up or down: 0 is straight to one side. Best is a
 * slanted way, because there both a wide screen and a phone held upright still show all of him.
 */
const TRIES = [
  { room: 3, from: 0.5, to: 0.7 },
  { room: 3, from: 0, to: 0.7 },
  { room: 1, from: 0, to: 1 },
] as const;
/** Closer than this he lets nobody come. */
const SHY = 140;
/** So far he may stand beside the way of the next wave, in radians, the straight way first. */
const BESIDE = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6] as const;
const STAYS = 9;
/** Seconds after which the bell rings. */
const BELL = [0.8, 3.6, 6.4] as const;
/** Seconds until he has melted into the dark. */
const FADE = 0.7;

/**
 * The Shepherd, a night before he comes. He is only a sight and a sound: there is no body in the pool, nobody can
 * hit him, and he does nobody any harm. That is why nothing but `SEEN` has to be saved.
 */
export interface Omen extends Point {
  /** Seconds he has been standing there, and seconds since the last stroke of the bell. */
  t: number;
  rung: number;
  /** 0 as long as he can be seen, growing to 1 while he vanishes. */
  gone: number;
}

const omens = new WeakMap<Sim, Omen>();

/** For the picture: where he stands right now, if he does. */
export const omenOf = (sim: Sim): Readonly<Omen> | undefined => omens.get(sim);

/** Is somebody within so many pixels who should not come near him? */
function isMet(sim: Sim, at: Point, r: number): boolean {
  const { player: p, people } = sim.s;
  if (near(at, p.x, p.y, r)) return true;
  return people.some(o => (o.state === 'follow' || o.state === 'base') && near(at, o.x, o.y, r));
}

/** A house next to him could hide him from one side or another. */
function isWide(sim: Sim, at: Point, tiles: number): boolean {
  const { building } = sim.world;
  const t = tileOf(at.x, at.y);
  for (let y = -tiles; y <= tiles; y++)
    for (let x = -tiles; x <= tiles; x++) if (building[t + y * MAP + x]) return false;
  return true;
}

/** Dark open ground at the edge of the picture, where the next wave comes from. */
function find(sim: Sim, ways: readonly number[]): Point | null {
  const { player: p } = sim.s;
  for (const { room, from, to } of TRIES)
    for (const way of ways)
      for (const beside of BESIDE) {
        const a = way + beside;
        const slant = Math.abs(dcos(a - UP));
        if (slant < from || slant > to) continue;
        for (const far of FAR) {
          const at = { x: Math.round(p.x + dcos(a) * far), y: Math.round(p.y + dsin(a) * far) };
          if (!isOpen(sim, at.x, at.y) || !isWide(sim, at, room) || isMet(sim, at, SHY + TILE / 2)) continue;
          if (lampLight(sim, at.x, at.y) < LIGHT_RULE.dark) return at;
        }
      }
  return null;
}

function appear(sim: Sim): void {
  const { s } = sim;
  const { player: p, base, night } = s;
  if (s.day !== DAY.storyDays - 1 || s.mode === 'endless' || s.story.flags[SEEN] || p.mode === 'sleep') return;
  const { waves } = night;
  if (s.tick % 30 !== 0 || waves.length <= BEFORE || waves[AFTER].state !== 2) return;
  // Best on open ground close to home. When the time is running out, wherever the player may be.
  const last = nightTime(s) > waves[BEFORE].at - STAYS - 1;
  if (!last && (isIndoors(sim, p.x, p.y) || !near(base, p.x, p.y, WAVES.awayAt))) return;
  const next = waves.find(w => w.state !== 2) ?? waves[waves.length - 1];
  const at = find(sim, next.ways);
  if (!at) return;
  s.story.flags[SEEN] = 1;
  omens.set(sim, { ...at, t: 0, rung: 9, gone: 0 });
  say(sim, 'say.shepherdFar');
}

function stand(sim: Sim, o: Omen): void {
  const before = o.t;
  o.t += DT;
  o.rung += DT;
  // Once begun, the bell strikes three times, whether he can still be seen or not.
  BELL.forEach((at, k) => {
    if (before >= at || o.t < at) return;
    o.rung = 0;
    sim.bus.emit(Ev.Bell, o.x, o.y, k + 1);
  });
  if (o.gone > 0) o.gone = Math.min(1, o.gone + DT / FADE);
  else if (o.t >= STAYS || isMet(sim, o, SHY) || lampLight(sim, o.x, o.y) >= LIGHT_RULE.dark) o.gone = DT;
  if (o.gone === 1 && o.t > BELL[2]) omens.delete(sim);
}

/** Once in the ninth night he stands far away in the dark and rings his bell. */
export function omen(sim: Sim): void {
  const o = omens.get(sim);
  if (!isNight(sim.s)) omens.delete(sim);
  else if (o) stand(sim, o);
  else appear(sim);
}
