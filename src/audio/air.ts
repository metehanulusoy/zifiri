/** Weather and animals: the bed everything else lies on, and what falls silent when something is wrong. */
import { rainAmount, skyShare, snowAmount } from '../sim/sky.ts';
import { Part, partOf } from '../sim/time.ts';
import { Ground, MAP, TILE } from '../world/grid.ts';
import type { SoundId } from './bank.ts';
import { clamp } from './dsp.ts';
import type { Stage } from './stage.ts';
import type { Cue } from './voices.ts';

/** Share as decibels; a tenth is -20. */
const share = (k: number): number => 20 * Math.log10(Math.max(k, 1e-3));

interface Caller {
  id: SoundId;
  /** Seconds between two calls. */
  every: readonly [number, number];
  /** How far away they sit, in pixels. */
  from: readonly [number, number];
  /** Is it their time? 0 no, 1 yes, more for busier. */
  now: (part: number, wood: number) => number;
}

/** Autumn in the hills: tits by day, crows over the fields, an owl after dark, dogs down in the valley. */
const CALLERS: readonly Caller[] = [
  {
    id: 'songbird',
    every: [3.5, 11],
    from: [120, 340],
    now: (p, w) => (p === Part.Dawn ? 2 : p === Part.Day ? 0.6 + w : 0),
  },
  { id: 'crow', every: [24, 70], from: [220, 440], now: p => (p === Part.Day || p === Part.Dusk ? 1 : 0) },
  { id: 'owl', every: [22, 60], from: [260, 520], now: (p, w) => (p === Part.Night ? 0.5 + w : 0) },
  { id: 'dog', every: [50, 130], from: [620, 860], now: p => (p === Part.Night || p === Part.Dusk ? 1 : 0.35) },
  { id: 'jackals', every: [110, 260], from: [800, 1080], now: (p, w) => (p === Part.Night ? 0.6 + w * 0.6 : 0) },
  { id: 'rustle', every: [18, 50], from: [60, 170], now: (p, w) => w * (p === Part.Night ? 1 : 0.6) },
];

/** Crickets begin again when nobody has come near for so long, and stop at once. */
const TRUST = 10;

export class Air {
  /** Seconds left in which nothing calls, because a wave is about to break. */
  private hush = 0;
  private crickets = 0;
  private chirped = 0;
  private wind = 0.3;
  private wood = 0;
  private readonly water = { x: 0, y: 0, d: Infinity };
  private look = 0;
  private readonly due = CALLERS.map(() => 0);
  private cockcrow = Infinity;
  private started = false;
  private readonly cue: Cue = {};

  reset(): void {
    this.hush = 0;
    this.crickets = 0;
    this.chirped = 0;
    this.started = false;
    this.cockcrow = Infinity;
  }

  /** Four seconds before a wave the wood holds its breath. */
  silence(st: Stage, seconds: number): void {
    this.hush = Math.max(this.hush, seconds);
    if (this.chirped > 1.5) st.words.tell('hush', 85, 6, 0.4, st.clock);
    this.chirped = 0;
  }

  morning(st: Stage): void {
    this.cockcrow = st.clock + st.rng.range(4, 9);
  }

  frame(st: Stage): void {
    const { s } = st.sim;
    if (st.clock >= this.look) this.survey(st);
    this.hush = Math.max(0, this.hush - st.dt);
    const rain = rainAmount(s);
    this.weather(st, rain);
    this.insects(st, rain);
    this.animals(st, rain);
  }

