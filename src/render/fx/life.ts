import { BASE } from '../../data/palette.ts';
import { hash2f } from '../../core/rng.ts';
import { LAMP_KEY } from '../../sim/light.ts';
import type { Sim } from '../../sim/sim.ts';
import { ZFlag, ZState } from '../../sim/state.ts';
import { daylight } from '../../sim/time.ts';
import { Ground, MAP, TILE, type Spot, type World } from '../../world/grid.ts';
import type { Library } from '../actors/library.ts';
import type { Cast } from '../actors/cast.ts';
import { EXHAUST, placeOf } from '../actors/things.ts';
import type { Camera } from '../camera.ts';
import { FLAG, hex } from '../color.ts';
import type { Frame } from '../frame.ts';
import type { Lights } from '../lights.ts';
import { Vox } from '../vox.ts';
import { Bit, CHIPS, type Particles } from './particles.ts';

const LAMP_GLOW = (hex(BASE.lamp) | (FLAG.GLOW << 24)) >>> 0;
const DAMP = [225, 214, 170] as const;
/** Share of street lamps with a dying cell in them. */
const SPUTTER = 0.16;

interface Hanging {
  x: number;
  y: number;
  angle: number;
  board: 'red' | 'signblue' | 'signgreen' | 'mustard' | 'plum';
  phase: number;
}

const BOARDS = ['red', 'signblue', 'signgreen', 'mustard', 'plum'] as const;

/** Shop board on an iron arm. `lean` is how far the wind has pushed it. */
function board(color: (typeof BOARDS)[number], lean: number): Vox {
  const v = new Vox(20, 11, 30);
  v.box(9, 5, 27, 9, 1, 1, v.color('iron')).box(9, 5, 24, 1, 1, 4, v.color('iron'));
  const c = v.color(color);
  const t = v.color('cream');
  for (let z = 0; z < 8; z++) {
    const push = Math.round((lean * (8 - z)) / 4);
    v.box(11, 5 + push, 18 + z, 7, 1, 1, c);
    if (z === 2 || z === 5) v.box(12, 5 + push, 18 + z, 5, 1, 1, t);
  }
  v.put(12, 5, 26, v.color('steel')).put(16, 5, 26, v.color('steel'));
  return v;
}

/** Small things that make the town look lived in: smoke, papers in the wind, swinging boards, tired lamps. */
export class Life {
  private readonly spots: { paper: Spot[]; smoke: Spot[] };
  private readonly boards: Hanging[] = [];
  private gust = 0;
  private puff = 0;
  private sheet = 4;
  private readonly lib: Library;
  /** Direction and strength of the wind right now, pixels per second. */
  windX = 14;
  windY = 5;

  constructor(world: World, lib: Library) {
    this.lib = lib;
    this.spots = {
      paper: world.spots.filter(s => s.kind === 'paper'),
      smoke: world.spots.filter(s => s.kind === 'smoke'),
    };
    for (const b of world.buildings)
      for (const s of b.signs) {
        const k = hash2f(b.id, s.from, 11);
        if (k < 0.25) continue;
        const at = s.from + s.width;
        const [x, y, angle] =
          s.side === 0
            ? [b.x + at, b.y, -Math.PI / 2]
            : s.side === 2
              ? [b.x + at, b.y + b.l, Math.PI / 2]
              : s.side === 1
                ? [b.x + b.w, b.y + at, 0]
                : [b.x, b.y + at, Math.PI];
        this.boards.push({
          x: x * TILE + Math.cos(angle) * 11,
          y: y * TILE + Math.sin(angle) * 11,
          angle,
          board: BOARDS[Math.floor(k * 97) % BOARDS.length],
          phase: k * 40,
        });
      }
  }

