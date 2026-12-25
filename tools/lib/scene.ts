import { Btn, idleInput, type InputFrame } from '../../src/sim/input.ts';
import { lightSeen } from '../../src/sim/light.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { crowd, stand } from './yard.ts';

const T = 16;
/** Seconds between two shots: the pistol could go a little faster than a person does. */
const BEAT = 0.34;
/** Quick slots of the yard, and when the bottle is taken and thrown, in seconds after the lamps go on. */
const [PISTOL, BOTTLE] = [0, 5];
const [TAKE, THROW, BACK] = [1.7, 2.1, 2.7];

/** The lamps are out, and the wave comes up the street. */
export function arrive(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  for (const st of s.structures) if (st?.kind === 'projector') Object.assign(st, { on: false, fuel: 0 });
  // The side of the yard that the cover picture leaves open.
  for (let x = 137; x < 144; x++) stand(sim, 'barricade', x, 129);
  Object.assign(p, { hp: 96, stamina: 100, level: 11, xp: 0 });
  p.light.on = false;
  p.slots[PISTOL]!.mag = 12;
  // Friends would go inside, and through the wall of the house they are green shapes in the middle of the film.
  s.people.length = 0;
  crowd(sim, 152.5, 133, 3.5, 6, 46, ['walker', 'walker', 'walker', 'runner', 'armored']);
  crowd(sim, 140, 149, 7, 3, 30, ['walker', 'walker', 'walker', 'runner']);
  spawnZombie(sim, 151 * T, 133.5 * T, 'boomer', ZState.Chase);
  spawnZombie(sim, 155 * T, 136 * T, 'boomer', ZState.Chase);
  spawnZombie(sim, 156 * T, 132 * T, 'giant', ZState.Chase);
}

/** The one in the light that is nearest to a point so many pixels in front of the fence. */
function target(sim: Sim, ahead: number): { x: number; y: number } | null {
  const { player: p, zombies: z } = sim.s;
  let best = null;
  let near = 200 * 200;
  for (let i = 0; i < z.n; i++) {
    const d = (z.x[i] - p.x - ahead) ** 2 + (z.y[i] - p.y) ** 2;
    if (z.alive[i] === 0 || d >= near || lightSeen(sim, z.x[i], z.y[i]) < 0.4) continue;
    near = d;
    best = { x: z.x[i] - p.x, y: z.y[i] - p.y };
  }
  return best;
}

/** The hands on the controls: wait in the dark, throw the switch, fire, throw a bottle, fire, and go dark again. */
export function act(sim: Sim, frame: number, on: number, off: number): InputFrame {
  const t = frame / 60;
  const { player: p } = sim.s;
  const f = idleInput();
  [f.ax, f.ay] = [Math.cos(p.angle) * 80, Math.sin(p.angle) * 80];
  const now = (at: number): boolean => frame === Math.round(at * 60);
  if (now(on) || now(off)) f.cmds.push({ type: 'master' });
  if (now(on + 0.5) || now(off + 0.1)) f.buttons |= Btn.Light;
  if (now(on + TAKE)) f.cmds.push({ type: 'slot', i: BOTTLE });
  if (now(on + BACK)) f.cmds.push({ type: 'slot', i: PISTOL });
  // The feet stay where they are: when the picture glides, every pixel of it changes, and a GIF grows by half.
  if (t < on + 0.9 || t > off - 0.2) return f;
  const bottle = t >= on + TAKE && t < on + BACK;
  const at = target(sim, bottle ? 130 : 0);
  if (!at) return f;
  [f.ax, f.ay] = [at.x, at.y];
  if (bottle ? now(on + THROW) : (t - on) % BEAT < 0.1) f.buttons |= Btn.Fire;
  return f;
}
