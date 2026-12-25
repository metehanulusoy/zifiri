/** Everything that sounds comes through here: how far away it is, who hears it, and which voice it gets. */
import { Rng } from '../core/rng.ts';
import { sees } from '../world/cast.ts';
import type { World } from '../world/grid.ts';
import { def, type SoundDef, type SoundId } from './bank.ts';
import type { CaptionDesk } from './captions.ts';
import { db } from './dsp.ts';
import type { PressId } from './duck.ts';
import type { Mixer, Strip } from './mixer.ts';
import { NONE, pick, type Playing } from './pool.ts';
import { at, cutoffAt, levelAt, locate, panOf, WALL, type Ear } from './space.ts';
import type { Held, Store } from './store.ts';

/** What may be different from the table for one playing. */
export interface Cue {
  /** Extra level. */
  db?: number;
  /** Speed, and with it the pitch. */
  rate?: number;
  /** Range in pixels. */
  far?: number;
  rank?: number;
  /** Seconds to wait. */
  late?: number;
  take?: number;
  /** Zombie it belongs to: the voice walks with it. */
  who?: number;
  /** No words on the screen for this one. */
  mute?: boolean;
}

interface Voice extends Playing {
  strip: Strip | null;
  src: AudioBufferSourceNode | null;
  /** Gain of the take with all extras, before distance. */
  base: number;
  x: number;
  y: number;
  range: number;
  alarm: boolean;
  wet: number;
  ends: number;
  who: number;
  wall: boolean;
  /** Next look at place and wall. */
  due: number;
  wallDue: number;
  /** Loops: their number, and the frame in which somebody last wanted them. */
  key: number;
  wanted: number;
  pan: number;
}

const PLAIN: Cue = {};
const FADE = 0.015;
/** A loop quieter than this has no words. */
const FAINT = 0.05;
const TAGS = 1024;

const empty = (): Voice => ({
  busy: false,
  id: 'uiMove',
  rank: 0,
  level: 0,
  born: 0,
  strip: null,
  src: null,
  base: 0,
  x: 0,
  y: 0,
  range: 0,
  alarm: false,
  wet: 0,
  ends: 0,
  who: -1,
  wall: false,
  due: 0,
  wallDue: 0,
  key: -1,
  wanted: 0,
  pan: 0,
});

export class Voices {
  /** Players of samples started since the beginning, for the measuring tool. */
  started = 0;
  private readonly all: Voice[];
  private readonly store: Store;
  private readonly words: CaptionDesk;
  private readonly rng = new Rng(7, 'voices');
  private readonly rack: { strip: Strip; at: number }[] = [];
  private readonly loops = new Map<number, Voice>();
  /** Loops that lost their voice wait a moment before they ask again. */
  private readonly benched = new Map<number, number>();
  private readonly numbers = new Map<SoundId, number>();
  private mixer: Mixer | null = null;
  private world: World | null = null;
  private zx: Float32Array | null = null;
  private zy: Float32Array | null = null;
  private readonly ear: Ear = { x: 0, y: 0, angle: 0 };
  private readonly body = { x: 0, y: 0 };
  private shut = false;
  private clock = 0;
  private frame = 0;

  constructor(store: Store, words: CaptionDesk, limit: number) {
    this.store = store;
    this.words = words;
    this.all = Array.from({ length: limit }, empty);
  }

  attach(mixer: Mixer | null): void {
    this.mixer = mixer;
  }

  /** Where the ear and the body are now. `clock` runs with the game's frames, also without any sound. */
  begin(clock: number, ear: Ear, bx: number, by: number, world: World, zx: Float32Array, zy: Float32Array): void {
    this.clock = clock;
    this.frame++;
    this.ear.x = ear.x;
    this.ear.y = ear.y;
    this.ear.angle = ear.angle;
    this.body.x = bx;
    this.body.y = by;
    this.world = world;
    this.zx = zx;
    this.zy = zy;
    this.words.begin(clock, ear.angle, bx, by, world, zx, zy);
  }

  /** Is a wall between the player and this point? The camera may look around corners, an ear may not. */
  private walled(x: number, y: number): boolean {
    return this.world !== null && !sees(this.world, this.body.x, this.body.y, x, y);
  }

  press(id: PressId): void {
    if (this.mixer) this.mixer.press(id, this.mixer.ctx.currentTime);
  }

