import type { Color } from '../../data/palette.ts';
import { Vox } from '../vox.ts';

export type Hair =
  'short' | 'long' | 'bun' | 'bald' | 'cap' | 'beanie' | 'hood' | 'helmet' | 'scarf' | 'hardhat' | 'messy';

/** How somebody looks. Colours are palette names, so recolouring costs nothing. */
export interface Look {
  skin: Color;
  hair: Color;
  hairStyle: Hair;
  hat?: Color;
  shirt: Color;
  sleeve?: Color;
  pants: Color;
  shoes?: Color;
  stripes?: Color;
  apron?: Color;
  coat?: boolean;
  beard?: Color;
  pack?: Color;
  eyes?: Color;
  eyesGlow?: boolean;
  mouth?: Color;
  blood?: number;
  /** Extra girth and height in voxels. */
  bulk?: number;
  tall?: number;
  seed?: number;
}

export type Held =
  | 'none'
  | 'crowbar'
  | 'spiked'
  | 'spear'
  | 'machete'
  | 'axe'
  | 'bow'
  | 'nailgun'
  | 'pistol'
  | 'shotgun'
  | 'smg'
  | 'sniper'
  | 'flamer'
  | 'torch'
  | 'flashlight'
  | 'bandage'
  | 'bottle'
  | 'bomb'
  | 'hammer'
  | 'box'
  | 'clock'
  | 'flare';

type Vec = readonly [number, number, number];

/** A posture. Hands are offsets from their shoulder, in voxels. */
export interface Pose {
  /** -1..1, right foot forward when positive. */
  stride?: number;
  bob?: number;
  lean?: number;
  crouch?: number;
  tilt?: number;
  right: Vec;
  left: Vec;
  held?: Held;
  /** Weapon direction in the x-z plane: 0 forward, 1 up, -1 down; `side` turns it sideways. */
  aim?: number;
  side?: number;
  muzzle?: boolean;
}

/** The body stands in the middle of the volume, so it turns around itself. */
const W = 48;
const L = 30;
const H = 40;
const CX = 24;
const CY = 15;

