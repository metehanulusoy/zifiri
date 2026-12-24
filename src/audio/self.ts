/** The player's own body and hands: breath, heart, reloading, and whatever is being worked at. */
import type { ItemId } from '../data/items.ts';
import type { WeaponId } from '../data/weapons.ts';
import { isAfraid, maxHealth, maxStamina } from '../sim/fitness.ts';
import type { Action } from '../sim/state.ts';
import type { SoundId } from './bank.ts';
import { clamp } from './dsp.ts';
import { itemAt, RELOAD } from './materials.ts';
import type { Stage } from './stage.ts';
import type { Cue } from './voices.ts';

/** A sound that comes back while the work goes on: name, seconds until the next, dB. */
type Beat = readonly [SoundId, number, number];

/** Eating and mending: what is heard in which order. The last one repeats. */
const USING: Partial<Record<ItemId, readonly Beat[]>> = {
  food: [
    ['paper', 0.3, -4],
    ['eat', 0.52, 0],
  ],
  meal: [['eat', 0.52, 0]],
  water: [['drink', 0.7, 0]],
  tea: [
    ['teaGlass', 0.45, -2],
    ['drink', 0.8, -2],
  ],
  bandage: [['bandage', 0.86, 0]],
  medkit: [
    ['zip', 0.4, 2],
    ['bandage', 0.86, 0],
  ],
  antibiotic: [
    ['pills', 0.45, 0],
    ['drink', 0.8, -3],
  ],
  flashcell: [
    ['switchClick', 0.3, 0],
    ['magIn', 0.4, -8],
  ],
  book: [['paper', 0.62, 0]],
};

const RUMMAGE: readonly Beat[] = [
  ['rummage', 0.5, 0],
  ['zip', 0.42, 0],
  ['rummage', 0.6, 0],
  ['pickMetal', 0.3, -4],
  ['rummage', 0.55, -2],
  ['paper', 0.4, -4],
];
const LEAVES: readonly Beat[] = [['rustle', 0.6, 4]];
const POUR: readonly Beat[] = [['pour', 1.2, 0]];
const CLOTH: readonly Beat[] = [['pickSoft', 2, 3]];
const TOOLS: readonly Beat[] = [
  ['craft', 0.74, 0],
  ['pickMetal', 0.35, -5],
  ['craft', 0.9, -2],
];

/** Work by the kind of the action. Null: every blow of it is announced, or its end says it all. */
const WORKS: Record<string, readonly Beat[] | null> = {
  craft: TOOLS,
  truck: TOOLS,
  build: null,
  dismantle: null,
  upgrade: null,
  'deed:search': RUMMAGE,
  'deed:body': RUMMAGE,
  'deed:aid': RUMMAGE,
  'deed:refuel': POUR,
  'deed:water': POUR,
  'deed:tea': LEAVES,
  'deed:forage': LEAVES,
  'deed:harvest': LEAVES,
  'deed:job': TOOLS,
  'deed:carry': CLOTH,
  'deed:putDown': CLOTH,
  'deed:patch': [['bandage', 0.86, 0]],
  'deed:pet': [['purr', 4, 0]],
  'deed:feed': [
    ['paper', 0.3, -2],
    ['eat', 0.52, -3],
  ],
  // The line whips out, the float lands, and then there is only the water.
  'deed:fish': [
    ['swingBlade', 0.5, -4],
    ['stepSplash', 2.6, 2],
    ['stepSplash', 3.1, -5],
    ['stepSplash', 2.2, -7],
  ],
  'deed:cook': [
    ['pickMetal', 0.4, 0],
    ['sizzle', 1.3, -7],
  ],
  'deed:sample': [
    ['pickGlass', 0.6, 0],
    ['zip', 0.6, -2],
  ],
  'deed:lab': [
    ['teaGlass', 1.1, -2],
    ['pour', 1.5, -5],
  ],
  // The wheels of the lock, click by click.
  'deed:safe': [['switchClick', 0.21, 3]],
  'deed:fuse': [
    ['switchClick', 0.5, 0],
    ['craft', 0.8, -5],
  ],
  'deed:nails': [['shell', 0.22, -3]],
  'deed:lock': [
    ['doorLocked', 0.55, 0],
    ['hitWood', 0.45, -7],
  ],
  'deed:chop': null,
  'deed:structure': null,
  'deed:tower': null,
  'deed:stoke': null,
  'deed:torchUp': null,
  'deed:light': null,
  'deed:door': null,
};