  /** How much of a sound reaches the ear, 0 when it is out of range. Leaves its place in `at`, the wall in `shut`. */
  private reach(x: number, y: number, range: number, alarm: boolean): number {
    this.shut = false;
    if (range <= 0) {
      at.u = 0;
      at.v = 0;
      at.d = 0;
      return 1;
    }
    locate(this.ear, x, y);
    if (at.d >= range) return 0;
    this.shut = at.d > 14 && this.walled(x, y);
    return this.shut ? levelAt(at.d, range * WALL.range, alarm) * WALL.level : levelAt(at.d, range, alarm);
  }

  /** Plays a sound at a place on the map. Returns false when it is too far away to be heard. */
  play(id: SoundId, x: number, y: number, cue: Cue = PLAIN): boolean {
    const d = def(id);
    const range = cue.far ?? d.range;
    const level = this.reach(x, y, range, d.bus === 'alarm');
    if (level <= 0) return false;
    if (!cue.mute) this.words.hear(id, x, y, range, cue.who);
    const { mixer } = this;
    const held = mixer ? this.store.pick(id, cue.take) : null;
    if (!mixer || !held || !mixer.awake) return true;
    const rank = cue.rank ?? d.rank;
    const i = pick(this.all, id, rank, level, d.cap);
    if (i === NONE) return true;
    const v = this.all[i];
    if (v.busy) this.drop(v);
    const rate = (cue.rate ?? 1) * (1 + d.vary * (2 * this.rng.float() - 1));
    v.base = held.gain * db(cue.db ?? 0);
    v.x = x;
    v.y = y;
    v.range = range;
    v.wall = this.shut;
    v.who = cue.who ?? -1;
    v.key = -1;
    v.pan = 0;
    this.start(v, id, d, held, rank, level, rate, cue.late ?? 0);
    return true;
  }

  /**
   * Keeps a loop running for this frame. Call it every frame for as long as it should sound; it fades
   * out by itself when nobody asks for it any more. `tag` tells several of the same kind apart.
   */
  hold(id: SoundId, tag: number, x: number, y: number, extra = 0, rate = 1, pan = 0): void {
    const d = def(id);
    const key = tag * TAGS + this.number(id);
    let v = this.loops.get(key);
    if (v) {
      if (v.level * db(extra) > FAINT) this.words.hear(id, x, y, d.range);
      v.wanted = this.frame;
      v.x = x;
      v.y = y;
      v.pan = pan;
      const base = v.base;
      const next = (this.store.pick(id, tag)?.gain ?? 0) * db(extra);
      if (Math.abs(next - base) > base * 0.03) {
        v.base = next;
        v.due = 0;
      }
      if (v.src && Math.abs(v.src.playbackRate.value - rate) > 0.004)
        v.src.playbackRate.setTargetAtTime(rate, this.mixer!.ctx.currentTime, 0.06);
      return;
    }
    const level = this.reach(x, y, d.range, d.bus === 'alarm');
    if (level <= 0) return;
    if (level * db(extra) > FAINT) this.words.hear(id, x, y, d.range);
    const { mixer } = this;
    if (!mixer || !mixer.awake || extra < -50) return;
    if ((this.benched.get(key) ?? 0) > this.clock) return;
    const held = this.store.pick(id, tag);
    if (!held) return;
    const i = pick(this.all, id, d.rank, level, d.cap);
    if (i === NONE) return;
    v = this.all[i];
    if (v.busy) this.drop(v);
    v.base = held.gain * db(extra);
    v.x = x;
    v.y = y;
    v.range = d.range;
    v.wall = this.shut;
    v.who = -1;
    v.key = key;
    v.wanted = this.frame;
    v.pan = pan;
    this.loops.set(key, v);
    this.start(v, id, d, held, d.rank, level, rate, 0);
  }

  private number(id: SoundId): number {
    let n = this.numbers.get(id);
    if (n === undefined) this.numbers.set(id, (n = this.numbers.size));
    return n;
  }