export function person(look: Look, pose: Pose): Vox {
  const v = new Vox(W, L, H);
  const g = look.bulk ?? 0;
  const tall = look.tall ?? 0;
  const skin = v.slot('skin', look.skin);
  const hair = v.slot('hair', look.hair);
  const shirt = v.slot('shirt', look.shirt);
  const sleeve = look.sleeve ? v.slot('sleeve', look.sleeve) : shirt;
  const pants = v.slot('pants', look.pants);
  const shoes = v.slot('shoes', look.shoes ?? 'soot');
  const crouch = pose.crouch ?? 0;
  const legH = Math.max(2, 6 + Math.round(tall * 0.4) - crouch);
  const bodyH = 7 + Math.round(tall * 0.35) + (g > 2 ? 1 : 0);
  const lean = pose.lean ?? 0;
  const up = pose.bob ?? 0;
  const half = 4 + g;
  const deep = 2 + Math.ceil(g / 2);

  // Legs: sheared towards the foot, the leading foot is lifted a little.
  const stride = pose.stride ?? 0;
  for (const s of [-1, 1]) {
    const swing = stride * s * 3;
    const y0 = s < 0 ? CY - half : CY + 1;
    const width = half;
    const raise = swing > 1.4 ? 1 : 0;
    for (let z = 0; z < legH; z++) {
      const x = CX - 2 + Math.round(swing * (1 - z / legH)) + (crouch > 0 && z >= legH - 2 ? 1 : 0);
      v.pill(x, y0, z + raise, 4 + (z === 0 ? 1 : 0), width, 1, z < 2 ? shoes : pants);
    }
  }

  // Body, leaning forward with height.
  const z0 = legH + up;
  for (let k = 0; k < bodyH; k++) {
    const dx = Math.round((lean * k) / bodyH);
    const round = k === bodyH - 1 ? 1 : 0;
    v.pill(CX - deep + dx, CY - half + round, z0 + k, deep * 2 + 1, half * 2 + 1 - round * 2, 1, shirt);
  }
  if (look.coat)
    for (let k = 0; k < 3; k++)
      v.pill(CX - deep - 1, CY - half - 0, z0 - 1 - k, deep * 2 + 2, half * 2 + 1, 1, shirt);
  if (look.stripes) {
    const c = v.color(look.stripes);
    for (const k of [1, bodyH - 3])
      v.paint((o, _x, y, z) =>
        o === shirt && z === z0 + k
          ? c
          : o === shirt && z > z0 + 1 && Math.abs(y - CY) === 2 && z > z0 + bodyH - 3
            ? c
            : o,
      );
  }
  if (look.apron) {
    const c = v.color(look.apron);
    v.box(CX + deep, CY - 3, z0 - 1, 1, 7, bodyH - 1, c);
  }
  if (look.pack) {
    const c = v.color(look.pack);
    v.pill(CX - deep - 3, CY - 3, z0 + 1, 3, 7, bodyH - 1, c);
  }

  // Head: big on purpose, that is what reads at this size.
  const hx = CX + Math.round(lean) + (pose.tilt ?? 0);
  const hz = z0 + bodyH;
  const hw = 3 + (tall > 4 ? 1 : 0);
  const hh = 6 + (tall > 4 ? 1 : 0);
  head(v, look, hx, CY, hz, hw, hh, skin, hair);

  // Arms with their hands, then whatever the right hand holds.
  const sz = z0 + bodyH - 2;
  const sx = CX + Math.round(lean * 0.8);
  arm(v, sx, CY + half + 1, sz, pose.right, g > 2 ? 2 : 1, sleeve, skin);
  arm(v, sx, CY - half - 1, sz, pose.left, g > 2 ? 2 : 1, sleeve, skin);
  if (pose.held && pose.held !== 'none')
    hold(v, pose, sx + pose.right[0], CY + half + 1 + pose.right[1], sz + pose.right[2]);
  if (look.blood) {
    const b = v.color('blood');
    v.speckle(shirt, b, look.blood, look.seed ?? 1);
    v.speckle(skin, b, look.blood * 0.25, (look.seed ?? 1) + 9);
  }
  return v;
}

function head(
  v: Vox,
  look: Look,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  skin: number,
  hair: number,
): void {
  const d = r * 2 + 1;
  v.pill(x - r, y - r, z, d, d, h, skin);
  const style = look.hairStyle;
  if (style !== 'bald') {
    const hat = look.hat ? v.slot('hat', look.hat) : hair;
    if (style === 'hood' || style === 'scarf') {
      v.pill(x - r - 1, y - r - 1, z + h, d + 1, d + 2, 2, hat);
      v.box(x - r - 1, y - r - 1, z - 1, d - 1, d + 2, h + 1, hat);
      v.box(x - r + 1, y - r, z, d - 1, d, h, skin);
      if (style === 'scarf') v.box(x - r, y - r - 1, z - 1, d + 1, d + 2, 2, hat);
    } else if (style === 'helmet') {
      v.pill(x - r - 1, y - r - 1, z + h - 2, d + 2, d + 2, 2, hat);
      v.pill(x - r, y - r, z + h, d, d, 2, hat);
      v.box(x - r - 1, y - r, z + 1, 2, d, h - 2, hat);
    } else if (style === 'cap' || style === 'hardhat' || style === 'beanie') {
      v.box(x - r, y - r, z + 2, 3, d, h - 2, hair);
      v.pill(x - r, y - r, z + h - 1, d, d, style === 'beanie' ? 3 : 2, hat);
      if (style === 'beanie') v.pill(x - r - 1, y - r - 1, z + h - 2, d + 2, d + 2, 1, hat);
      else v.box(x + r - 1, y - r + 1, z + h - 1, style === 'cap' ? 4 : 3, d - 2, 1, hat);
      if (style === 'hardhat') v.pill(x - r - 1, y - r - 1, z + h - 1, d + 2, d + 2, 1, hat);
    } else {
      // Hair covers the top, the back and the rear half of the sides.
      const back = style === 'long' ? z - 3 : style === 'messy' ? z : z + 1;
      v.pill(x - r - 1, y - r, z + h - 1, d + 1, d, 2, hair);
      v.box(x - r - 1, y - r, back, 3, d, z + h - back, hair);
      v.box(x - r, y - r, z + h - 3, d - 3, 1, 3, hair);
      v.box(x - r, y + r, z + h - 3, d - 3, 1, 3, hair);
      if (style === 'long') {
        v.box(x - r, y - r - 1, z - 1, 4, 1, h, hair);
        v.box(x - r, y + r + 1, z - 1, 4, 1, h, hair);
      }
      if (style === 'bun') v.pill(x - r - 3, y - 1, z + h - 2, 3, 3, 3, hair);
      if (style === 'messy') {
        v.box(x + r - 1, y - 2, z + h - 1, 2, 2, 1, hair);
        v.box(x + r, y + 1, z + h - 2, 1, 2, 2, hair);
      }
    }
  }
  if (look.beard) {
    const c = v.color(look.beard);
    v.box(x + r, y - r + 1, z, 1, d - 2, 2, c);
    v.box(x + 1, y - r, z, r - 1, d, 2, c);
  }
  const eye = v.color(look.eyes ?? 'ink', look.eyesGlow ?? false, 'eye');
  v.put(x + r, y - 2, z + 2, eye);
  v.put(x + r, y + 2, z + 2, eye);
  if (look.eyesGlow) {
    v.put(x + r, y - 1, z + 2, eye);
    v.put(x + r, y + 1, z + 2, eye);
  }
  if (look.mouth) v.box(x + r, y - 1, z, 1, 3, 1, v.color(look.mouth));
}