/** What the hands do right now, or null when they are quiet. */
export function workOf(action: Action, label: string): readonly Beat[] | null {
  if (action.kind === 'use') return USING[itemAt(action.id) ?? 'food'] ?? null;
  if (action.kind === 'deed:refit') return label === 'act.pourFuel' ? POUR : null;
  const known = WORKS[action.kind];
  if (known !== undefined) return known;
  return action.kind.startsWith('deed:') && action.total > 0.5 ? LEAVES : null;
}

/** Heart beats per minute from fear and wounds, 0 when it cannot be heard. */
export function pulse(hp: number, most: number, afraid: boolean, dark: number): number {
  const weak = clamp((0.36 - hp / most) / 0.3, 0, 1);
  const fear = afraid ? clamp(0.35 + (dark - 20) / 40, 0.35, 0.8) : 0;
  const k = Math.max(weak, fear);
  return k <= 0 ? 0 : 70 + 50 * k;
}

/** Fear comes over one and lets go again, or a night in the dark would beat like a clock: 0..1 after `t` seconds. */
export function dread(t: number): number {
  const x = t % 21;
  return x < 9 ? Math.sin((Math.PI * x) / 9) : 0;
}

export class Self {
  private weapon: WeaponId | null = null;
  private total = 0;
  private step = 0;
  private action: Action | null = null;
  private at = 0;
  private k = 0;
  private beat = 0;
  private fear = 0;
  private breath = 0;
  private tired = false;
  private readonly cue: Cue = {};

  /** Kind of the work in the last frame. Its last event comes when the hands are already free again. */
  get doing(): string {
    return this.action?.kind ?? '';
  }

  reset(): void {
    this.weapon = null;
    this.action = null;
    this.tired = false;
    this.fear = 0;
  }

  reload(weapon: WeaponId | null, seconds: number): void {
    this.weapon = weapon;
    this.total = seconds;
    this.step = 0;
  }

  /** The gun is ready: whatever click is missing comes now. */
  reloaded(st: Stage): void {
    this.clicks(st, 1);
    this.weapon = null;
  }

  private clicks(st: Stage, share: number): void {
    const list = this.weapon ? RELOAD[this.weapon] : undefined;
    const { x, y } = st.sim.s.player;
    while (list && this.step < list.length && share >= list[this.step][0])
      st.voices.play(list[this.step++][1], x, y);
  }

  frame(st: Stage): void {
    const { player: p } = st.sim.s;
    if (this.weapon) {
      // Rolling away or changing the weapon breaks it off, and then the rest is not heard.
      if (p.reload > 0) this.clicks(st, 1 - p.reload / this.total);
      else this.weapon = null;
    }
    if (p.mode === 'dead') return;
    this.work(st);
    this.body(st);
  }

  private work(st: Stage): void {
    const { player: p } = st.sim.s;
    const { action } = p;
    if (!action) {
      this.action = null;
      return;
    }
    if (action !== this.action) {
      this.action = action;
      this.at = st.clock;
      this.k = 0;
    }
    if (st.clock < this.at) return;
    const beats = workOf(action, p.focus?.label ?? '');
    if (!beats) return;
    const repeat = action.kind === 'use';
    const i = this.k < beats.length ? this.k : repeat ? beats.length - 1 : this.k % beats.length;
    const [id, wait, level] = beats[i];
    this.k++;
    // Nothing starts that the end of the work would cut in half.
    if (this.k > 1 && action.total - action.t < wait * 0.55) return;
    this.at = st.clock + wait * st.rng.range(0.92, 1.12);
    this.cue.db = level;
    st.voices.play(id, p.x, p.y, this.cue);
  }

  private body(st: Stage): void {
    const { s } = st.sim;
    const { player: p } = s;
    const most = maxHealth(s);
    const afraid = isAfraid(s);
    this.fear = afraid ? this.fear + st.dt : 0;
    const force = pulse(p.hp, most, false, 0) > 0 ? 1 : dread(this.fear);
    const bpm = pulse(p.hp, most, afraid, p.dark);
    if (bpm > 0 && force > 0.1 && st.clock >= this.beat) {
      this.beat = st.clock + 60 / bpm;
      this.cue.db = -9 + (9 * (bpm - 70)) / 50 - 8 * (1 - force);
      st.voices.play('heart', p.x, p.y, this.cue);
    }
    const left = p.stamina / maxStamina(s);
    this.tired = this.tired ? left < 0.42 : left < 0.2;
    if (this.tired && st.clock >= this.breath && p.mode !== 'sleep') {
      this.breath = st.clock + 0.9 + left;
      this.cue.db = left < 0.2 ? 0 : -8 * (left - 0.2) * 4;
      st.voices.play('pant', p.x, p.y, this.cue);
    }
  }
}
