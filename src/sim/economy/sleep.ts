import { dcos, dsin, TAU } from '../../core/dmath.ts';
import { HOME } from '../../data/loot.ts';
import { NEEDS, PLAYER } from '../../data/player.ts';
import { WAVES } from '../../data/nights.ts';
import { EDGE_BLOCKS, MAP, TILE } from '../../world/grid.ts';
import { sees } from '../../world/cast.ts';
import { Ev } from '../bus.ts';
import { isFree } from '../collide.ts';
import { edgeBetween, edgeStops, Who } from '../gridmap.ts';
import { Btn } from '../input.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import { ZState, type GameState, type Structure } from '../state.ts';
import { DT, NIGHT_START } from '../time.ts';
import { midX, midY, structure } from './places.ts';

/** Is a zombie that is on its feet closer to the point than this? With `busy` only those that are after something. */
function awakeNear(s: GameState, x: number, y: number, r: number, busy = false): boolean {
  const { zombies: z } = s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] === ZState.Sleep || (busy && z.state[i] === ZState.Wander)) continue;
    if ((z.x[i] - x) ** 2 + (z.y[i] - y) ** 2 < r * r) return true;
  }
  return false;
}

/** Does a wave stand before the door, or is one about to be announced? */
function waveIsNear(s: GameState): boolean {
  const now = (s.t - NIGHT_START) * DT;
  return s.night.waves.some(w => w.state === 1 || (w.state === 0 && w.at - WAVES.warn - now < HOME.beforeWave));
}

/** Why nobody can sleep in this bed now, as a text key; empty when the player can. */
export function canSleep(s: GameState, bed: Structure): string {
  const { player: p } = s;
  if (p.bleed > 0) return 'why.bleeding';
  if (waveIsNear(s)) return 'why.wave';
  if (awakeNear(s, midX(bed), midY(bed), HOME.safe)) return 'why.zombies';
  return p.sleep >= HOME.rested ? 'why.rested' : '';
}

export function lieDown(sim: Sim, bed: Structure): void {
  const { s } = sim;
  const { player: p } = s;
  if (p.mode !== 'free' || p.vehicle >= 0) return;
  const why = canSleep(s, bed);
  if (why) {
    say(sim, why);
    return;
  }
  p.x = p.px = midX(bed);
  p.y = p.py = midY(bed);
  p.vx = p.vy = 0;
  p.mode = 'sleep';
  p.action = { kind: 'sleep', id: bed.id, t: 0, total: (100 - p.sleep) / NEEDS.sleepGain, slot: -1 };
  p.focus = null;
  p.box = null;
  p.torch = 0;
  p.light.on = false;
  p.reload = 0;
  p.running = p.crouch = false;
}

/** A free place beside the bed, on the same side of all walls. */
function beside(sim: Sim, x: number, y: number): { x: number; y: number } {
  const from = Math.floor(y / TILE) * MAP + Math.floor(x / TILE);
  const shut = (a: number, b: number): boolean => edgeStops(sim, edgeBetween(a, b), Who.Friend);
  for (let r = 12; r < 40; r += 4)
    for (let k = 0; k < 16; k++) {
      const qx = x + dcos((k * TAU) / 16) * r;
      const qy = y + dsin((k * TAU) / 16) * r;
      if (!isFree(sim, qx, qy, PLAYER.radius, Who.Friend) || !sees(sim.world, x, y, qx, qy, EDGE_BLOCKS)) continue;
      const tx = Math.floor(qx / TILE);
      const ty = Math.floor(qy / TILE);
      const fx = from % MAP;
      const fy = (from - fx) / MAP;
      // Own walls stand between two tiles as well; step out only next to the bed or where nothing is between.
      if (Math.abs(tx - fx) > 1 || Math.abs(ty - fy) > 1) continue;
      const side = fy * MAP + tx;
      if ((tx !== fx && shut(from, side)) || (ty !== fy && shut(side, ty * MAP + tx))) continue;
      return { x: qx, y: qy };
    }
  return { x, y };
}

/** Ends the sleep. Without a key it was the player's own wish. */
export function wakeUp(sim: Sim, key = ''): void {
  const { player: p } = sim.s;
  if (p.mode !== 'sleep') return;
  const at = beside(sim, p.x, p.y);
  p.x = p.px = at.x;
  p.y = p.py = at.y;
  p.mode = 'free';
  p.action = null;
  sim.bus.emit(Ev.Woke, p.x, p.y);
  if (key) say(sim, key);
}

/** A tick in bed. */
export function dream(sim: Sim): void {
  const { s, input } = sim;
  const { player: p } = s;
  if (p.mode !== 'sleep') return;
  const { action } = p;
  if (!action || !structure(s, action.id)) {
    wakeUp(sim);
    return;
  }
  action.t += DT;
  p.sleep = Math.min(100, p.sleep + NEEDS.sleepGain * DT);
  if (p.sleep >= 100) {
    wakeUp(sim, 'say.slept');
    return;
  }
  const stirs =
    Math.abs(input.mx) + Math.abs(input.my) > 0.2 ||
    (sim.pressed & (Btn.Interact | Btn.Roll | Btn.Fire | Btn.Light)) !== 0;
  if (stirs && action.t > HOME.settle) wakeUp(sim);
  else if (s.tick % 20 === 0 && awakeNear(s, p.x, p.y, HOME.startle, true)) wakeUp(sim, 'say.startled');
}
