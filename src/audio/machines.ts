/** Things that hum, burn and rattle by themselves, for as long as the state says that they do. */
import { HELICOPTER } from '../data/happenings.ts';
import { STRUCTURES } from '../data/structures.ts';
import { TRUCK } from '../data/vehicles.ts';
import { midX, midY } from '../sim/economy/places.ts';
import type { Patch, Structure } from '../sim/state.ts';
import { DT } from '../sim/time.ts';
import type { SoundId } from './bank.ts';
import { clamp } from './dsp.ts';
import type { Stage } from './stage.ts';
import type { Cue } from './voices.ts';

interface Want {
  id: SoundId;
  tag: number;
  x: number;
  y: number;
  db: number;
}

const SCAN = 0.12;
/** Tags keep structures, patches, vehicles and bodies apart. */
const PATCH = 4000;
const CAR = 5000;
const HAND = 6000;
/** Further away than this nothing on the list is heard. */
const REACH = 420;

/** The fuse of a bomb spits like a small flare. */
const BURNING: Partial<Record<Patch['kind'], SoundId>> = {
  fire: 'fireLoop',
  flare: 'flareLoop',
  clock: 'clockRing',
  bomb: 'flareLoop',
};

/** A helicopter further out than this is only a flutter; after so many seconds it is gone. */
const FAINT = 2100;
const GONE = 10;

const share = (k: number): number => 20 * Math.log10(Math.max(k, 1e-3));

export class Machines {
  private readonly list: Want[] = [];
  private n = 0;
  private due = 0;
  /** Which floodlights burn; 0 unknown, 1 dark, 2 lit. */
  private readonly lit = new Map<number, number>();
  private horn = 0;
  private readonly hornAt = { x: 0, y: 0 };
  private flame = 0;
  private readonly flameAt = { x: 0, y: 0 };
  private talk = 0;
  /** Helicopter: `t` seconds after it has passed over (x, y), flying along (dx, dy). */
  private readonly fly = { state: -1, t: 0, x: 0, y: 0, dx: 1, dy: 0 };
  private readonly cue: Cue = {};

  reset(): void {
    this.lit.clear();
    this.n = 0;
    this.horn = 0;
    this.flame = 0;
    this.talk = 0;
    this.fly.state = -1;
  }

  /** The horn sounds for as long as it is asked again. */
  honk(st: Stage, x: number, y: number): void {
    this.horn = st.clock + 0.55;
    this.hornAt.x = x;
    this.hornAt.y = y;
  }

  spray(st: Stage, x: number, y: number): void {
    this.flame = st.clock + 0.14;
    this.flameAt.x = x;
    this.flameAt.y = y;
  }

  /** Somebody listens to the radio: the static comes up for a while. */
  tune(st: Stage, seconds: number): void {
    this.talk = st.clock + seconds;
  }

  /** 0 far away and on its way, 1 overhead now, 2 comes down to stay. */
  helicopter(st: Stage, state: number, x: number, y: number): void {
    const { fly } = this;
    const { player: p, story, t } = st.sim.s;
    if (state === 0) {
      const d = Math.hypot(p.x - x, p.y - y) || 1;
      fly.dx = (p.x - x) / d;
      fly.dy = (p.y - y) / d;
      const plan = story.events.find(e => e.kind === 'helicopter');
      fly.t = plan && plan.at > t ? (t - plan.at) * DT : -20;
    } else fly.t = 0;
    fly.state = state;
    fly.x = x;
    fly.y = y;
  }

  frame(st: Stage): void {
    if (st.clock >= this.due) {
      this.due = st.clock + SCAN;
      this.n = 0;
      this.structures(st);
      this.patches(st);
    }
    for (let i = 0; i < this.n; i++) {
      const w = this.list[i];
      st.voices.hold(w.id, w.tag, w.x, w.y, w.db);
    }
    this.vehicles(st);
    this.sky(st);
    const { player: p } = st.sim.s;
    if (st.clock < this.horn) st.voices.hold('horn', 0, this.hornAt.x, this.hornAt.y);
    if (st.clock < this.flame) st.voices.hold('flameLoop', 0, this.flameAt.x, this.flameAt.y);
    if (p.torch > 0 && p.mode !== 'dead') st.voices.hold('fireLoop', HAND, p.x, p.y, -9, 1.15);
  }

  private want(id: SoundId, tag: number, x: number, y: number, level = 0): void {
    const w = (this.list[this.n] ??= { id, tag, x, y, db: 0 });
    w.id = id;
    w.tag = tag;
    w.x = x;
    w.y = y;
    w.db = level;
    this.n++;
  }

