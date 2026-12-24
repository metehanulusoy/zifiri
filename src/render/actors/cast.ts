import { MAP } from '../../world/grid.ts';
import type { World } from '../../world/grid.ts';
import type { Sprite } from '../bake.ts';
import type { Camera } from '../camera.ts';
import { FLAG } from '../color.ts';
import type { Frame } from '../frame.ts';

interface Cell {
  sprite: Sprite;
  pal: Uint32Array;
  x: number;
  y: number;
  lift: number;
  flags: number;
}

/**
 * Everything that moves in one picture. Shadows go down first, bodies follow; the height buffer sorts out
 * who stands in front, so the order of adding does not matter.
 */
export class Cast {
  private readonly cells: Cell[] = [];
  private n = 0;
  readonly world: World;

  constructor(world: World) {
    this.world = world;
  }

  begin(): void {
    this.n = 0;
  }

  get size(): number {
    return this.n;
  }

  indoors(x: number, y: number): number {
    const tx = x >> 4;
    const ty = y >> 4;
    return tx < 0 || ty < 0 || tx >= MAP || ty >= MAP ? 0 : this.world.building[ty * MAP + tx];
  }

  add(sprite: Sprite, pal: Uint32Array, x: number, y: number, lift = 0, flags: number = FLAG.SHADE): void {
    let c = this.cells[this.n];
    if (!c) this.cells.push((c = { sprite, pal, x, y, lift, flags }));
    this.n++;
    c.sprite = sprite;
    c.pal = pal;
    c.x = x;
    c.y = y;
    c.lift = lift;
    c.flags = this.indoors(x, y) !== 0 ? flags | FLAG.INDOOR : flags;
  }

  draw(f: Frame, cam: Camera): void {
    for (let i = 0; i < this.n; i++) {
      const c = this.cells[i];
      if (c.sprite.shadow && c.lift < 60)
        f.shadow(
          c.sprite.shadow,
          Math.floor(cam.sx(c.x, c.y) + c.lift * 0.5),
          Math.floor(cam.sy(c.x, c.y) + c.lift * 0.16),
        );
    }
    for (let i = 0; i < this.n; i++) {
      const c = this.cells[i];
      f.blit(c.sprite, c.pal, Math.floor(cam.sx(c.x, c.y)), Math.floor(cam.sy(c.x, c.y)), c.lift, c.flags);
    }
  }
}
