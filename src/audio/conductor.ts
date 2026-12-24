/**
 * Plays the music: asks for the next bars early, opens and closes the layers at a bar line, leaves long
 * silences, and answers at once when something decisive happens.
 */
import { Composer, type Layer } from './compose.ts';
import type { Mixer } from './mixer.ts';
import type { Section, Tool } from './score.ts';
import { ending, sting, type Sting } from './stings.ts';
import type { Held, Store } from './store.ts';
import { BAR } from './tunes.ts';

type Seat = Tool | 'drum';

/** Where the players sit. */
const SEATS: Record<Seat, number> = { fiddle: 0.16, reed: -0.12, lute: -0.3, drum: 0 };

/** A section whose parts are being rendered, or lie ready. */
interface Ready {
  section: Section;
  parts: { seat: Seat; held: Held }[];
  missing: number;
}

interface Line {
  layer: Layer | 'end';
  at: number;
  len: number;
  rest: number;
  srcs: { src: AudioBufferSourceNode; gain: GainNode }[];
}

/** Seconds a change may be scheduled ahead, and how long a layer takes to leave. */
const AHEAD = 0.12;
const LEAVE: Record<Layer | 'end', number> = { calm: 1.2, tense: 0.35, peak: 0.12, dawn: 1.5, menu: 1.2, end: 1.5 };
/** Seconds of silence before the first calm phrase, so that a place can be heard before it is sung about. */
const BREATH = 9;
/** Only these keep a strict bar; the others are left with a breath. */
const STRICT = new Set<Layer | 'end'>(['tense', 'peak']);

export class Conductor {
  private readonly store: Store;
  private composer = new Composer(1);
  private mixer: Mixer | null = null;
  private seats: Record<Seat, StereoPannerNode> | null = null;
  private voice: GainNode | null = null;
  private readonly drones: Partial<Record<'calm' | 'dark', { out: GainNode; now: number }>> = {};
  private readonly shelf = new Map<Layer, Ready>();
  private readonly answers = new Map<Sting, Ready>();
  private readonly rounds = new Map<Layer, number>();
  private line: Line | null = null;
  /** Stings and endings on their way, and the time before which nothing else begins. */
  private solos: Line[] = [];
  private quiet = 0;
  private closing: Ready | null = null;
  private want: Layer | null = 'menu';
  private heat = 0;
  private night = 0;
  private dark = false;
  private silent = false;
  private seed = 1;
  private made = 0;

  constructor(store: Store) {
    this.store = store;
  }

  attach(mixer: Mixer): void {
    this.mixer = mixer;
    const { ctx } = mixer;
    const seat = (k: Seat): StereoPannerNode => {
      const p = ctx.createStereoPanner();
      p.pan.value = SEATS[k];
      p.connect(mixer.mood);
      return p;
    };
    this.seats = { fiddle: seat('fiddle'), reed: seat('reed'), lute: seat('lute'), drum: seat('drum') };
    this.voice = mixer.gain(1);
    this.voice.connect(mixer.voice);
    for (const k of ['calm', 'dark'] as const) this.store.drone(k === 'dark', h => this.hum(k, h));
    for (const k of ['wave', 'red', 'won', 'death', 'level', 'quest', 'award'] as const)
      this.answers.set(k, this.make(sting(k)));
  }

  /** Two copies a hair apart make one wide bed of reeds. */
  private hum(kind: 'calm' | 'dark', h: Held): void {
    const mixer = this.mixer!;
    const { ctx } = mixer;
    const out = mixer.gain(0);
    out.connect(mixer.mood);
    [-0.6, 0.6].forEach((side, i) => {
      const src = ctx.createBufferSource();
      src.buffer = h.buffer;
      src.loop = true;
      src.playbackRate.value = i === 0 ? 1 : 1.0024;
      const pan = ctx.createStereoPanner();
      pan.pan.value = side;
      const g = mixer.gain(h.gain * 0.71);
      src.connect(g).connect(pan).connect(out);
      src.start(ctx.currentTime, i * 3.1);
    });
    this.drones[kind] = { out, now: 0 };
  }

  /** A new game gets its own music; the menu always begins with the theme. */
  begin(seed: number): void {
    this.composer = new Composer(seed);
    this.seed = seed;
    this.shelf.clear();
    this.rounds.clear();
    this.silent = false;
    this.closing = null;
    this.night = 0;
    const now = this.mixer?.ctx.currentTime ?? 0;
    for (const s of this.solos) if (now < s.at + s.len) this.stop(s, now, 1.2);
    this.solos = [];
  }

  /** The player lives after all. */
  wake(): void {
    this.silent = false;
  }

  get asleep(): boolean {
    return this.silent;
  }

  /** What fits now; null for nothing at all. */
  set(layer: Layer | null, heat = 0, dark = false): void {
    this.want = layer;
    this.heat = heat;
    this.dark = dark;
  }

  set nights(n: number) {
    if (n === this.night) return;
    this.night = n;
    this.shelf.delete('dawn');
  }

  /** Renders a section somewhere else; the parts arrive one after the other. */
  private make(section: Section): Ready {
    const ready: Ready = {
      section,
      parts: [],
      missing: section.phrases.length + (section.hits.length > 0 ? 1 : 0),
    };
    const take = (seat: Seat) => (held: Held) => {
      ready.parts.push({ seat, held });
      ready.missing--;
    };
    for (const p of section.phrases) this.store.phrase(p, this.seed * 1000 + this.made++, take(p.tool));
    if (section.hits.length > 0)
      this.store.hits(section.hits, section.len, this.seed * 1000 + this.made++, take('drum'));
    return ready;
  }

