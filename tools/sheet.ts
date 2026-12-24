/**
 * Contact sheets of the moving figures, to judge a model without starting the game.
 *   node tools/sheet.ts out.png [player | people | dead | walk] [first kind of the dead]
 */
import { ZOMBIE_KINDS } from '../src/data/zombies.ts';
import { Act, Dead, OLD } from '../src/render/actors/dead.ts';
import { bodyOf, idle, tumble, type Doing } from '../src/render/actors/figure.ts';
import { bake, type Sprite } from '../src/render/bake.ts';
import { buildPalette, hex } from '../src/render/color.ts';
import { Frame } from '../src/render/frame.ts';
import { PLAYER, SURVIVORS } from '../src/render/models/looks.ts';
import type { Held } from '../src/render/models/person.ts';
import type { Vox } from '../src/render/vox.ts';
import { savePng } from './lib/png.ts';

const [, , file = 'plans/sheet.png', what = 'player'] = process.argv;
const W = 480;
const H = 360;
const frame = new Frame();
frame.resize(W, H);
frame.C.fill((hex(0x584f4a) | 0x40000000) >>> 0);

function put(s: Sprite, pal: Uint32Array, x: number, y: number): void {
  if (s.shadow) frame.shadow(s.shadow, x, y);
  frame.blit(s, pal, x, y);
}

/** Lays pictures out in rows from left to right. */
function flow(cells: { s: Sprite; pal: Uint32Array }[], wide: number, high: number): void {
  const n = Math.floor((W - 16) / wide);
  cells.forEach((c, i) => put(c.s, c.pal, 8 + wide / 2 + (i % n) * wide, high - 8 + Math.floor(i / n) * high));
}

const cell = (v: Vox, a: number): { s: Sprite; pal: Uint32Array } => ({
  s: bake(v, a),
  pal: buildPalette(v.slots),
});
const does = (more: Partial<Doing>): Vox => bodyOf(PLAYER, { ...idle(), ...more });

if (what === 'dead') {
  const dead = new Dead();
  const acts = [Act.Reach, Act.Reach + 1, Act.Shuffle + 1, Act.Wind, Act.Hit, Act.Stand, Act.Back, Act.Special];
  const list = [];
  const from = Number(process.argv[4] ?? 0);
  for (let k = from; k <= OLD; k++)
    for (const act of acts)
      list.push({ s: dead.sprite(k, act, k % 2 ? 0.6 : 2.4), pal: dead.palette(k, act, k * 3, 0) });
  flow(list, 58, from > 5 ? 70 : 46);
  console.log(ZOMBIE_KINDS.join(' '));
} else if (what === 'walk') {
  const list = [];
  for (const a of [0.6, 1.6, 2.6, 4.4])
    for (let k = 0; k < 8; k++) list.push(cell(does({ step: k, run: a > 2 }), a));
  flow(list, 40, 44);
} else if (what === 'people') {
  const list = [];
  for (const a of [0.5, 2, 3.5, 5])
    for (const look of Object.values(SURVIVORS)) list.push(cell(bodyOf(look, idle()), a));
  flow(list, 44, 40);
} else {
  const guns: Held[] = ['pistol', 'shotgun', 'smg', 'sniper', 'flamer', 'nailgun', 'bow'];
  const arms: Held[] = ['crowbar', 'machete', 'axe', 'spear'];
  const list = [];
  for (const held of guns)
    for (const a of [0.6, 2.6]) for (const aim of [false, true]) list.push(cell(does({ held, aim }), a));
  for (const held of arms) for (const blow of [-1, 0, 1, 2]) list.push(cell(does({ held, blow }), 0.6));
  for (const kind of ['search', 'work', 'use', 'carry', 'lie', 'sit'] as const)
    for (const work of [0, 1]) list.push(cell(does({ kind, work }), 0.7));
  for (let q = 0; q < 4; q++) list.push(cell(tumble(PLAYER, q), 0.6));
  list.push(cell(does({ crouch: true, step: 1 }), 0.6), cell(does({ held: 'pistol', aim: true, kick: true }), 0.6));
  flow(list, 44, 40);
}
const out = new Uint32Array(W * H);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) out[j * W + i] = frame.C[frame.origin + j * frame.stride + i];
savePng(file, out, W, H, 3);
