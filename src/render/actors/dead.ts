import { ZOMBIE_KINDS, type ZombieKind } from '../../data/zombies.ts';
import { bake, type Sprite } from '../bake.ts';
import { buildPalette, tintPalette, type Recolor, type Slot } from '../color.ts';
import { SPECIAL_CLOTHES, WALKER_CLOTHES, ZOMBIES } from '../models/looks.ts';
import { person, type Pose } from '../models/person.ts';
import { shepherd } from '../models/shepherd.ts';
import type { Vox } from '../vox.ts';

/** Views around the figure. Sixteen is where turning stops looking like a slide show. */
export const VIEWS = 16;
const STEP = (Math.PI * 2) / VIEWS;

/** Index of a posture; the first eight are two walks of four frames. */
export const Act = {
  Reach: 0,
  Shuffle: 4,
  Wind: 8,
  Hit: 9,
  Stand: 10,
  Back: 11,
  Face: 12,
  Special: 13,
} as const;
const ACTS = 14;
/** The player's own old body comes after the ten kinds. */
export const OLD = ZOMBIE_KINDS.length;

const STRIDE = [0, 1, 0, -1];

function pose(act: number, kind: ZombieKind | 'old'): Pose {
  const step = STRIDE[act & 3];
  const bob = (act & 1) === 0 ? 1 : 0;
  const quick = kind === 'runner';
  if (act < Act.Shuffle) {
    const lean = quick ? 3 : 1;
    return {
      stride: step * (quick ? 1.4 : 0.9),
      bob,
      lean,
      right: quick ? [4 - step * 4, 1, -2] : [7, -1, -2 + (act & 1)],
      left: quick ? [4 + step * 4, -1, -2] : [6, 1, -1 - (act & 1)],
    };
  }
  if (act < Act.Wind)
    return { stride: step * 0.6, bob: 0, lean: 1, tilt: act & 1, right: [3, 0, -4], left: [1 + step, 0, -5] };
  if (act === Act.Wind) return { stride: -0.4, bob: 1, lean: -1, right: [1, 2, 5], left: [2, -2, 5] };
  if (act === Act.Hit) return { stride: 0.8, lean: 3, right: [8, -2, -3], left: [8, 2, -4] };
  if (act === Act.Special) return { stride: 0.3, lean: -1, tilt: -1, right: [2, 6, 2], left: [2, -6, 2] };
  if (act === Act.Stand) return { stride: 0, lean: 1, tilt: 1, right: [1, 0, -5], left: [1, 0, -5] };
  return { stride: 0.2, right: [0, 5, -2], left: [1, -4, 1] };
}

/** Bits that make a kind recognisable at a glance even in the dark. */
function dress(v: Vox, kind: ZombieKind | 'old', height: number): void {
  if (kind === 'boomer') {
    // A swollen belly that glows from inside.
    v.ball(28, 15, 10, 5, 7, 6, v.color('lime'));
    v.speckle(v.color('lime'), v.color('acid', true), 0.32, 4);
    v.speckle(v.color('lime'), v.color('olive'), 0.2, 8);
  } else if (kind === 'armored') {
    // Scrap plates and a welder's mask.
    const plate = v.color('ash');
    v.box(27, 11, 8, 1, 9, 5, plate).box(20, 11, 8, 1, 9, 5, plate);
    v.box(22, 7, 12, 5, 3, 2, plate).box(22, 21, 12, 5, 3, 2, plate);
    v.speckle(plate, v.color('tile'), 0.22, 3);
    v.box(27, 11, 13, 2, 9, 8, v.color('coal'));
    v.box(28, 12, 17, 1, 7, 2, v.color('gold', true, 'eye'));
  } else if (kind === 'spitter') {
    v.ball(26, 15, 13, 3, 3, 2, v.color('acid', true));
  } else if (kind === 'giant') {
    v.box(19, 7, height - 13, 11, 17, 1, v.color('umber'));
  }
}

function crawler(act: number): Vox {
  const step = act < Act.Wind ? STRIDE[act & 3] : act === Act.Hit ? 1 : 0;
  const lying = act === Act.Back;
  const v = person(ZOMBIES.crawler, {
    stride: 0.5,
    right: [2 + (step > 0 ? 1 : 0), 1, 5 + step * 3],
    left: [2 + (step < 0 ? 1 : 0), -1, 5 - step * 3],
  });
  return v.pitched(lying ? 3 : 1);
}

function build(figure: number, act: number): Vox {
  const kind = figure === OLD ? 'old' : ZOMBIE_KINDS[figure];
  if (kind === 'shepherd') {
    const v = shepherd(act < Act.Wind ? STRIDE[act & 3] : 0, act === Act.Special || act === Act.Wind);
    return act === Act.Back || act === Act.Face ? v.pitched(act === Act.Back ? 3 : 1) : v;
  }
  if (kind === 'crawler') return crawler(act);
  const v = person(ZOMBIES[kind], pose(act, kind));
  dress(v, kind, kind === 'giant' ? 27 : 19);
  return act === Act.Back ? v.pitched(3) : act === Act.Face ? v.pitched(1) : v;
}

/** `Out` is for those who will not get up again: nothing about them glows any more. */
export const Tint = { None: 0, Flash: 1, Burn: 2, Out: 3 } as const;
const TINTS = 4;

/** The eyes break, and what shone from inside is only a colour now. */
const putOut = (s: Slot): Slot => ({ ...s, glow: false, color: s.name === 'eye' ? 'ink' : s.color });

/** Sprites and colours of the dead. Everything is looked up by number: there may be hundreds on the screen. */
export class Dead {
  private readonly models: (Vox | undefined)[] = [];
  private readonly sprites: (Sprite | undefined)[] = [];
  private readonly palettes: (Uint32Array | undefined)[] = [];
  baked = 0;

  private model(figure: number, act: number): Vox {
    const k = figure * ACTS + act;
    return (this.models[k] ??= build(figure, act));
  }

  sprite(figure: number, act: number, angle: number): Sprite {
    const view = ((Math.round(angle / STEP) % VIEWS) + VIEWS) % VIEWS;
    const k = (figure * ACTS + act) * VIEWS + view;
    let s = this.sprites[k];
    if (!s) {
      s = this.sprites[k] = bake(this.model(figure, act), view * STEP);
      this.baked++;
    }
    return s;
  }

  has(figure: number, act: number, view: number): boolean {
    return this.sprites[(figure * ACTS + act) * VIEWS + view] !== undefined;
  }

  /** Every posture has its own list of colours, because the models register them in their own order. */
  palette(figure: number, act: number, look: number, tint: number): Uint32Array {
    const clothes: readonly Recolor[] =
      figure === 0 ? WALKER_CLOTHES : (SPECIAL_CLOTHES[figure === OLD ? 'old' : ZOMBIE_KINDS[figure]] ?? [{}]);
    const suit = look % clothes.length;
    const k = ((figure * ACTS + act) * 8 + suit) * TINTS + tint;
    let p = this.palettes[k];
    if (p) return p;
    const { slots } = this.model(figure, act);
    if (tint === Tint.None) p = buildPalette(slots, clothes[suit]);
    else if (tint === Tint.Out) p = buildPalette(slots.map(putOut), clothes[suit]);
    else
      p = tintPalette(this.palette(figure, act, look, Tint.None), tint === Tint.Flash ? 0xffffff : 0xff7a2a, 0.55);
    return (this.palettes[k] = p);
  }
}
