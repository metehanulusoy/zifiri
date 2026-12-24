import { dcos, dsin } from '../../core/dmath.ts';
import { BIKE, TRUCK } from '../../data/vehicles.ts';
import { Edge, TILE, WALL_T } from '../../world/grid.ts';
import { contact, settle } from '../collide.ts';
import { edgeKind, Who } from '../gridmap.ts';
import type { Sim } from '../sim.ts';
import type { Vehicle } from '../state.ts';

/** Outline of a vehicle: a box for bodies, and a row of circles along it for walls and trees. */
export interface Shape {
  /** Half length and half width. */
  long: number;
  wide: number;
  r: number;
  /** Where the circles sit along the length, the nose first. */
  at: readonly number[];
  /** Radius of gyration squared: how hard it is to turn the body by pushing one end. */
  spin: number;
}

function shape(length: number, width: number, circles: number): Shape {
  const r = width / 2;
  const end = length / 2 - r;
  const at = Array.from({ length: circles }, (_, i) => end - (2 * end * i) / (circles - 1));
  return { long: length / 2, wide: r, r, at, spin: (length * length + width * width) / 12 };
}

export const SHAPES: Record<Vehicle['kind'], Shape> = {
  truck: shape(TRUCK.length, TRUCK.width, 3),
  bike: shape(BIKE.length, BIKE.width, 3),
};

/** `settle`, but a built gate opens for its owner and a broken shop front or window is a hole, not a wall. */
function squeeze(sim: Sim, x: number, y: number, r: number): void {
  settle(sim, x, y, r, Who.Friend);
  if (contact.edge < 0 || sim.grid.edge[contact.edge] !== 0) return;
  const kind = edgeKind(sim.world, contact.edge);
  if (kind === Edge.WindowBroken || kind === Edge.ShopBroken) settle(sim, x, y, r, Who.Zombie);
}

/** `settle` only looks at the nearest grid line; up to this radius nothing further away can touch. */
const FINE = (TILE - WALL_T) / 2;

/** Distance from the nearest grid line, negative on its north or west side. */
const offLine = (v: number): number => v - Math.round(v / TILE) * TILE;

/**
 * Pushes a circle of any size out of walls, trees and furniture; the answer is in `contact`.
 * For wide circles the second nearest line is checked with a small circle at the far rim.
 */
export function touch(sim: Sim, x: number, y: number, r: number): void {
  squeeze(sim, x, y, r);
  const rim = r - FINE;
  if (rim <= 0) return;
  let { edge, solid } = contact;
  const reach = TILE - r - WALL_T / 2;
  const dy = offLine(contact.y);
  if (Math.abs(dy) > reach) {
    const o = dy > 0 ? rim : -rim;
    squeeze(sim, contact.x, contact.y + o, FINE);
    contact.y -= o;
    if (contact.edge >= 0) edge = contact.edge;
    solid ||= contact.solid;
  }
  const dx = offLine(contact.x);
  if (Math.abs(dx) > reach) {
    const o = dx > 0 ? rim : -rim;
    squeeze(sim, contact.x + o, contact.y, FINE);
    contact.x -= o;
    if (contact.edge >= 0) edge = contact.edge;
    solid ||= contact.solid;
  }
  contact.edge = edge;
  contact.solid = solid;
}

/** Result of `local` and `pushOut`; reused so that nothing is allocated. */
export const spot = { x: 0, y: 0 };

/** Turns a point of the world into the vehicle's own view: x towards the nose, y to the right. */
export function local(v: Vehicle, x: number, y: number): void {
  const c = dcos(v.angle);
  const s = dsin(v.angle);
  const dx = x - v.x;
  const dy = y - v.y;
  spot.x = dx * c + dy * s;
  spot.y = dy * c - dx * s;
}

/** The other way round: a point given from the vehicle's middle, in the world. */
export function world(v: Vehicle, x: number, y: number): void {
  const c = dcos(v.angle);
  const s = dsin(v.angle);
  spot.x = v.x + x * c - y * s;
  spot.y = v.y + x * s + y * c;
}

/** Reads the speed along the vehicle again after something changed its motion. */
export function gauge(v: Vehicle): void {
  v.speed = v.vx * dcos(v.angle) + v.vy * dsin(v.angle);
}

/** Distance from a point to the outline, 0 inside. */
export function distanceTo(v: Vehicle, x: number, y: number): number {
  const b = SHAPES[v.kind];
  local(v, x, y);
  const dx = Math.max(0, Math.abs(spot.x) - b.long);
  const dy = Math.max(0, Math.abs(spot.y) - b.wide);
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Moves a circle that overlaps the vehicle out through the nearest side, by `most` pixels at once.
 * Returns false when they do not touch.
 */
export function pushOut(v: Vehicle, x: number, y: number, r: number, most: number): boolean {
  const b = SHAPES[v.kind];
  const far = b.long + b.wide + r;
  if (Math.abs(x - v.x) > far || Math.abs(y - v.y) > far) return false;
  local(v, x, y);
  const lx = spot.x;
  const ly = spot.y;
  const ox = b.long + r - Math.abs(lx);
  const oy = b.wide + r - Math.abs(ly);
  if (ox <= 0 || oy <= 0) return false;
  if (ox < oy) world(v, lx + (lx < 0 ? -1 : 1) * Math.min(ox, most), ly);
  else world(v, lx, ly + (ly < 0 ? -1 : 1) * Math.min(oy, most));
  return true;
}
