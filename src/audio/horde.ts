/** The dead, heard: who groans when, heavy feet, and the murmur of those who are too many to tell apart. */
import { hash2f } from '../core/rng.ts';
import { ZOMBIE_KINDS, type ZombieKind } from '../data/zombies.ts';
import { snowAmount } from '../sim/sky.ts';
import { MAX_ZOMBIES, ZFlag, ZState } from '../sim/state.ts';
import { MAP, TILE } from '../world/grid.ts';
import type { SoundId } from './bank.ts';
import { clamp, lerp } from './dsp.ts';
import { stepOn, THROATS } from './materials.ts';
import { levelAt, locate } from './space.ts';
import type { Stage } from './stage.ts';
import type { Cue } from './voices.ts';

/** So many are heard one by one; everybody else is part of the murmur. */
const NEAREST = 24;
const REACH = 640;
const FAR = 1000;
/** Groans that may begin per second, however many mouths there are. */
const PER_SECOND = 4;
/** One that comes from off screen must not arrive unheard for longer than this. */
const UNHEARD = 6;
const SCAN = 0.1;

/** Feet worth hearing: sound, pixels per step, dB. */
const FEET: Partial<Record<ZombieKind, readonly [SoundId, number, number]>> = {
  armored: ['armoredStep', 17, 0],
  giant: ['giantStep', 25, 0],
  shepherd: ['staff', 40, 0],
};
const RUN_STEP = 25;

const PLAIN: Cue = {};
const IDLE: Cue = { db: -3 };
const UNEXPECTED: Cue = { rank: 70 };

export class Horde {
  /** Clock time at which a zombie may open its mouth again, and when it was heard last. */
  private readonly next = new Float32Array(MAX_ZOMBIES);
  private readonly heard = new Float32Array(MAX_ZOMBIES).fill(-99);
  private readonly count = new Uint8Array(MAX_ZOMBIES);
  private readonly feet = new Float32Array(MAX_ZOMBIES);
  private readonly near = new Int16Array(NEAREST);
  private readonly far = new Float32Array(NEAREST);
  private n = 0;
  private due = 0;
  private tokens = 2;
  /** Murmur: how many, and which way. */
  private many = 0;
  private side = 0;
  private level = 0;
  private lean = 0;
  private readonly cue: Cue = {};

  reset(): void {
    this.next.fill(0);
    this.heard.fill(-99);
    this.n = 0;
    this.many = 0;
    this.level = 0;
  }

  /** Every one of them has its own pitch, and takes turns with the recordings. */
  speak(st: Stage, i: number, id: SoundId, shift = 1, more: Pick<Cue, 'db' | 'rank' | 'mute'> = PLAIN): void {
    const { zombies: z } = st.sim.s;
    const { cue } = this;
    cue.who = i;
    cue.rate = shift * (0.88 + 0.24 * hash2f(i, z.look[i], 5));
    cue.take = this.count[i]++ + i;
    // Among many each single one steps back, or the crowd would drown the guns.
    cue.db = (more.db ?? 0) - 4 * st.crowd;
    cue.rank = more.rank;
    cue.mute = more.mute;
    if (st.voices.play(id, z.x[i], z.y[i], cue)) this.heard[i] = st.clock;
  }

  /** An event has just let it speak, so its idle voice waits. */
  spoke(st: Stage, i: number, wait: number): void {
    this.next[i] = Math.max(this.next[i], st.clock + wait);
  }

  /** The simulation says that this one is restless. */
  nudge(st: Stage, i: number): void {
    if (this.next[i] > st.clock + 0.3 && st.clock - this.heard[i] > 2.5) this.next[i] = st.clock + 0.05;
  }

  frame(st: Stage): void {
    this.tokens = Math.min(3, this.tokens + st.dt * PER_SECOND);
    if (st.clock >= this.due) {
      this.due = st.clock + SCAN;
      this.scan(st);
      this.groan(st);
    }
    this.walk(st);
    this.murmur(st);
  }

