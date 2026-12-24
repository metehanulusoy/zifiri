/**
 * The mixing desk: buses, two echoes, a limiter, and a fixed set of strips that voices are plugged into.
 * Strips are made once and used again, so a battle only creates the players of its samples.
 */
import type { BusName } from './bank.ts';
import { db } from './dsp.ts';
import { Ducker, PARTS, PRESSES, type Part, type PressId } from './duck.ts';
import type { Room, Stereo } from './make-rooms.ts';

export interface Strip {
  tone: BiquadFilterNode;
  pan: StereoPannerNode;
  amp: GainNode;
  send: GainNode;
  bus: BusName | '';
}

/** The limiter: where it begins and how hard it holds. */
const LIMIT = { at: -4.5, ratio: 20 } as const;
/** By its rules the browser's compressor lifts everything by 0.6 of what it would take from full level. */
const LIMIT_FIX = db(0.6 * (LIMIT.at - LIMIT.at / LIMIT.ratio));
/** Same feeling of loudness per step of the slider. The mix is right where the sliders stand at first. */
const taper = (v: number, first = 1): number => (Math.min(1, Math.max(0, v)) / first) ** 2;
const FIRST = { music: 0.7, ui: 0.8 } as const;

export interface Volumes {
  master: number;
  effects: number;
  music: number;
  ui: number;
}

const EFFECTS = ['player', 'weapons', 'horde', 'alarm', 'world', 'air'] as const satisfies readonly BusName[];

export class Mixer {
  readonly ctx: BaseAudioContext;
  /** Music written for the mood of the moment goes in here; a pause darkens it. */
  readonly mood: GainNode;
  /** Stings and endings, never darkened. */
  readonly voice: GainNode;
  private readonly master: GainNode;
  private readonly effects: GainNode;
  private readonly music: GainNode;
  private readonly veil: BiquadFilterNode;
  private readonly buses: Record<BusName, GainNode>;
  private readonly echo: GainNode;
  private readonly wet: Partial<Record<Room, GainNode>> = {};
  private readonly ducker = new Ducker();
  private readonly sent = new Map<Part, number>();
  private volumes: Volumes = { master: 1, effects: 1, music: 1, ui: 1 };
  private inside = -1;
  private held = false;

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = LIMIT.at;
    limit.knee.value = 0;
    limit.ratio.value = LIMIT.ratio;
    limit.attack.value = 0.003;
    limit.release.value = 0.25;
    const out = this.gain(LIMIT_FIX);
    limit.connect(out).connect(ctx.destination);
    this.master = this.gain(1);
    this.master.connect(limit);
    this.effects = this.gain(1);
    this.effects.connect(this.master);
    this.music = this.gain(1);
    this.music.connect(this.master);
    this.veil = ctx.createBiquadFilter();
    this.veil.type = 'lowpass';
    this.veil.frequency.value = 16000;
    this.veil.Q.value = 0.5;
    this.mood = this.gain(1);
    this.mood.connect(this.veil).connect(this.music);
    this.voice = this.gain(1);
    this.voice.connect(this.music);
    const bus = (): GainNode => this.gain(1);
    this.buses = {
      player: bus(),
      weapons: bus(),
      horde: bus(),
      alarm: bus(),
      world: bus(),
      air: bus(),
      ui: bus(),
    };
    for (const name of EFFECTS) this.buses[name].connect(this.effects);
    this.buses.ui.connect(this.master);
    this.echo = this.gain(1);
  }

  gain(value: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = value;
    return g;
  }

  /** Hangs one of the echoes into the desk as soon as it has been made. */
  addRoom(room: Room, [left, right]: Stereo): void {
    const { ctx } = this;
    const buffer = ctx.createBuffer(2, left.length, ctx.sampleRate);
    buffer.copyToChannel(left, 0);
    buffer.copyToChannel(right, 1);
    const verb = ctx.createConvolver();
    verb.normalize = false;
    verb.buffer = buffer;
    const input = this.gain(room === 'house' ? 0 : 1);
    this.echo.connect(input).connect(verb).connect(this.effects);
    this.wet[room] = input;
    this.inside = -1;
  }

  strip(): Strip {
    const { ctx } = this;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.Q.value = 0.5;
    const pan = ctx.createStereoPanner();
    const amp = this.gain(0);
    const send = this.gain(0);
    tone.connect(pan).connect(amp);
    amp.connect(send).connect(this.echo);
    return { tone, pan, amp, send, bus: '' };
  }

  route(s: Strip, bus: BusName): void {
    if (s.bus === bus) return;
    if (s.bus !== '') s.amp.disconnect(this.buses[s.bus]);
    s.amp.connect(this.buses[bus]);
    s.bus = bus;
  }

  setVolumes(v: Volumes): void {
    this.volumes = { ...v };
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(taper(v.master), now, 0.02);
    this.effects.gain.setTargetAtTime(this.held ? 0 : taper(v.effects), now, 0.02);
    this.music.gain.setTargetAtTime(taper(v.music, FIRST.music), now, 0.02);
    this.buses.ui.gain.setTargetAtTime(taper(v.ui, FIRST.ui), now, 0.02);
  }

  /** Does the clock run? While a page renders into a file it always does. */
  get awake(): boolean {
    return this.ctx.state === 'running' || 'startRendering' in this.ctx;
  }

  duck(part: Part, level: number, now: number, attack: number, hold: number, release: number): void {
    this.ducker.press(part, level, now, attack, hold, release);
  }

  press(id: PressId, now: number): void {
    for (const [part, level, attack, hold, release] of PRESSES[id])
      this.ducker.press(part, level, now, attack, hold, release);
  }

  /** Once per frame: lets the pressed parts come back and turns from one echo to the other. */
  frame(now: number, indoors: boolean): void {
    for (const part of PARTS) {
      const level = this.ducker.level(part, now);
      if (Math.abs(level - (this.sent.get(part) ?? 0)) < 0.25 && !(level === 0 && this.sent.get(part))) continue;
      this.sent.set(part, level);
      const node = part === 'music' ? this.mood : this.buses[part];
      node.gain.setTargetAtTime(db(level), now, 0.012);
    }
    const inside = indoors ? 1 : 0;
    if (inside === this.inside) return;
    this.inside = inside;
    this.wet.house?.gain.setTargetAtTime(inside, now, 0.12);
    this.wet.valley?.gain.setTargetAtTime(1 - inside, now, 0.12);
  }

  /** The game stands still: the world falls silent and the music goes behind a curtain. */
  hold(on: boolean): void {
    if (on === this.held) return;
    this.held = on;
    const now = this.ctx.currentTime;
    this.effects.gain.setTargetAtTime(on ? 0 : taper(this.volumes.effects), now, on ? 0.05 : 0.08);
    this.veil.frequency.setTargetAtTime(on ? 700 : 16000, now, 0.12);
    this.ducker.clear();
    this.sent.set('music', on ? -6 : 0);
    this.mood.gain.setTargetAtTime(on ? 0.5 : 1, now, 0.12);
  }
}
