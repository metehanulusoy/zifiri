import { hash2f } from '../../core/rng.ts';
import { BASE } from '../../data/palette.ts';
import type { Sim } from '../../sim/sim.ts';
import { MAP } from '../../world/grid.ts';
import { placeOf } from '../actors/things.ts';
import type { Camera } from '../camera.ts';
import { FLAG, hex } from '../color.ts';
import type { Frame } from '../frame.ts';

const HEAT = [BASE.lamp, BASE.gold, BASE.orange, BASE.ember].map(c => (hex(c) | (FLAG.GLOW << 24)) >>> 0);
/** Pictures per second. Fire that moves on every frame looks like static, not like something drawn. */
const RATE = 11;
/** More tongues than this in one place only cost time. */
const MOST = 24;

/**
 * One tongue of fire: a belly close to the ground, a tip that sways, white at the root and red where it frays.
 * `wide` and `tall` are pixels, `z` is the height of its root.
 */
function tongue(
  f: Frame,
  sx: number,
  sy: number,
  z: number,
  wide: number,
  tall: number,
  phase: number,
  n: number,
): void {
  const rows = Math.round(tall);
  for (let j = 0; j < rows; j++) {
    const k = j / rows;
    const half = wide * 0.5 * (k < 0.28 ? 0.7 + k : Math.pow((1 - k) / 0.72, 0.85));
    const sway = Math.sin(n * 0.85 + phase + j * 0.42) * k * (1 + wide * 0.22);
    const to = Math.round(sway + half);
    for (let i = Math.round(sway - half); i <= to; i++) {
      const cold = (Math.abs(i - sway) / (half + 0.6)) * 0.55 + k * 0.72;
      f.dot(sx + i, sy, z + j, HEAT[cold < 0.36 ? 0 : cold < 0.62 ? 1 : cold < 0.94 ? 2 : 3]);
    }
  }
}

/** Everything that burns with an open flame: thrown fire, camp fires, torches and burning bodies. */
export function flames(f: Frame, cam: Camera, sim: Sim, time: number, calm: boolean): void {
  const { s, world } = sim;
  const n = Math.floor(time * (calm ? 4 : RATE));
  const pulse = (seed: number, k = 0): number => hash2f(n + k, seed, 77);
  for (const q of s.patches) {
    if (q.kind !== 'fire' || !cam.sees(q.x, q.y, 60, 60)) continue;
    const full = Math.min(1, (q.total - q.t) * 4 + 0.3) * Math.min(1, q.t / 1.2);
    const count = Math.min(MOST, Math.max(2, Math.round(q.radius * q.radius * 0.015)));
    const id = Math.round(q.x * 3 + q.y * 7);
    const home = world.building[(q.y >> 4) * MAP + (q.x >> 4)];
    for (let i = 0; i < count; i++) {
      // Each tongue rises, licks and dies, and the next one stands somewhere else.
      const life = time * (0.9 + hash2f(i, id, 1) * 0.7) + hash2f(i, id, 2) * 9;
      const turn = Math.floor(life);
      const far = Math.sqrt((i + hash2f(i, turn, id)) / count) * 0.9;
      const a = i * 2.4 + hash2f(turn, i, id) * 1.6;
      const x = q.x + Math.cos(a) * far * q.radius;
      const y = q.y + Math.sin(a) * far * q.radius;
      if (world.building[(y >> 4) * MAP + (x >> 4)] !== home) continue;
      const size = Math.sin(Math.PI * Math.min(1, (life - turn) * 1.05 + 0.08)) * full * (1 - far * 0.42);
      const tall = (9 + hash2f(i, id, 3) * 9) * size;
      if (tall < 2) continue;
      tongue(f, Math.floor(cam.sx(x, y)), Math.floor(cam.sy(x, y)), 1, 3 + tall * 0.34, tall, i * 1.7, n);
    }
  }
  for (const st of s.structures) {
    if (!st || st.fuel <= 0 || (st.kind !== 'campfire' && st.kind !== 'torchStand')) continue;
    const { x, y } = placeOf(st);
    if (!cam.sees(x, y, 60, 60)) continue;
    const sx = Math.floor(cam.sx(x, y));
    const sy = Math.floor(cam.sy(x, y));
    if (st.kind === 'torchStand') {
      tongue(f, sx, sy, 16, 4, 7 + pulse(st.id) * 3, st.id, n);
      continue;
    }
    // The last wood burns low.
    const low = 0.55 + 0.45 * Math.min(1, st.fuel / 30);
    tongue(f, sx - 4, sy, 3, 5, (7 + pulse(st.id, 1) * 3) * low, 1, n);
    tongue(f, sx + 4, sy + 1, 3, 5, (6 + pulse(st.id, 2) * 4) * low, 3, n);
    tongue(f, sx, sy + 1, 3, 7, (12 + pulse(st.id, 3) * 4) * low, 0, n);
  }
  const { zombies: z, player: p } = s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] !== 1 || z.burn[i] <= 0 || !cam.sees(z.x[i], z.y[i])) continue;
    const sx = Math.floor(cam.sx(z.x[i], z.y[i]));
    const sy = Math.floor(cam.sy(z.x[i], z.y[i])) + 1;
    tongue(f, sx - 3 + (i & 1), sy, 5, 4, 7 + pulse(i, 1) * 4, i, n);
    tongue(f, sx + 2, sy, 10, 4, 8 + pulse(i, 2) * 4, i + 2, n);
  }
  if (p.torch > 0 && p.mode !== 'dead' && p.vehicle < 0) {
    const x = p.x + Math.cos(p.angle) * 7;
    const y = p.y + Math.sin(p.angle) * 7;
    tongue(f, Math.floor(cam.sx(x, y)), Math.floor(cam.sy(x, y)), 20, 4, 7 + pulse(5) * 3, 0, n);
  }
}
