import { clamp } from '../core/dmath.ts';
import { WEAPON_IDS } from '../data/weapons.ts';
import { Ev } from './bus.ts';
import { rearm } from './economy/hand.ts';
import type { Sim } from './sim.ts';
import type { Shot } from './state.ts';

export const GRAVITY = 420;
const FARTHEST = 175;

/** Seconds until something in the air comes down. */
export const airTime = (q: Shot): number =>
  (q.vz + Math.sqrt(Math.max(0, q.vz * q.vz + 2 * GRAVITY * q.z))) / GRAVITY;

/** Throws the item of a quick slot at the point the player aims at. */
export function throwItem(sim: Sim, slot: number): void {
  const { s, input } = sim;
  const { player: p } = s;
  const item = p.slots[slot];
  if (!item) return;
  const l = Math.sqrt(input.ax * input.ax + input.ay * input.ay) || 1;
  const far = clamp(l, 22, FARTHEST);
  const time = 0.34 + far / 330;
  const z = 15;
  s.shots.push({
    kind: item.id as Shot['kind'],
    x: p.x,
    y: p.y,
    z,
    px: p.x,
    py: p.y,
    vx: ((input.ax / l) * far) / time,
    vy: ((input.ay / l) * far) / time,
    vz: GRAVITY * time * 0.5 - z / time,
    t: 6,
    damage: 0,
    from: 0,
  });
  item.n--;
  if (item.n <= 0) {
    p.slots[slot] = null;
    rearm(s, slot);
  }
  p.cool = 0.5;
  p.swing = 1;
  sim.bus.emit(Ev.Swing, p.x, p.y, WEAPON_IDS.length);
}