  update(sim: Sim, cam: Camera, parts: Particles, lights: Lights, time: number, dt: number, calm: boolean): void {
    const { s, world } = sim;
    // The wind turns slowly and comes in gusts; storms blow harder.
    this.gust = 0.5 + 0.5 * Math.sin(time * 0.37) * Math.sin(time * 0.11 + 2);
    const hard = s.sky.now === 'storm' ? 2.6 : s.sky.now === 'rain' ? 1.4 : 1;
    const a = Math.sin(time * 0.021 + s.day) * 1.4;
    this.windX = parts.windX = Math.cos(a) * (8 + this.gust * 26) * hard;
    this.windY = parts.windY = Math.sin(a) * (8 + this.gust * 26) * hard;

    this.puff += dt;
    if (this.puff > 0.22) {
      this.puff = 0;
      for (const c of this.spots.smoke)
        if (cam.sees(c.x, c.y, 60, 90) && Math.random() < 0.6)
          parts.add(Bit.Smoke, c.x, c.y, c.n || 52, 0, 0, 14, 2.6, hex(BASE.steel), 3);
    }
    this.sheet -= dt;
    if (this.sheet < 0) {
      this.sheet = 5 + Math.random() * 9;
      this.throwPaper(sim, cam, parts);
    }
    if (daylight(s) < 0.25 && !calm)
      for (const l of world.lamps) {
        if (hash2f(l.prop, 3, 5) > SPUTTER || s.edits.get(LAMP_KEY + l.prop) === 1) continue;
        // Long dark, then two blinks. Never more: quick flicker can harm people.
        const t = (time + hash2f(l.prop, 9, 5) * 30) % 13;
        const lit = t < 0.16 || (t > 0.7 && t < 1.5);
        if (!lit || !cam.sees(l.x, l.y, 60, 60)) continue;
        lights.flash(l.x, l.y, 62, DAMP, 0.05);
      }
  }

  private throwPaper(sim: Sim, cam: Camera, parts: Particles): void {
    const near = this.spots.paper.filter(p => cam.sees(p.x, p.y, 60, 60));
    let x: number;
    let y: number;
    if (near.length > 0) ({ x, y } = near[Math.floor(Math.random() * near.length)]);
    else {
      // Nothing marked here: let a leaf or a sheet drift in with the wind.
      const at = cam.toWorld(Math.random() * cam.w, Math.random() * cam.h);
      x = at.x;
      y = at.y;
    }
    const tx = x >> 4;
    const ty = y >> 4;
    if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) return;
    const t = ty * MAP + tx;
    if (sim.world.building[t] !== 0) return;
    const g = sim.world.ground[t];
    const street = g === Ground.Asphalt || g === Ground.Sidewalk || g === Ground.Yard || g === Ground.Concrete;
    if (street)
      parts.add(Bit.Paper, x, y, 4, this.windX, this.windY, 26, 14, CHIPS.paper[Math.random() < 0.5 ? 0 : 1]);
    else
      for (let k = 0; k < 4; k++)
        parts.add(
          Bit.Leaf,
          x + k * 9,
          y - k * 6,
          20 + k * 5,
          this.windX,
          this.windY,
          -4,
          6,
          CHIPS.leaf[k % CHIPS.leaf.length],
        );
  }

  /** Boards over the shop doors. */
  hang(cast: Cast, cam: Camera, time: number, calm: boolean): void {
    for (const h of this.boards) {
      if (!cam.sees(h.x, h.y, 60, 60)) continue;
      const swing = calm ? 0 : Math.sin(time * 2.1 + h.phase) * (0.4 + this.gust * 1.3);
      const lean = Math.max(-1, Math.min(1, Math.round(swing)));
      const name = `board${h.board}${lean}`;
      const make = (): Vox => board(h.board, lean);
      cast.add(this.lib.view(name, make, h.angle + cam.angle, 16), this.lib.palette(name, make), h.x, h.y, 0);
    }
  }

  /** Heads of the street lamps that hang on the base's power. */
  lamps(sim: Sim, f: Frame, cam: Camera): void {
    const { s, world } = sim;
    if (!s.base.street) return;
    for (const l of world.lamps) {
      if (s.edits.get(LAMP_KEY + l.prop) !== 1 || !cam.sees(l.x, l.y, 60, 60)) continue;
      const p = world.props[l.prop];
      const a = (p.rot * Math.PI) / 2;
      const x = p.x + Math.cos(a) * 10;
      const y = p.y + Math.sin(a) * 10;
      const sx = Math.floor(cam.sx(x, y));
      const sy = Math.floor(cam.sy(x, y));
      for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) f.dot(sx + i, sy + j, 44, LAMP_GLOW);
    }
  }
}

