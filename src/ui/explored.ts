import type { Sim } from '../sim/sim.ts';
import type { GameState } from '../sim/state.ts';
import { MAP, TILE } from '../world/grid.ts';
import { CELLS } from './art/townmap.ts';

/** Pixels across one cell of the map. */
const CELL = (MAP / CELLS) * TILE;
/** How far the player looks around, in cells: about what fits on the screen. */
const REACH = 3.5;
const STORE = 'zifiri.maps';
/** Towns remembered at the same time, one for each save and two to spare. */
const KEEP = 5;

type Kept = [key: string, cells: string][];

export function pack(cells: Uint8Array): string {
  let out = '';
  for (let i = 0; i < cells.length; i += 4) {
    let v = 0;
    for (let b = 0; b < 4; b++) if (cells[i + b]) v |= 1 << b;
    out += v.toString(16);
  }
  return out;
}

export function unpack(text: string, cells: Uint8Array): void {
  for (let i = 0; i < cells.length; i++) {
    const v = Number.parseInt(text[i >> 2] ?? '0', 16) || 0;
    cells[i] = (v >> (i & 3)) & 1;
  }
}

/**
 * Which parts of the town the player has walked through. A state that keeps such a list itself is
 * believed; otherwise the browser remembers it beside the saves, because it changes nothing in the game.
 */
export class Explored {
  cells: Uint8Array = new Uint8Array(CELLS * CELLS);
  /** Grows whenever a cell is added, so that the map knows when to draw itself again. */
  version = 0;
  private state: GameState | null = null;
  private key = '';
  private at = -1;

  /** Cheap enough for every frame: works only when the player enters another cell. */
  frame(sim: Sim | null): void {
    if (!sim) return;
    const { s } = sim;
    if (s !== this.state) this.start(sim);
    const x = Math.floor(s.player.x / CELL);
    const y = Math.floor(s.player.y / CELL);
    const at = y * CELLS + x;
    if (at === this.at) return;
    this.at = at;
    const own = (s as { explored?: Uint8Array }).explored;
    if (own?.length === this.cells.length) {
      this.cells = own;
      this.version++;
      return;
    }
    if (this.look(x, y)) this.save();
  }

  /** Share of a rectangle of tiles that has been seen, 0..1. */
  share(x: number, y: number, w: number, l: number): number {
    const k = MAP / CELLS;
    let all = 0;
    let seen = 0;
    for (let j = Math.floor(y / k); j < (y + l) / k; j++)
      for (let i = Math.floor(x / k); i < (x + w) / k; i++) {
        all++;
        seen += this.cells[j * CELLS + i] ?? 0;
      }
    return all === 0 ? 0 : seen / all;
  }

  /** Has somebody been at this point, given in pixels? */
  has(x: number, y: number): boolean {
    return this.cells[Math.floor(y / CELL) * CELLS + Math.floor(x / CELL)] === 1;
  }

  private look(cx: number, cy: number, r = REACH): boolean {
    let fresh = false;
    for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(CELLS - 1, cy + r); y++)
      for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(CELLS - 1, cx + r); x++) {
        const i = y * CELLS + x;
        if (this.cells[i] || (x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        this.cells[i] = 1;
        fresh = true;
      }
    if (fresh) this.version++;
    return fresh;
  }

  /** Another game: fetch what is remembered, or work it out from what has been searched so far. */
  private start(sim: Sim): void {
    const { s, world } = sim;
    this.state = s;
    this.key = `${s.seed} ${s.mode}`;
    this.at = -1;
    this.cells = new Uint8Array(CELLS * CELLS);
    this.version++;
    const young = s.day === 1 && s.t < 600;
    const kept = young ? undefined : read().find(([k]) => k === this.key);
    if (kept) unpack(kept[1], this.cells);
    if (kept || young) return;
    const around = (x: number, y: number): void =>
      void this.look(Math.floor(x / CELL), Math.floor(y / CELL), REACH - 1);
    around(s.base.x, s.base.y);
    for (const i of s.boxes.keys()) if (world.props[i]) around(world.props[i].x, world.props[i].y);
  }

  private save(): void {
    const rest = read().filter(([k]) => k !== this.key);
    try {
      localStorage.setItem(STORE, JSON.stringify([[this.key, pack(this.cells)], ...rest].slice(0, KEEP)));
    } catch {
      // Without storage the map starts from the searched places the next time.
    }
  }
}

function read(): Kept {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]');
    if (!Array.isArray(list)) return [];
    return list.filter(
      (e): e is [string, string] => Array.isArray(e) && typeof e[0] === 'string' && typeof e[1] === 'string',
    );
  } catch {
    return [];
  }
}

/** One player, one town: everybody who asks means the same map. */
export const explored = new Explored();