  /** Finds the nearest ones and counts the rest. */
  private scan(st: Stage): void {
    const { zombies: z } = st.sim.s;
    const { near, far } = this;
    const { ear } = st;
    let n = 0;
    let close = 0;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0) {
        this.next[i] = 0;
        this.heard[i] = -99;
        continue;
      }
      const dx = z.x[i] - ear.x;
      const dy = z.y[i] - ear.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > REACH * REACH) continue;
      if (d2 < 260 * 260 && z.state[i] !== ZState.Sleep) close++;
      if (n === NEAREST && d2 >= far[n - 1]) continue;
      let k = n < NEAREST ? n++ : n - 1;
      while (k > 0 && far[k - 1] > d2) {
        far[k] = far[k - 1];
        near[k] = near[k - 1];
        k--;
      }
      far[k] = d2;
      near[k] = i;
    }
    this.n = n;
    st.crowd = clamp(close / 20, 0, 1);
    const edge = n === NEAREST ? far[n - 1] : 420 * 420;
    let sum = 0;
    let side = 0;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || z.state[i] === ZState.Sleep) continue;
      const { d, u } = locate(ear, z.x[i], z.y[i]);
      if (d * d <= edge || d > FAR) continue;
      // Those who gather for the night murmur, those who only stand about hardly do.
      const w = levelAt(d, FAR) * (z.flags[i] & ZFlag.Wave || z.state[i] >= ZState.Investigate ? 1 : 0.25);
      sum += w;
      side += w * clamp(u / 260, -1, 1);
    }
    this.many = sum;
    this.side = sum > 0 ? side / sum : 0;
  }

  /** Lets one of them speak, the one who has been silent for the longest. */
  private groan(st: Stage): void {
    const { zombies: z } = st.sim.s;
    const { clock, rng } = st;
    let best = -1;
    let most = 0;
    for (let k = 0; k < this.n; k++) {
      const i = this.near[k];
      if (this.next[i] === 0) {
        // Nobody starts to speak in chorus.
        this.next[i] = clock + rng.range(0.2, 4);
        continue;
      }
      const silent = clock - this.heard[i];
      const hunting = z.state[i] === ZState.Chase || z.state[i] === ZState.Attack;
      const must = hunting && silent > UNHEARD;
      if (!must && this.next[i] > clock) continue;
      const want = Math.min(30, silent) + (must ? 40 : 0) + 6 * (1 - k / NEAREST);
      if (want <= most) continue;
      most = want;
      best = i;
    }
    if (best < 0) return;
    const kind = THROATS[ZOMBIE_KINDS[z.kind[best]]];
    const state = z.state[best];
    if (this.tokens < 1 || state === ZState.Stun || (z.flags[best] & ZFlag.Preparing) !== 0) {
      this.next[best] = clock + 0.4;
      return;
    }
    const asleep = state === ZState.Sleep;
    const hunting = state === ZState.Chase || state === ZState.Attack;
    const slow = asleep ? 2.2 : hunting ? 1 : state === ZState.Investigate ? 1.5 : 2.4;
    this.next[best] = clock + rng.range(kind.every[0], kind.every[1]) * slow * (1 - 0.25 * st.crowd);
    this.tokens--;
    const alarmed = hunting && clock - this.heard[best] > UNHEARD;
    // Many of them close by strain their voices, one alone only sighs.
    const strain = (hunting ? 1 + 0.07 * st.crowd : 0.96) * (asleep ? 1 : lerp(0.97, 1.03, rng.float()));
    const more = alarmed ? UNEXPECTED : hunting ? PLAIN : IDLE;
    this.speak(st, best, asleep ? 'sleeper' : kind.idle, strain, more);
  }

  private walk(st: Stage): void {
    const { s, world } = st.sim;
    const { zombies: z } = s;
    for (let k = 0; k < this.n; k++) {
      const i = this.near[k];
      if (z.alive[i] === 0) continue;
      const kind = ZOMBIE_KINDS[z.kind[i]];
      const feet = FEET[kind];
      const run = kind === 'runner' && z.state[i] === ZState.Chase;
      if (!feet && !run) continue;
      const moved = z.walked[i] - this.feet[i];
      if (moved < (feet ? feet[1] : RUN_STEP)) {
        if (moved < 0) this.feet[i] = z.walked[i];
        continue;
      }
      this.feet[i] = z.walked[i];
      this.cue.who = i;
      this.cue.rate = 1;
      this.cue.take = undefined;
      this.cue.rank = undefined;
      this.cue.mute = false;
      if (feet) {
        this.cue.db = feet[2];
        st.voices.play(feet[0], z.x[i], z.y[i], this.cue);
        if (kind === 'shepherd' && this.count[i]++ % 3 === 0) st.voices.play('bell', z.x[i], z.y[i], this.cue);
        continue;
      }
      const tile = Math.floor(z.y[i] / TILE) * MAP + Math.floor(z.x[i] / TILE);
      this.cue.db = -3;
      const snow = snowAmount(s) > 0.6 && world.building[tile] === 0;
      st.voices.play(stepOn(world.ground[tile] ?? 0, snow), z.x[i], z.y[i], this.cue);
    }
  }

  /** Two copies of one bed of voices, left and right, whose balance follows the horde. */
  private murmur(st: Stage): void {
    const k = 1 - Math.exp(-st.dt / 0.8);
    this.level += (this.many - this.level) * k;
    this.lean += (this.side - this.lean) * k;
    if (this.level < 2.5) return;
    const level = Math.min(3, 2.4 * Math.log2(this.level / 10));
    const right = 0.5 + 0.5 * this.lean;
    st.voices.hold('hordeMurmur', 0, 0, 0, level + 10 * Math.log10(1 - right + 0.02), 1, -0.75);
    st.voices.hold('hordeMurmur', 1, 0, 0, level + 10 * Math.log10(right + 0.02), 0.97, 0.75);
    if (this.level > 6) {
      const { x, y, angle } = st.ear;
      const side = Math.sign(this.lean) * FAR * 0.8;
      st.words.point('horde', 80, 14, x + Math.cos(angle) * side, y - Math.sin(angle) * side);
    }
  }
}