/** Flames, smoke and sparks of everything that burns or runs, a few per frame. */
export function smoulder(sim: Sim, cam: Camera, parts: Particles, dt: number): void {
  const { s } = sim;
  const often = (perSecond: number): boolean => Math.random() < perSecond * dt;
  const spark = (x: number, y: number, z: number, wide: number, up: number): void => {
    const [i, j] = [(Math.random() - 0.5) * wide, (Math.random() - 0.5) * wide];
    parts.add(Bit.Ember, x + i, y + j, z, i, j, up, 0.7 + Math.random() * 0.8);
  };
  for (const st of s.structures) {
    if (!st) continue;
    const { x, y } = placeOf(st);
    if (!cam.sees(x, y, 60, 60)) continue;
    if (st.kind === 'campfire' && st.fuel > 0) {
      if (often(5)) spark(x, y, 12, 5, 26);
      if (often(3)) parts.add(Bit.Smoke, x, y, 20, 0, 0, 14, 1.8, 0, 3);
    } else if (st.kind === 'torchStand' && st.fuel > 0) {
      if (often(1.5)) spark(x, y, 22, 2, 20);
    } else if (st.kind === 'generator' && st.on) {
      if (often(6)) parts.add(Bit.Smoke, x + EXHAUST.generator.x, y, EXHAUST.generator.z, 0, 0, 16, 1.3, 0, 2);
    }
  }
  for (const q of s.patches) {
    if (!cam.sees(q.x, q.y, 60, 60)) continue;
    const fade = Math.min(1, q.t / 1.5);
    if (q.kind === 'fire') {
      if (often(q.radius * 0.45 * fade)) spark(q.x, q.y, 8, q.radius, 34);
      if (often(q.radius * 0.12)) parts.add(Bit.Smoke, q.x, q.y, 20, 0, 0, 20, 1.9, 0, 3 + q.radius * 0.07);
    } else if (q.kind === 'acid') {
      if (often(9 * fade)) {
        const a = Math.random() * 6.28;
        const d = Math.random() * q.radius;
        parts.add(Bit.Acid, q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, 1, 0, 0, 22, 0.4, CHIPS.acid[0]);
      }
    } else if (q.kind === 'flare') {
      if (often(30))
        parts.add(Bit.Spark, q.x, q.y, 3, (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 50, 0.3);
      if (often(7)) parts.add(Bit.Smoke, q.x, q.y, 5, 0, 0, 20, 1.6, hex(BASE.rose), 3);
    } else if (q.kind === 'smoke' && often(9)) parts.add(Bit.Smoke, q.x, q.y, 6, 0, 0, 34, 4, hex(BASE.orange), 5);
  }
  for (const q of s.shots)
    if (q.kind === 'acid' && often(26)) parts.add(Bit.Acid, q.x, q.y, q.z, 0, 0, 0, 0.5, CHIPS.acid[0]);
  for (const v of s.vehicles) {
    if (v.kind !== 'truck' || !cam.sees(v.x, v.y, 60, 60)) continue;
    const c = Math.cos(v.angle);
    const d = Math.sin(v.angle);
    if (v.engine && often(7))
      parts.add(
        Bit.Smoke,
        v.x + c * EXHAUST.truck.x,
        v.y + d * EXHAUST.truck.x,
        EXHAUST.truck.z,
        -c * 12,
        -d * 12,
        6,
        0.9,
        hex(BASE.ash),
        2,
      );
    if (v.hp < 120 && often(v.hp <= 0 ? 9 : 4))
      parts.add(Bit.Smoke, v.x + c * 14, v.y + d * 14, 12, 0, 0, 18, 1.8, 0, 3);
  }
  const { zombies: z, player: p } = s;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && z.burn[i] > 0 && cam.sees(z.x[i], z.y[i]) && often(4)) spark(z.x[i], z.y[i], 14, 6, 26);
    else if ((z.flags[i] & ZFlag.Charging) !== 0 && z.state[i] !== ZState.Sleep && often(20))
      parts.add(Bit.Dust, z.x[i], z.y[i], 1, 0, 0, 8, 0.6, 0, 4);
  if (p.torch > 0 && p.mode !== 'dead' && often(1.5))
    spark(p.x + Math.cos(p.angle) * 7, p.y + Math.sin(p.angle) * 7, 26, 2, 18);
  if (s.sky.now === 'snow' && s.player.mode === 'free' && often(0.7))
    parts.add(
      Bit.Smoke,
      p.x + Math.cos(p.angle) * 6,
      p.y + Math.sin(p.angle) * 6,
      17,
      0,
      0,
      4,
      0.7,
      hex(BASE.bone),
      1.6,
    );
}