  private compose(layer: Layer): Section {
    const round = this.rounds.get(layer) ?? 0;
    this.rounds.set(layer, round + 1);
    const { composer } = this;
    switch (layer) {
      case 'calm': {
        const s = composer.calm(this.dark);
        // After three phrases even the reeds leave for a minute.
        return round % 3 === 2 ? { ...s, rest: s.rest + 38 } : s;
      }
      case 'tense': {
        const s = composer.tense(round);
        return round % 6 === 5 ? { ...s, rest: 8 * BAR } : s;
      }
      case 'peak':
        return composer.peak(round, this.heat);
      case 'dawn':
        return composer.dawn(this.night);
      case 'menu':
        return composer.menu(round);
    }
  }

  /** The next bars of a layer, rendered ahead of time. */
  private ready(layer: Layer): Ready | null {
    let r = this.shelf.get(layer);
    if (!r) this.shelf.set(layer, (r = this.make(this.compose(layer))));
    return r.missing === 0 ? r : null;
  }

  private play(r: Ready, layer: Layer | 'end', at: number, solo: boolean): Line {
    const mixer = this.mixer!;
    const line: Line = { layer, at, len: r.section.len, rest: r.section.rest, srcs: [] };
    for (const { seat, held } of r.parts) {
      const src = mixer.ctx.createBufferSource();
      src.buffer = held.buffer;
      const gain = mixer.gain(held.gain);
      src.connect(gain).connect(solo ? this.voice! : this.seats![seat]);
      src.onended = () => {
        gain.disconnect();
        if (!solo) this.store.reuse(held.buffer);
      };
      src.start(at);
      line.srcs.push({ src, gain });
    }
    return line;
  }

  private stop(line: Line, at: number, fade: number): void {
    for (const { src, gain } of line.srcs) {
      gain.gain.setTargetAtTime(0, at, fade / 4);
      src.stop(at + fade * 1.6);
    }
  }

  /** Four times a second. Everything is scheduled a little ahead, so it does not matter when exactly. */
  tick(): void {
    const { mixer } = this;
    if (!mixer || !mixer.awake) return;
    const now = mixer.ctx.currentTime;
    this.reeds(now);
    if (this.closing?.missing === 0) {
      this.solo(this.closing, now + 0.8);
      this.closing = null;
    }
    if (this.silent) return;
    const { want } = this;
    let { line } = this;
    if (line && now > line.at + line.len + line.rest) line = this.line = null;
    // Keep the bars for the worst case ready, whatever plays now.
    if (want !== 'menu') {
      this.ready('peak');
      this.ready('tense');
    }
    const next = want && this.ready(want);
    if (want && !next) return;
    let at = now + AHEAD;
    if (line && line.layer !== want) {
      if (STRICT.has(line.layer)) {
        const bars = Math.ceil((now + AHEAD - line.at) / BAR);
        at = Math.max(at, line.at + bars * BAR);
      }
      if (now < line.at + line.len) this.stop(line, at, LEAVE[line.layer]);
      line = this.line = null;
      if (want === 'calm') this.quiet = at + BREATH;
    }
    if (!want || !next || (want === 'calm' && now < this.quiet - 0.5)) return;
    if (line) {
      const end = line.at + line.len + line.rest;
      if (now < end - 0.5) return;
      at = Math.max(at, end);
    }
    this.shelf.delete(want);
    this.line = this.play(next, want, at, false);
    // The one after it can be written while this one plays.
    this.ready(want);
  }

  /** The reeds hold the ground under a phrase and leave when it has been silent for a while. */
  private reeds(now: number): void {
    const { line, silent } = this;
    const sounding = line !== null && now < line.at + line.len + (line.layer === 'calm' ? 9 : 2);
    const layer = silent || !sounding ? null : line.layer;
    this.pull('calm', layer === 'calm' && !this.dark ? 1 : 0, now, 1.6);
    this.pull(
      'dark',
      layer === 'tense' || (layer === 'calm' && this.dark) ? 1 : layer === 'peak' ? 1.25 : 0,
      now,
      0.9,
    );
  }

  private pull(kind: 'calm' | 'dark', level: number, now: number, time: number): void {
    const d = this.drones[kind];
    if (!d || d.now === level) return;
    d.now = level;
    d.out.gain.setTargetAtTime(level, now, time);
  }

  /** An answer at once, over whatever plays. */
  sting(kind: Sting): void {
    const { mixer } = this;
    const r = this.answers.get(kind);
    if (!mixer || !mixer.awake || !r || r.missing > 0) return;
    const now = mixer.ctx.currentTime;
    this.solo(r, now + 0.02);
    if (kind !== 'level' && kind !== 'quest' && kind !== 'award')
      mixer.duck('music', -12, now, 0.05, r.section.len * 0.7, 0.9);
    if (kind === 'death') this.quit(0.6);
  }

  private solo(r: Ready, at: number): void {
    const now = this.mixer!.ctx.currentTime;
    this.solos = this.solos.filter(s => now < s.at + s.len);
    this.solos.push(this.play(r, 'end', at, true));
  }

  /** One of the four endings, once through. It starts as soon as it is rendered. */
  finale(kind: number): void {
    this.quit(1.2);
    this.closing = this.make(ending(kind));
  }

  /** No more music until the next game. */
  private quit(fade: number): void {
    this.silent = true;
    if (this.line && this.mixer) this.stop(this.line, this.mixer.ctx.currentTime, fade);
    this.line = null;
  }

  detach(): void {
    this.mixer = null;
    this.line = null;
    this.shelf.clear();
    this.answers.clear();
  }
}