  private start(
    v: Voice,
    id: SoundId,
    d: SoundDef,
    held: Held,
    rank: number,
    level: number,
    rate: number,
    late: number,
  ): void {
    const mixer = this.mixer!;
    const { ctx } = mixer;
    const now = ctx.currentTime;
    const when = now + late;
    let strip: Strip | null = null;
    for (let k = 0; k < this.rack.length; k++)
      if (this.rack[k].at <= now) {
        strip = this.rack[k].strip;
        this.rack[k] = this.rack[this.rack.length - 1];
        this.rack.pop();
        break;
      }
    strip ??= mixer.strip();
    mixer.route(strip, d.bus);
    const src = ctx.createBufferSource();
    src.buffer = held.buffer;
    src.playbackRate.value = rate;
    src.connect(strip.tone);
    v.busy = true;
    v.id = id;
    v.rank = rank;
    v.level = level;
    v.born = now;
    v.strip = strip;
    v.src = src;
    v.alarm = d.bus === 'alarm';
    v.wet = d.wet;
    v.wallDue = now + 0.25;
    v.due = now + 0.1;
    const { gain } = strip.amp;
    gain.cancelScheduledValues(0);
    strip.tone.frequency.cancelScheduledValues(0);
    strip.pan.pan.cancelScheduledValues(0);
    const loud = v.base * level;
    if (d.loop) {
      src.loop = true;
      gain.setValueAtTime(0, now);
      gain.setTargetAtTime(loud, now, 0.08);
      src.start(when, this.rng.float() * held.buffer.duration);
      v.ends = Infinity;
    } else {
      gain.setValueAtTime(loud, now);
      src.start(when);
      v.ends = when + held.buffer.duration / rate + 0.01;
    }
    strip.tone.frequency.setValueAtTime(v.wall ? WALL.cutoff : cutoffAt(at.d, v.range), now);
    strip.pan.pan.setValueAtTime(v.range > 0 ? panOf(at.u) : v.pan, now);
    // The echo does not fade with distance as fast as the sound itself does.
    strip.send.gain.setValueAtTime(d.wet * Math.min(3, level ** -0.35), now);
    this.started++;
  }

  /** Stops a voice without a click and hands its strip back. */
  private drop(v: Voice, fade = FADE): void {
    if (v.src && v.strip) {
      const now = this.mixer!.ctx.currentTime;
      const { gain } = v.strip.amp;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0, now, fade / 5);
      v.src.stop(now + fade * 1.4);
      this.rack.push({ strip: v.strip, at: now + fade * 1.5 });
    }
    this.free(v);
  }

  private free(v: Voice): void {
    if (v.key >= 0) {
      this.loops.delete(v.key);
      if (v.wanted === this.frame) this.benched.set(v.key, this.clock + 1);
    }
    v.busy = false;
    v.src = null;
    v.strip = null;
    v.key = -1;
  }

  /** End of a frame: loops nobody wants fade out, long voices follow their place, strips come back. */
  settle(): void {
    const { mixer } = this;
    if (!mixer) return;
    const now = mixer.ctx.currentTime;
    for (const v of this.all) {
      if (!v.busy) continue;
      if (v.ends <= now) {
        this.rack.push({ strip: v.strip!, at: now });
        this.free(v);
      } else if (v.key >= 0 && v.wanted !== this.frame) this.drop(v, 0.25);
      else if (now >= v.due) this.follow(v, now);
    }
  }

  private follow(v: Voice, now: number): void {
    v.due = now + 0.1;
    const strip = v.strip!;
    if (v.who >= 0 && this.zx && this.zy) {
      v.x = this.zx[v.who];
      v.y = this.zy[v.who];
    }
    let level = 1;
    if (v.range > 0) {
      if (now >= v.wallDue) {
        v.wallDue = now + 0.25;
        v.wall = this.walled(v.x, v.y);
      }
      locate(this.ear, v.x, v.y);
      const range = v.wall ? v.range * WALL.range : v.range;
      level = levelAt(at.d, range, v.alarm) * (v.wall ? WALL.level : 1);
      strip.tone.frequency.setTargetAtTime(v.wall ? WALL.cutoff : cutoffAt(at.d, v.range), now, 0.05);
      strip.pan.pan.setTargetAtTime(panOf(at.u), now, 0.04);
      strip.send.gain.setTargetAtTime(v.wet * Math.min(3, Math.max(level, 0.01) ** -0.35), now, 0.05);
    } else if (v.pan !== 0) strip.pan.pan.setTargetAtTime(v.pan, now, 0.1);
    v.level = level;
    strip.amp.gain.setTargetAtTime(v.base * level, now, 0.05);
  }

  /** Voices in use, for the measuring tool. */
  count(): number {
    let n = 0;
    for (const v of this.all) if (v.busy) n++;
    return n;
  }

  /** Strips that exist: in use, fading or waiting. */
  strips(): number {
    return this.count() + this.rack.length;
  }

  silence(): void {
    for (const v of this.all) if (v.busy) this.drop(v, 0.1);
    this.benched.clear();
  }
}
