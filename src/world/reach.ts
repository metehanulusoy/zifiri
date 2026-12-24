import { Edge, MAP, SUBS, type World } from './grid.ts';

/**
 * Who can get where on the untouched map. The walker follows the rules of sim/flow.ts, so a tile that is
 * reached here is one the dead can come from. Doors, windows and fences count as passable, walls do not.
 */
const SHUT = new Uint8Array(32);
for (const k of [Edge.Wall, Edge.StoneWall, Edge.Bars, Edge.Partition]) SHUT[k] = 1;

/** Nothing at all may stand on the edge: corners are only cut in the open. */
const OPEN = new Uint8Array(32);
for (const k of [Edge.None, Edge.DoorOpen, Edge.DoorBroken, Edge.GarageOpen, Edge.GateOpen]) OPEN[k] = 1;

/** What a person passes without tools, noise or climbing. */
const BY_HAND = new Uint8Array(32);
for (const k of [Edge.None, Edge.Door, Edge.DoorOpen, Edge.DoorBroken, Edge.Garage, Edge.GarageOpen, Edge.GateOpen])
  BY_HAND[k] = 1;

/** Solid 8 px cells on a tile, 0 to 4. Two or more leave no room to stand. */
export function crowding(w: World, i: number): number {
  const x = i % MAP;
  const q = ((i - x) / MAP) * 2 * SUBS + x * 2;
  const { solid } = w;
  return (solid[q] ? 1 : 0) + (solid[q + 1] ? 1 : 0) + (solid[q + SUBS] ? 1 : 0) + (solid[q + SUBS + 1] ? 1 : 0);
}

/** Every tile a walker can get to from a tile, as the number of steps plus one; 0 is out of reach. */
export function walkable(w: World, from: number): Uint16Array {
  return flood(w, from, k => SHUT[k] === 0);
}

/** Every tile the player can get to by opening doors only. */
export function strollable(w: World, from: number): Uint16Array {
  return flood(w, from, k => BY_HAND[k] === 1);
}

/** Tiles without room to stand, for the whole map at once. */
function packed(w: World, most: number): Uint8Array {
  const out = new Uint8Array(MAP * MAP);
  for (let i = 0; i < out.length; i++) out[i] = crowding(w, i) > most ? 1 : 0;
  return out;
}

function flood(w: World, from: number, pass: (kind: number) => boolean): Uint16Array {
  const { edgeN, edgeW } = w;
  const full = packed(w, 1);
  const out = new Uint16Array(MAP * MAP);
  const queue = new Int32Array(MAP * MAP);
  let head = 0;
  let tail = 0;
  let far = 1;
  const visit = (i: number): void => {
    if (out[i] !== 0 || full[i] === 1) return;
    out[i] = far;
    queue[tail++] = i;
  };
  visit(from);
  while (head < tail) {
    const i = queue[head++];
    const x = i % MAP;
    const y = (i - x) / MAP;
    far = out[i] + 1;
    const n = y > 0 && pass(edgeN[i]);
    const s = y < MAP - 1 && pass(edgeN[i + MAP]);
    const west = x > 0 && pass(edgeW[i]);
    const e = x < MAP - 1 && pass(edgeW[i + 1]);
    if (n) visit(i - MAP);
    if (s) visit(i + MAP);
    if (west) visit(i - 1);
    if (e) visit(i + 1);
    const clearN = n && OPEN[edgeN[i]] === 1 && full[i - MAP] === 0;
    const clearS = s && OPEN[edgeN[i + MAP]] === 1 && full[i + MAP] === 0;
    const clearW = west && OPEN[edgeW[i]] === 1 && full[i - 1] === 0;
    const clearE = e && OPEN[edgeW[i + 1]] === 1 && full[i + 1] === 0;
    if (clearN && clearW && OPEN[edgeW[i - MAP]] && OPEN[edgeN[i - 1]]) visit(i - MAP - 1);
    if (clearN && clearE && OPEN[edgeW[i - MAP + 1]] && OPEN[edgeN[i + 1]]) visit(i - MAP + 1);
    if (clearS && clearW && OPEN[edgeW[i + MAP]] && OPEN[edgeN[i + MAP - 1]]) visit(i + MAP - 1);
    if (clearS && clearE && OPEN[edgeW[i + MAP + 1]] && OPEN[edgeN[i + MAP + 1]]) visit(i + MAP + 1);
  }
  return out;
}

/** What the truck drives over or through: open ground and doors that swing up. */
const BY_WHEEL = new Uint8Array(32);
for (const k of [Edge.None, Edge.Garage, Edge.GarageOpen, Edge.GateOpen]) BY_WHEEL[k] = 1;

/**
 * Every tile the truck can cover from a tile, moving as a block of two by two tiles without anything
 * in it. The truck is 18 pixels wide, so this leaves the driver room to be clumsy.
 */
export function drivable(w: World, from: number): Uint8Array {
  const { edgeN, edgeW } = w;
  const full = packed(w, 0);
  const out = new Uint8Array(MAP * MAP);
  const seen = new Uint8Array(MAP * MAP);
  const queue = new Int32Array(MAP * MAP);
  let head = 0;
  let tail = 0;
  const fits = (i: number): boolean =>
    full[i] + full[i + 1] + full[i + MAP] + full[i + MAP + 1] === 0 &&
    BY_WHEEL[edgeW[i + 1]] === 1 &&
    BY_WHEEL[edgeW[i + MAP + 1]] === 1 &&
    BY_WHEEL[edgeN[i + MAP]] === 1 &&
    BY_WHEEL[edgeN[i + MAP + 1]] === 1;
  const visit = (i: number): void => {
    if (seen[i] !== 0) return;
    seen[i] = 1;
    if (!fits(i)) return;
    out[i] = out[i + 1] = out[i + MAP] = out[i + MAP + 1] = 1;
    queue[tail++] = i;
  };
  for (const i of [from, from - 1, from - MAP, from - MAP - 1]) visit(i);
  while (head < tail) {
    const i = queue[head++];
    const x = i % MAP;
    const y = (i - x) / MAP;
    if (y > 0) visit(i - MAP);
    if (x > 0) visit(i - 1);
    if (y < MAP - 2) visit(i + MAP);
    if (x < MAP - 2) visit(i + 1);
  }
  return out;
}
