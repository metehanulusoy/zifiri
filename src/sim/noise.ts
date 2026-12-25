import { clamp } from '../core/dmath.ts';
import { HEAT, NOISE } from '../data/player.ts';
import { WEATHER } from '../data/weather.ts';
import { sees } from '../world/cast.ts';
import { Ev } from './bus.ts';
import type { Sim, System } from './sim.ts';
import { ZFlag, ZState } from './state.ts';
import { isNight } from './time.ts';

/** Who makes the noise. Steps leave no heat; engines and generators add theirs per second. */
export const From = {
  Step: 0,
  Weapon: 1,
  World: 2,
  Engine: 3,
  Generator: 4,
  Lure: 5,
  Work: 6,
  Zombie: 7,
  Scream: 8,
} as const;

/** The only way to be loud. Rain swallows some of it, thunder nearly everything. */
export function makeNoise(sim: Sim, x: number, y: number, radius: number, from: number): void {
  const { sky } = sim.s;
  const now = WEATHER[sky.now].noise;
  const rain = now + (WEATHER[sky.next].noise - now) * sky.blend;
  const r = radius * rain * (sky.cover > 0 ? NOISE.thunder : 1);
  if (r > 4) sim.bus.emit(Ev.Noise, x, y, r, from);
}

export function heatCell(x: number, y: number): number {
  const c = HEAT.cells - 1;
  return clamp(Math.floor(y / HEAT.cell), 0, c) * HEAT.cells + clamp(Math.floor(x / HEAT.cell), 0, c);
}

/** A cell that has just called a group is numb: it holds the seconds until it feels again as a negative number. */
export function addHeat(sim: Sim, x: number, y: number, amount: number): void {
  const { heat } = sim.s;
  const c = heatCell(x, y);
  if (heat[c] >= 0) heat[c] = Math.min(HEAT.full, heat[c] + amount);
}

/** Loud events counted per cell in the current second. */
const counted = new Uint8Array(HEAT.cells * HEAT.cells);

/** Sleeping ears wake up, waking ones turn towards the sound. */
function hear(sim: Sim, x: number, y: number, r: number, from: number): void {
  const { zombies: z } = sim.s;
  const lure = from === From.Lure;
  // Where one can get to on foot: they stop at the shore, see fields.ts.
  const at = sim.flow.base.nearest(x, y);
  for (let i = 0; i < z.n; i++) {
    // A wave that waits for its time lets the others shoot; only an alarm clock is too much.
    if (z.alive[i] === 0 || ((z.flags[i] & ZFlag.Gathering) !== 0 && !lure)) continue;
    const dx = z.x[i] - x;
    const dy = z.y[i] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > r * r) continue;
    const inner = r * NOISE.behindWall;
    if (d2 > inner * inner && !sees(sim.world, x, y, z.x[i], z.y[i])) continue;
    const state = z.state[i];
    if (state === ZState.Attack || state === ZState.Stun || (state === ZState.Chase && !lure)) continue;
    // Whoever was called to a place does not turn round for the window his neighbour breaks on the way. A scream
    // is another matter: there is somebody to be had.
    if (from === From.World && (z.flags[i] & ZFlag.Lured) !== 0) continue;
    // The horde of the night knows where it is going. A hum beside the way does not turn it aside.
    if (from === From.Generator && (z.flags[i] & ZFlag.Wave) !== 0) continue;
    if (state === ZState.Chase && z.lost[i] < 1) continue;
    if (state === ZState.Sleep) z.flags[i] &= ~ZFlag.Lying;
    if (state !== ZState.Investigate || lure) sim.bus.emit(Ev.Noticed, z.x[i], z.y[i], i, z.kind[i], 0);
    z.state[i] = ZState.Investigate;
    // Nobody hears exactly; the further away, the vaguer.
    const off = Math.min(60, Math.sqrt(d2) * 0.12);
    z.tx[i] = at.x + sim.rng.ai.range(-off, off);
    z.ty[i] = at.y + sim.rng.ai.range(-off, off);
    z.t[i] = 0;
    if (lure) z.flags[i] |= ZFlag.Lured;
  }
}

export const noise: System = {
  name: 'noise',
  on: {
    [Ev.Noise](sim, e) {
      const { bus } = sim;
      const x = bus.x(e);
      const y = bus.y(e);
      const r = bus.a(e);
      const from = bus.b(e);
      if (from !== From.Zombie) hear(sim, x, y, r, from);
      if (from === From.Step || from === From.Engine || from === From.Generator || from === From.Zombie) return;
      const c = heatCell(x, y);
      if (counted[c] >= HEAT.maxPerSecond) return;
      counted[c]++;
      addHeat(sim, x, y, r * HEAT.perNoise);
    },
  },
  init() {
    counted.fill(0);
  },
  step(sim) {
    const { s } = sim;
    if (s.tick % 60 !== 0) return;
    counted.fill(0);
    const { heat } = s;
    for (let c = 0; c < heat.length; c++)
      heat[c] = heat[c] < 0 ? Math.min(0, heat[c] + 1) : heat[c] * (1 - HEAT.fade);
    // Hot cells attract whoever roams nearby.
    const { zombies: z } = s;
    if (s.tick % 240 !== 0 || isNight(s)) return;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || z.state[i] !== ZState.Wander) continue;
      const c = hottestAround(heat, heatCell(z.x[i], z.y[i]));
      if (c < 0) continue;
      z.state[i] = ZState.Investigate;
      z.tx[i] = ((c % HEAT.cells) + 0.5) * HEAT.cell;
      z.ty[i] = (Math.floor(c / HEAT.cells) + 0.5) * HEAT.cell;
      z.t[i] = 0;
    }
  },
};

function hottestAround(heat: Float32Array, c: number): number {
  const cx = c % HEAT.cells;
  const cy = Math.floor(c / HEAT.cells);
  let best = -1;
  let top: number = HEAT.calls;
  for (let y = Math.max(0, cy - 2); y <= Math.min(HEAT.cells - 1, cy + 2); y++)
    for (let x = Math.max(0, cx - 2); x <= Math.min(HEAT.cells - 1, cx + 2); x++) {
      const v = heat[y * HEAT.cells + x];
      if (v > top) {
        top = v;
        best = y * HEAT.cells + x;
      }
    }
  return best;
}
