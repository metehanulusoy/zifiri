import { dcos, dsin } from '../../core/dmath.ts';
import { ITEMS } from '../../data/items.ts';
import { HANDS } from '../../data/loot.ts';
import { Who } from '../gridmap.ts';
import { openLine } from '../reach.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { Drop, Stack } from '../state.ts';
import { isOpenTo } from './places.ts';
import { receive } from './slots.ts';

/** Marks something the player laid down himself; it waits until he has walked away. */
const OWN = -1;

/** Lays a stack on the ground, onto equal heaps when some are there. What is too much for one heap makes several. */
export function layDown(sim: Sim, x: number, y: number, stack: Stack, own = false): void {
  const { drops } = sim.s;
  const most = ITEMS[stack.id].stack;
  let n = stack.n;
  if (most > 1 && stack.left === undefined)
    for (const d of drops) {
      if (n <= 0) return;
      if (d.stack.id !== stack.id || d.stack.n >= most || d.stack.left !== undefined) continue;
      if ((d.x - x) ** 2 + (d.y - y) ** 2 > HANDS.heap ** 2) continue;
      const k = Math.min(n, most - d.stack.n);
      d.stack.n += k;
      if (own) d.t = OWN;
      n -= k;
    }
  // The heap in one place must not hide what lies below: every further thing lands a little beside it.
  let near = drops.filter(d => (d.x - x) ** 2 + (d.y - y) ** 2 < 49).length;
  for (; n > 0; n -= most, near++) {
    const a = near * 2.4;
    drops.push({
      x: x + (near > 0 ? dcos(a) * 6 : 0),
      y: y + (near > 0 ? dsin(a) * 6 : 0),
      stack: { ...stack, n: Math.min(n, most) },
      t: own ? OWN : 0,
    });
  }
  // The oldest heaps go, but never a thing there is only one of.
  while (drops.length > HANDS.mostDrops) {
    const old = drops.findIndex(d => ITEMS[d.stack.id].group !== 'quest');
    if (old < 0) return;
    drops.splice(old, 1);
  }
}

/** A free place an arm's length in front of the player, or his own feet. */
export function inFront(sim: Sim, far: number): { x: number; y: number } {
  const { player: p } = sim.s;
  const x = p.x + dcos(p.angle) * far;
  const y = p.y + dsin(p.angle) * far;
  return openLine(sim, p.x, p.y, x, y, Who.Friend, 2) ? { x, y } : { x: p.x, y: p.y };
}

/** Gives the player a stack; what the bag cannot hold falls to his feet. */
export function handOver(sim: Sim, stack: Stack): void {
  const left = receive(sim, stack);
  if (left <= 0) return;
  const { player: p } = sim.s;
  layDown(sim, p.x, p.y, { ...stack, n: left }, true);
  say(sim, 'say.bagFull');
}

export function nearestDrop(sim: Sim, reach: number): number {
  const { player: p, drops } = sim.s;
  let best = -1;
  let score = reach * reach;
  for (let i = 0; i < drops.length; i++) {
    const d2 = (drops[i].x - p.x) ** 2 + (drops[i].y - p.y) ** 2;
    if (d2 > score || !isOpenTo(sim, drops[i].x, drops[i].y)) continue;
    score = d2;
    best = i;
  }
  return best;
}

/** Picks up what is wanted among the drops in reach of a point. Returns true when something did not fit. */
function gather(sim: Sim, x: number, y: number, r: number, wants: (d: Drop) => boolean): boolean {
  const { s } = sim;
  let full = false;
  let kept = 0;
  for (let i = 0; i < s.drops.length; i++) {
    const d = s.drops[i];
    if ((d.x - x) ** 2 + (d.y - y) ** 2 <= r * r && wants(d) && isOpenTo(sim, d.x, d.y)) {
      const left = receive(sim, d.stack);
      if (left <= 0) continue;
      if (left === d.stack.n) full = true;
      d.stack.n = left;
    }
    s.drops[kept++] = d;
  }
  s.drops.length = kept;
  return full;
}

/** Takes the nearest thing on the ground and everything that lies with it. */
export function pickUp(sim: Sim, reach: number): void {
  const i = nearestDrop(sim, reach);
  if (i < 0) return;
  const { x, y } = sim.s.drops[i];
  if (gather(sim, x, y, HANDS.heap, () => true)) say(sim, 'say.bagFull');
}

/** Material and ammunition need no bending down: walking over them is enough. */
export function walkOver(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  if (s.drops.length === 0) return;
  for (const d of s.drops) {
    if (d.t >= 0) d.t += 0.1;
    else if ((d.x - p.x) ** 2 + (d.y - p.y) ** 2 > HANDS.forget ** 2) d.t = 0;
  }
  if (p.vehicle >= 0 || (p.mode !== 'free' && p.mode !== 'act' && p.mode !== 'roll')) return;
  gather(sim, p.x, p.y, HANDS.pickup, d => {
    const { group } = ITEMS[d.stack.id];
    return d.t >= 0 && (group === 'material' || group === 'ammo');
  });
}