  /** Twice a second: how much wood is around, and where the nearest water runs. */
  private survey(st: Stage): void {
    this.look = st.clock + 0.5;
    const { ground } = st.sim.world;
    const cx = Math.floor(st.ear.x / TILE);
    const cy = Math.floor(st.ear.y / TILE);
    let trees = 0;
    let seen = 0;
    this.water.d = Infinity;
    for (let y = -14; y <= 14; y += 2)
      for (let x = -14; x <= 14; x += 2) {
        const tx = cx + x;
        const ty = cy + y;
        if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP) continue;
        const g = ground[ty * MAP + tx];
        seen++;
        if (g === Ground.Forest) trees++;
        if (g !== Ground.Water) continue;
        const d = x * x + y * y;
        if (d >= this.water.d) continue;
        this.water.d = d;
        this.water.x = (tx + 0.5) * TILE;
        this.water.y = (ty + 0.5) * TILE;
      }
    this.wood = seen > 0 ? trees / seen : 0;
  }

  private weather(st: Stage, rain: number): void {
    const { s } = st.sim;
    const { voices, indoors, clock } = st;
    const storm = skyShare(s, 'storm');
    const goal = 0.22 + 0.24 * this.wood + 0.55 * storm + 0.2 * snowAmount(s) + 0.12 * rain;
    this.wind += (goal - this.wind) * Math.min(1, st.dt * 0.6);
    // Two slow waves that never meet twice in the same way make the gusts.
    const gust = 0.62 + 0.24 * Math.sin(clock * 0.31) + 0.14 * Math.sin(clock * 0.83 + 1.7);
    const wind = -8 + 9 * clamp(this.wind * gust * 1.3, 0, 1) - (indoors ? 13 : 0);
    voices.hold('wind', 0, 0, 0, wind, 1, -0.45);
    voices.hold('wind', 1, 0, 0, wind - 1.5, 0.93, 0.45);
    if (this.water.d < 196) voices.hold('stream', 0, this.water.x, this.water.y, 0);
    if (rain < 0.02) return;
    const roof = indoors ? share(rain) : -60;
    const open = share(rain) - (indoors ? 15 : 0);
    if (roof > -40) {
      voices.hold('rainRoof', 0, 0, 0, roof - 2, 1, -0.5);
      voices.hold('rainRoof', 1, 0, 0, roof - 2, 0.94, 0.5);
    }
    const heavy = clamp((rain - 0.35) / 0.5, 0, 1);
    voices.hold('rainLight', 0, 0, 0, open - 2, 1, -0.6);
    voices.hold('rainLight', 1, 0, 0, open - 2, 0.95, 0.6);
    if (heavy <= 0) return;
    voices.hold('rainHeavy', 0, 0, 0, open + share(heavy) - 2, 1, 0.6);
    voices.hold('rainHeavy', 1, 0, 0, open + share(heavy) - 2, 0.93, -0.6);
  }

  private insects(st: Stage, rain: number): void {
    const { s } = st.sim;
    const part = partOf(s.t);
    const dark = part === Part.Night || part === Part.Dusk;
    const cold = snowAmount(s) > 0.1;
    const calm = st.alone > TRUST && this.hush <= 0 && rain < 0.05 && dark && !cold;
    const goal = calm ? 0.65 + 0.35 * Math.min(1, this.wood * 2) : 0;
    const slow = goal > this.crickets ? 0.25 : 5;
    this.crickets += (goal - this.crickets) * Math.min(1, st.dt * slow);
    this.chirped = this.crickets > 0.2 ? this.chirped + st.dt : Math.max(0, this.chirped - st.dt);
    if (this.crickets > 0.02) st.voices.hold('crickets', 0, 0, 0, share(this.crickets) - (st.indoors ? 14 : 0));
  }

  private animals(st: Stage, rain: number): void {
    const { s } = st.sim;
    const { clock, rng } = st;
    if (clock >= this.cockcrow) {
      this.cockcrow = Infinity;
      this.call(st, 'rooster', 700, 1050);
    }
    const part = partOf(s.t);
    // On the morning of a red night not a single bird sings.
    const warned = Math.floor((s.story.flags.redSign ?? 0) / 10) === s.day;
    const wild = rain < 0.25 && this.hush <= 0;
    CALLERS.forEach((c, i) => {
      if (clock < this.due[i]) return;
      const busy = c.now(part, this.wood);
      const wait = rng.range(c.every[0], c.every[1]) / Math.max(0.3, busy);
      this.due[i] = clock + (this.started ? wait : wait * rng.float());
      if (!this.started || busy <= 0 || !wild) return;
      const near = c.id === 'songbird' || c.id === 'rustle' || c.id === 'owl';
      if (near && (st.alone < 5 || (warned && c.id === 'songbird'))) return;
      this.call(st, c.id, c.from[0], c.from[1]);
    });
    this.started = true;
  }

  private call(st: Stage, id: SoundId, near: number, far: number): void {
    const { rng, ear } = st;
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(near, far);
    this.cue.db = st.indoors ? -7 : 0;
    st.voices.play(id, ear.x + Math.cos(a) * d, ear.y + Math.sin(a) * d, this.cue);
  }
}