function arm(v: Vox, x: number, y: number, z: number, hand: Vec, r: number, sleeve: number, skin: number): void {
  const n = Math.max(3, Math.ceil(Math.hypot(...hand)));
  const size = r * 2;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = Math.round(x + hand[0] * t);
    const py = Math.round(y + hand[1] * t);
    const pz = Math.round(z + hand[2] * t);
    const c = t > 0.68 ? skin : sleeve;
    v.box(px - r, py - r + (y > CY ? 0 : 1), pz - r, size + 1, size, t > 0.68 && r === 1 ? size : size + 1, c);
  }
}

/** Weapons and tools in the right hand. Long ones follow `aim`, swung ones also use `side`. */
/** A tool or weapon on its own, lying flat on the ground. */
export function lying(held: Held): Vox {
  const v = new Vox(32, 9, 10);
  hold(v, { right: [0, 0, 0], left: [0, 0, 0], held, aim: 0 }, 12, 4, held === 'smg' || held === 'flamer' ? 4 : 1);
  return v;
}

function hold(v: Vox, pose: Pose, x: number, y: number, z: number): void {
  const a = pose.aim ?? 0;
  const s = pose.side ?? 0;
  const flat = Math.sqrt(Math.max(0, 1 - a * a));
  const dx = flat * Math.sqrt(Math.max(0, 1 - s * s));
  const dy = flat * s;
  const rod = (from: number, to: number, c: number, thick = 1, lift = 0): void => {
    for (let i = from; i <= to; i += 0.5) {
      const px = Math.round(x + dx * i);
      const py = Math.round(y + dy * i);
      const pz = Math.round(z + a * i) + lift;
      v.box(px, py, pz, thick, thick, thick, c);
    }
  };
  const iron = (): number => v.color('iron');
  const steel = (): number => v.color('steel');
  const wood = (): number => v.color('wood');
  switch (pose.held) {
    case 'crowbar':
      rod(-2, 10, v.color('blue'), 1);
      rod(9, 11, v.color('blue'), 2);
      break;
    case 'spiked':
      rod(-2, 10, v.color('blue'), 1);
      rod(6, 11, steel(), 2);
      break;
    case 'spear':
      rod(-8, 14, wood(), 1);
      rod(14, 18, steel(), 2);
      break;
    case 'machete':
      rod(-2, 1, v.color('umber'), 2);
      rod(2, 11, v.color('ash'), 2);
      break;
    case 'axe':
      rod(-3, 9, wood(), 1);
      rod(8, 10, v.color('red'), 3, -1);
      rod(11, 11, v.color('ash'), 3, -1);
      break;
    case 'hammer':
      rod(-2, 5, wood(), 1);
      rod(5, 7, steel(), 3, -1);
      break;
    case 'bow':
      for (let k = -8; k <= 8; k++) v.put(Math.round(x + 3 - (k * k) / 16), y, z + k, wood());
      rod(-5, 6, v.color('sand'), 1);
      break;
    case 'pistol':
      rod(1, 6, steel(), 2, 1);
      v.box(x, y, z - 1, 2, 2, 2, v.color('umber'));
      break;
    case 'nailgun':
      rod(0, 6, v.color('mustard'), 3);
      rod(6, 8, iron(), 2);
      break;
    case 'smg':
      rod(-3, 7, iron(), 2, 1);
      rod(7, 10, steel(), 1, 1);
      v.box(x + 3, y, z - 4, 2, 2, 5, iron());
      break;
    case 'shotgun':
      rod(-6, 0, wood(), 2);
      rod(0, 12, steel(), 2, 1);
      rod(4, 8, wood(), 2);
      break;
    case 'sniper':
      rod(-7, 2, v.color('olive'), 2);
      rod(2, 16, iron(), 1, 1);
      rod(0, 5, v.color('coal'), 2, 3);
      break;
    case 'flamer':
      rod(-3, 9, iron(), 2, 1);
      rod(9, 10, v.color('orange', true), 2, 1);
      v.pill(x - 4, y - 1, z - 4, 4, 4, 5, v.color('red'));
      break;
    case 'torch':
      rod(-3, 6, wood(), 1);
      rod(6, 9, v.color('orange', true), 3, -1);
      rod(8, 10, v.color('gold', true), 1);
      break;
    case 'flare':
      rod(-1, 3, v.color('red'), 1);
      rod(4, 5, v.color('coral', true), 2);
      break;
    case 'flashlight':
      rod(0, 4, iron(), 2);
      rod(5, 5, v.color('lamp', true), 2);
      break;
    case 'bandage':
      v.box(x, y - 1, z, 3, 3, 3, v.color('snow'));
      break;
    case 'bottle':
      v.box(x + 1, y, z, 2, 2, 4, v.color('signgreen'));
      v.box(x + 1, y, z + 4, 1, 1, 2, v.color('orange', true));
      break;
    case 'bomb':
      v.box(x + 1, y - 2, z, 2, 5, 2, steel());
      v.put(x + 1, y + 3, z + 2, v.color('orange', true));
      break;
    case 'clock':
      v.pill(x + 1, y - 1, z, 2, 4, 4, v.color('red'));
      break;
    case 'box':
      v.box(x, y - 11, z - 3, 7, 10, 7, v.color('oak'));
      break;
    default:
  }
  if (pose.muzzle) {
    // A star of burning powder in front of the barrel: short petals around a white heart.
    const tip = TIPS[pose.held ?? 'none'] ?? 7;
    const heart = v.color('lamp', true);
    const petal = v.color('gold', true);
    rod(tip, tip + 1, heart, 2, 1);
    rod(tip + 2, tip + 4, petal, 1, 1);
    for (const [k, up] of [
      [tip + 1, 3],
      [tip + 1, -1],
      [tip, 4],
      [tip, -2],
    ])
      rod(k, k, petal, 1, up);
    v.put(Math.round(x + tip + 1), y + 3, z + 1, petal);
    v.put(Math.round(x + tip + 1), y - 2, z + 1, petal);
  }
}

/** Where the barrel of each gun ends. */
const TIPS: Partial<Record<Held, number>> = { pistol: 7, nailgun: 9, smg: 11, shotgun: 13, sniper: 17 };
