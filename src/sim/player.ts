import { clamp, datan2, dcos, dsin } from '../core/dmath.ts';
import { NEEDS, NOISE, PLAYER } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { Ground, MAP, TILE } from '../world/grid.ts';
import { hasSkill } from './bag.ts';
import { Ev } from './bus.ts';
import { contact, settle, wayRound } from './collide.ts';
import { carryFactor, isAfraid, isCold, isWetOut, maxStamina } from './fitness.ts';
import { Who, tileStructure } from './gridmap.ts';
import { Btn } from './input.ts';
import { isIndoors } from './light.ts';
import { From, makeNoise } from './noise.ts';
import type { Sim, System } from './sim.ts';
import type { Player } from './state.ts';
import { DT } from './time.ts';

const ROLL_SHARE = PLAYER.rollSafe / PLAYER.rollTime;
/** Whoever gets less than this share of the way he pushes is caught on something. */
const CAUGHT = 0.7;

/** Spends breath. Returns false when there was not enough, but takes what is there. */
export function spend(sim: Sim, cost: number): boolean {
  const { player: p } = sim.s;
  const enough = p.stamina >= cost;
  if (!enough && p.stamina > 0) sim.bus.emit(Ev.NoStamina, p.x, p.y);
  p.stamina = Math.max(0, p.stamina - cost);
  p.staminaWait = PLAYER.staminaWait;
  return enough;
}

export function groundAt(sim: Sim, x: number, y: number): number {
  const tx = clamp(Math.floor(x / TILE), 0, MAP - 1);
  const ty = clamp(Math.floor(y / TILE), 0, MAP - 1);
  return sim.world.ground[ty * MAP + tx];
}

/** Radius of the sound the player's feet make when moving like this. */
export function stepNoise(sim: Sim): number {
  const { s } = sim;
  const { player: p } = s;
  let r: number = p.crouch ? NOISE.crouch : p.running ? NOISE.run : NOISE.walk;
  if (hasSkill(s, 'softStep')) r *= SKILLS.softStep.value;
  return r + (isAfraid(s) ? NEEDS.fearNoise : 0);
}

let stride = 0;

function footfall(sim: Sim, moved: number): void {
  const { player: p } = sim.s;
  stride += moved;
  const length = p.running ? PLAYER.stride * 1.35 : p.crouch ? PLAYER.stride * 0.7 : PLAYER.stride;
  if (stride < length) return;
  stride = 0;
  const g = groundAt(sim, p.x, p.y);
  const wet = g === Ground.Mud || g === Ground.Water || (isWetOut(sim.s) && !isIndoors(sim, p.x, p.y));
  const r = stepNoise(sim);
  sim.bus.emit(Ev.Step, p.x, p.y, r, g, wet ? 1 : 0);
  makeNoise(sim, p.x, p.y, r, From.Step);
}

function breathe(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  const max = maxStamina(s);
  if (p.staminaWait > 0) p.staminaWait -= DT;
  else p.stamina = Math.min(max, p.stamina + PLAYER.staminaBack * (isCold(s) ? NEEDS.coldStamina : 1) * DT);
}

/** Lets the body speed follow the wish, quickly but not at once. */
function accelerate(p: Player, wx: number, wy: number): void {
  const dx = wx - p.vx;
  const dy = wy - p.vy;
  const d = Math.sqrt(dx * dx + dy * dy);
  const faster = wx * wx + wy * wy > p.vx * p.vx + p.vy * p.vy;
  const step = (faster ? PLAYER.accel : PLAYER.friction) * DT;
  if (d <= step) {
    p.vx = wx;
    p.vy = wy;
  } else {
    p.vx += (dx / d) * step;
    p.vy += (dy / d) * step;
  }
}

function walk(sim: Sim): void {
  const { s, input } = sim;
  const { player: p } = s;
  const l = Math.sqrt(input.mx * input.mx + input.my * input.my);
  const k = l > 1 ? 1 / l : 1;
  const moving = l > 0.08;
  p.crouch = (input.buttons & Btn.Crouch) !== 0;
  const wantsRun = (input.buttons & Btn.Run) !== 0 && moving && !p.crouch && p.mode === 'free';
  p.running = wantsRun && p.stamina > (p.running ? 0 : 8) && p.carrying < 0;
  let speed: number = p.crouch ? PLAYER.crouch : p.running ? PLAYER.run : PLAYER.walk;
  speed *= carryFactor(s);
  if (p.action || p.reload > 0) speed = Math.min(speed, PLAYER.walk * (p.action ? PLAYER.busySpeed : 0.8));
  const tile = Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE);
  if (tileStructure(sim, tile)?.kind === 'barbed') speed *= PLAYER.wireSpeed;
  if (p.running) spend(sim, PLAYER.runCost * DT);
  accelerate(p, input.mx * k * speed, input.my * k * speed);
}

function startRoll(sim: Sim): boolean {
  const { s, input } = sim;
  const { player: p } = s;
  if ((sim.pressed & Btn.Roll) === 0 || p.stamina < PLAYER.rollCost * 0.6 || p.carrying >= 0) return false;
  let x = input.mx;
  let y = input.my;
  let l = Math.sqrt(x * x + y * y);
  if (l < 0.1) {
    x = dcos(p.angle);
    y = dsin(p.angle);
    l = 1;
  }
  spend(sim, PLAYER.rollCost);
  p.mode = 'roll';
  p.action = null;
  p.reload = 0;
  p.rollT = PLAYER.rollTime;
  p.rollX = x / l;
  p.rollY = y / l;
  p.safe = Math.max(p.safe, PLAYER.rollTime * ROLL_SHARE);
  sim.bus.emit(Ev.Roll, p.x, p.y);
  makeNoise(sim, p.x, p.y, stepNoise(sim), From.Step);
  return true;
}

