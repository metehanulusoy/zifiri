import { bake, type Sprite } from '../bake.ts';
import { buildPalette, type Recolor, type Slot } from '../color.ts';
import type { Vox } from '../vox.ts';

const TAU = Math.PI * 2;

interface Model {
  vox: Vox;
  /** Last use, for throwing out what nobody looks at any more. */
  used: number;
}

/**
 * Sprites of everything that moves, baked the first time they are needed and kept. A model is built once per
 * name; its views are cut into `steps` directions, and colours are applied when drawing.
 */
export class Library {
  private readonly models = new Map<string, Model>();
  private readonly views = new Map<string, Sprite>();
  private readonly palettes = new Map<string, Uint32Array>();
  /** Sprites baked since the last call of `spent`, to keep an eye on the budget. */
  private baked = 0;
  private clock = 0;

  private model(name: string, make: () => Vox): Vox {
    let m = this.models.get(name);
    if (!m) this.models.set(name, (m = { vox: make(), used: 0 }));
    m.used = this.clock;
    return m.vox;
  }

  /** A view of a model turned by `angle` on the screen. */
  view(name: string, make: () => Vox, angle: number, steps: number): Sprite {
    const k = Math.round((angle / TAU) * steps);
    const step = ((k % steps) + steps) % steps;
    const key = `${name}@${step}/${steps}`;
    let s = this.views.get(key);
    if (!s) {
      s = bake(this.model(name, make), (step * TAU) / steps);
      this.views.set(key, s);
      this.baked++;
    }
    return s;
  }

  /** Colours for a model; `key` names the recolouring. */
  palette(name: string, make: () => Vox, key = '', recolor?: Recolor): Uint32Array {
    const k = `${name}|${key}`;
    let p = this.palettes.get(k);
    if (!p) this.palettes.set(k, (p = buildPalette(this.model(name, make).slots as Slot[], recolor)));
    return p;
  }

  /** Colours made from another palette, for example a white flash. */
  derived(key: string, make: () => Uint32Array): Uint32Array {
    let p = this.palettes.get(key);
    if (!p) this.palettes.set(key, (p = make()));
    return p;
  }

  spent(): number {
    const n = this.baked;
    this.baked = 0;
    return n;
  }

  /** Called now and then: forgets everything when far too many views have piled up. */
  tidy(): void {
    this.clock++;
    if (this.views.size < 6000) return;
    this.views.clear();
    for (const [name, m] of this.models) if (m.used < this.clock - 2) this.models.delete(name);
  }
}