  private structures(st: Stage): void {
    const { s } = st.sim;
    const { ear } = st;
    let load = 0;
    for (const q of s.structures) if (q?.powered && STRUCTURES[q.kind].power > 0) load += STRUCTURES[q.kind].power;
    let thunk = 0;
    for (const q of s.structures) {
      if (!q) continue;
      const x = midX(q);
      const y = midY(q);
      if (Math.abs(x - ear.x) > REACH || Math.abs(y - ear.y) > REACH) continue;
      if (q.kind === 'projector') thunk += this.lamp(st, q, x, y, thunk);
      const works = q.on && q.powered;
      switch (q.kind) {
        case 'generator': {
          if (!works) break;
          // Every lamp more leans on the engine: the calm run gives way to the strained one.
          const k = clamp(load / 10, 0, 1);
          this.want('generatorRun', q.id, x, y, share(Math.sqrt(1 - 0.85 * k)));
          if (k > 0.05) this.want('generatorLoad', q.id, x, y, share(Math.sqrt(k)));
          break;
        }
        case 'projector':
          if (works) this.want('lampHum', q.id, x, y);
          break;
        case 'electricFence':
          if (works) this.want('fenceHum', q.id, x, y);
          break;
        case 'radio':
          if (works) this.want('radioStatic', q.id, x, y, st.clock < this.talk ? 6 : -10);
          break;
        case 'campfire':
          if (q.fuel > 0) this.want('fireLoop', q.id, x, y);
          break;
        case 'torchStand':
          if (q.fuel > 0) this.want('fireLoop', q.id, x, y, -8);
          break;
      }
    }
  }

  /** Floodlights come on one after the other, each with its own heavy switch. Returns 1 when one did. */
  private lamp(st: Stage, q: Structure, x: number, y: number, before: number): number {
    const now = q.on && q.powered ? 2 : 1;
    const was = this.lit.get(q.id) ?? 0;
    this.lit.set(q.id, now);
    if (was === 0 || was === now) return 0;
    this.cue.late = Math.min(before, 8) * 0.11;
    st.voices.play(now === 2 ? 'lampOn' : 'lampOff', x, y, this.cue);
    return 1;
  }

  private patches(st: Stage): void {
    const { patches, zombies: z } = st.sim.s;
    for (let i = 0; i < patches.length; i++) {
      const p = patches[i];
      if (p.t <= 0) continue;
      const id = BURNING[p.kind];
      // Two patches of one kind side by side sound like one; the place in the list may change.
      const tag = PATCH + (Math.round(p.x + p.y * 7) % 900);
      if (id) this.want(id, tag, p.x, p.y, p.kind === 'fire' ? 5 : p.kind === 'bomb' ? -5 : 0);
    }
    let best = -1;
    let near = 160 * 160;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || z.burn[i] <= 0) continue;
      const d2 = (z.x[i] - st.ear.x) ** 2 + (z.y[i] - st.ear.y) ** 2;
      if (d2 >= near) continue;
      near = d2;
      best = i;
    }
    if (best >= 0) this.want('fireLoop', HAND + 1, z.x[best], z.y[best], 1);
  }

  private vehicles(st: Stage): void {
    for (const v of st.sim.s.vehicles) {
      const speed = Math.abs(v.speed);
      if (v.kind === 'bike') {
        // The hub clicks faster the faster it rolls.
        if (speed > 6)
          st.voices.hold('bikeLoop', CAR + v.id, v.x, v.y, share(clamp(speed / 90, 0.25, 1)), 0.45 + speed / 110);
        continue;
      }
      if (!v.engine) continue;
      const k = clamp(speed / TRUCK.speed, 0, 1);
      // Three gears: the pitch climbs, falls back and climbs again.
      const gear =
        k < 0.3 ? k / 0.3 : k < 0.62 ? 0.35 + (0.65 * (k - 0.3)) / 0.32 : 0.45 + (0.55 * (k - 0.62)) / 0.38;
      const high = clamp((k - 0.04) / 0.2, 0, 1);
      if (high < 0.98)
        st.voices.hold('truckIdle', CAR + v.id, v.x, v.y, share(Math.sqrt(1 - high)), 0.96 + 0.6 * gear);
      if (high > 0.02)
        st.voices.hold('truckHigh', CAR + v.id, v.x, v.y, share(Math.sqrt(high)) + 2 * gear, 0.7 + 0.5 * gear);
    }
  }

  private sky(st: Stage): void {
    const { fly } = this;
    if (fly.state < 0) return;
    fly.t += st.dt;
    if (fly.state === 2) {
      // It sits down and lets the rotor run on.
      const calm = Math.min(9, fly.t * 0.25);
      st.voices.hold('helicopter', 0, fly.x, fly.y, -2 - calm, Math.max(0.86, 1 - fly.t * 0.004));
      return;
    }
    if (fly.t > GONE) {
      fly.state = -1;
      return;
    }
    // On its way it comes straight for the player; what it has passed over stays where it is.
    const { x, y } = fly.state === 0 && fly.t < 0 ? st.sim.s.player : fly;
    const way = fly.t * HELICOPTER.speed;
    const far = Math.max(way, -FAINT);
    const rate = 1 - 0.035 * clamp(way / 500, -1, 1);
    st.voices.hold('helicopter', 0, x + fly.dx * far, y + fly.dy * far, way < -FAINT ? -4 : 0, rate);
  }
}