/** Zombies in the way hold the player back; only rolling gets through a crowd. */
function crowd(sim: Sim): void {
  const { player: p, zombies: z } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const dx = p.x - z.x[i];
    const dy = p.y - z.y[i];
    if (dx > 9 || dx < -9 || dy > 9 || dy < -9) continue;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d >= 9 || d === 0) continue;
    p.x += (dx / d) * (9 - d) * 0.5;
    p.y += (dy / d) * (9 - d) * 0.5;
  }
}

/** Leads somebody who pushes towards (wx, wy) and is caught on an edge round it, no faster than he goes. */
function round(sim: Sim, x: number, y: number, wx: number, wy: number): boolean {
  const { player: p } = sim.s;
  const l = Math.sqrt(wx * wx + wy * wy);
  const step = Math.sqrt(p.vx * p.vx + p.vy * p.vy) * DT;
  if (l < 0.1 || step < 0.1) return false;
  const level = Math.abs(wx) > Math.abs(wy);
  const done = level ? (p.x - x) / wx : (p.y - y) / wy;
  if (done * l > step * CAUGHT) return false;
  const by = clamp(wayRound(sim, p.x, p.y, wx, wy, PLAYER.radius, Who.Friend), -step, step);
  if (by === 0) return false;
  settle(sim, level ? p.x : p.x + by, level ? p.y + by : p.y, PLAYER.radius, Who.Friend);
  p.x = contact.x;
  p.y = contact.y;
  return true;
}

function move(sim: Sim): void {
  const { player: p } = sim.s;
  const x = p.x;
  const y = p.y;
  p.x += p.vx * DT;
  p.y += p.vy * DT;
  if (p.mode !== 'roll') crowd(sim);
  settle(sim, p.x, p.y, PLAYER.radius, Who.Friend);
  p.x = contact.x;
  p.y = contact.y;
  const held = contact.edge >= 0 || contact.solid;
  const led =
    held && (p.mode === 'roll' ? round(sim, x, y, p.rollX, p.rollY) : round(sim, x, y, sim.input.mx, sim.input.my));
  const dx = p.x - x;
  const dy = p.y - y;
  const moved = Math.sqrt(dx * dx + dy * dy);
  if (p.mode === 'free' || p.mode === 'act') footfall(sim, moved);
  // Speed lost against a wall is gone, otherwise the body shoots off at the corner.
  if (held && !led) {
    p.vx = clamp(p.vx, -Math.abs(dx) / DT - 20, Math.abs(dx) / DT + 20);
    p.vy = clamp(p.vy, -Math.abs(dy) / DT - 20, Math.abs(dy) / DT + 20);
  }
}

function vault(sim: Sim): void {
  const { player: p } = sim.s;
  const v = p.vault;
  if (!v) {
    p.mode = 'free';
    return;
  }
  v.t += DT / PLAYER.vaultTime;
  const k = clamp(v.t, 0, 1);
  p.x = v.x0 + (v.x1 - v.x0) * k;
  p.y = v.y0 + (v.y1 - v.y0) * k;
  p.vx = 0;
  p.vy = 0;
  if (k < 1) return;
  p.vault = null;
  p.mode = 'free';
}

function aim(sim: Sim): void {
  const { player: p } = sim.s;
  const { ax, ay } = sim.input;
  if (ax !== 0 || ay !== 0) p.angle = datan2(ay, ax);
}

export const player: System = {
  name: 'player',
  init(sim, fresh) {
    stride = 0;
    const at = fresh ? sim.world.spots.find(q => q.kind === 'start') : undefined;
    if (!at) return;
    const { player: p } = sim.s;
    p.x = p.px = at.x;
    p.y = p.py = at.y;
    p.angle = at.angle;
  },
  step(sim) {
    const { s } = sim;
    const { player: p } = s;
    if (p.safe > 0) p.safe -= DT;
    switch (p.mode) {
      case 'dead':
      case 'sleep':
        p.vx = 0;
        p.vy = 0;
        p.running = false;
        if (p.mode === 'sleep') breathe(sim);
        return;
      case 'drive':
        aim(sim);
        p.running = false;
        p.crouch = false;
        breathe(sim);
        return;
      case 'vault':
        vault(sim);
        breathe(sim);
        return;
      case 'roll': {
        p.rollT -= DT;
        // Quick at first, slowing down towards the end.
        const v = PLAYER.rollSpeed * (0.55 + (0.75 * Math.max(0, p.rollT)) / PLAYER.rollTime) * carryFactor(s);
        p.vx = p.rollX * v;
        p.vy = p.rollY * v;
        move(sim);
        if (p.rollT <= 0) p.mode = 'free';
        return;
      }
      default:
        aim(sim);
        // Whoever has to get away drops what his hands are at, and nothing of it is used up.
        if (startRoll(sim)) return;
        walk(sim);
        move(sim);
        if (!p.running) breathe(sim);
    }
  },
};
