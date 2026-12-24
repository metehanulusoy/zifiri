/** Renders the real sound engine into numbers, faster than time runs, and measures what comes out. */
import { defaultSettings } from '../src/app/settings.ts';
import { SOUND_IDS, SOUNDS, type SoundId } from '../src/audio/bank.ts';
import { bakeTake } from '../src/audio/bake.ts';
import type { Layer } from '../src/audio/compose.ts';
import { Conductor } from '../src/audio/conductor.ts';
import { Sound, type Size } from '../src/audio/index.ts';
import { kWeight } from '../src/audio/loud.ts';
import { Mixer } from '../src/audio/mixer.ts';
import { Store } from '../src/audio/store.ts';
import { ending, STINGS, type Sting } from '../src/audio/stings.ts';
import { SCENES, type SceneName } from './audio-scenes.ts';

const RATE = 48000;
const FRAME = 1 / 60;

export interface Report {
  name: string;
  seconds: number;
  /** Real milliseconds it took, and of these the engine's own per frame: average and worst. */
  took: number;
  cost: number;
  worst: number;
  /** Numbers that are none. */
  bad: number;
  /** dBFS, and the share of direct current. */
  peak: number;
  dc: number;
  /** LUFS over the whole length, and of the loudest 400 ms. */
  loud: number;
  most: number;
  /** What the limiter took away, dB: on average and at most. */
  pressed: number;
  limited: number;
  /** Nodes made while it ran, and those still alive after a cleaning of the memory. */
  made: number;
  alive: number;
  started: number;
  /** Most voices at once. */
  voices: number;
  /** Mono, 24 kHz, 16 bit, for the picture. */
  pcm: string;
}

const dB = (v: number): number => 20 * Math.log10(Math.max(v, 1e-6));
const pause = (): Promise<void> => new Promise(done => setTimeout(done, 0));

/** Watches every node that a context makes. */
class Census {
  private readonly refs: WeakRef<object>[] = [];

  constructor(ctx: BaseAudioContext) {
    const watched = ctx as unknown as Record<string, unknown>;
    for (const name of [
      'createGain',
      'createBiquadFilter',
      'createStereoPanner',
      'createBufferSource',
      'createConvolver',
      'createDynamicsCompressor',
    ]) {
      const make = (ctx as unknown as Record<string, () => object>)[name].bind(ctx);
      watched[name] = () => {
        const node = make();
        this.refs.push(new WeakRef(node));
        return node;
      };
    }
  }

  get made(): number {
    return this.refs.length;
  }

  async alive(): Promise<number> {
    const { gc } = globalThis as { gc?: () => void };
    if (!gc) return -1;
    for (let k = 0; k < 4; k++) {
      gc();
      await new Promise(done => setTimeout(done, 60));
    }
    return this.refs.filter(r => r.deref()).length;
  }
}

/** Loudness of the whole after BS.1770: silence and what lies 10 dB below the rest do not count. */
function whole(left: Float32Array, right: Float32Array): { loud: number; most: number } {
  const [l, r] = [kWeight(left, RATE), kWeight(right, RATE)];
  const win = Math.round(RATE * 0.4);
  const hop = Math.round(RATE * 0.1);
  const power: number[] = [];
  for (let at = 0; at + win <= l.length; at += hop) {
    let sum = 0;
    for (let i = at; i < at + win; i++) sum += l[i] * l[i] + r[i] * r[i];
    power.push(sum / win);
  }
  const lufs = (p: number): number => -0.691 + 10 * Math.log10(p + 1e-12);
  const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
  const loudEnough = power.filter(p => lufs(p) > -70);
  const gate = lufs(mean(loudEnough)) - 10;
  return { loud: lufs(mean(loudEnough.filter(p => lufs(p) > gate))), most: lufs(Math.max(...power, 0)) };
}

function pack(left: Float32Array, right: Float32Array): string {
  const n = left.length >> 1;
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const v = (left[2 * i] + left[2 * i + 1] + right[2 * i] + right[2 * i + 1]) / 4;
    out[i] = Math.max(-1, Math.min(1, v)) * 32767;
  }
  const bytes = new Uint8Array(out.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

interface Run {
  name: string;
  seconds: number;
  /** Builds everything in the context and returns what happens in every frame. */
  build(ctx: OfflineAudioContext): (k: number) => void;
  /** What moves the world before that. Its time is not the engine's. */
  move?(k: number): void;
  /** Waits until everything that was asked for has been made. */
  settled(): boolean;
  count(): { voices: number; started: number };
}

/** Music plays without any of the voices. */
const NOBODY = { voices: 0, started: 0 } as const;

async function settle(run: Run): Promise<void> {
  while (!run.settled()) await pause();
}

async function render(run: Run): Promise<Report> {
  const { name, seconds } = run;
  const ctx = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  const census = new Census(ctx);
  let limiter: DynamicsCompressorNode | null = null;
  const make = ctx.createDynamicsCompressor.bind(ctx);
  ctx.createDynamicsCompressor = () => (limiter = make());
  const frame = run.build(ctx);
  await settle(run);
  let cost = 0;
  let worst = 0;
  let voices = 0;
  let limited = 0;
  let pressed = 0;
  const tick = (k: number): Promise<void> => {
    run.move?.(k);
    const from = performance.now();
    frame(k);
    const spent = performance.now() - from;
    cost += spent;
    // The first frames build the desk; what counts is the game after that.
    if (k > 30) worst = Math.max(worst, spent);
    voices = Math.max(voices, run.count().voices);
    // Browsers let this needle fall from -14 when they start, whatever plays.
    if (k <= 180) return settle(run);
    const taken = limiter?.reduction ?? 0;
    limited = Math.min(limited, taken);
    pressed += taken;
    return settle(run);
  };
  const plan = (k: number): void => {
    if (k * FRAME >= seconds - FRAME) return;
    void ctx.suspend(k * FRAME).then(async () => {
      await tick(k);
      plan(k + 1);
      await ctx.resume();
    });
  };
  const began = performance.now();
  await tick(0);
  plan(1);
  const buffer = await ctx.startRendering();
  const took = performance.now() - began;
  const [l, r] = [buffer.getChannelData(0), buffer.getChannelData(1)];
  let bad = 0;
  let peak = 0;
  let sum = 0;
  for (const x of [l, r])
    for (const v of x) {
      if (!Number.isFinite(v)) bad++;
      else {
        peak = Math.max(peak, Math.abs(v));
        sum += v;
      }
    }
  return {
    name,
    seconds,
    took: Math.round(took),
    cost: cost / (seconds / FRAME),
    worst,
    bad,
    peak: dB(peak),
    dc: sum / l.length / 2,
    ...whole(l, r),
    pressed: pressed / Math.max(1, seconds / FRAME - 180),
    limited,
    made: census.made,
    alive: await census.alive(),
    started: run.count().started,
    voices,
    pcm: pack(l, r),
  };
}

/** One of the plays, through everything the game has. */
export async function renderScene(name: SceneName, seconds: number, size: Size = 'large'): Promise<Report> {
  const sound = new Sound(defaultSettings('tr'), size);
  while (sound.stats().made === 0) await pause();
  const play = SCENES[name]();
  const report = await render({
    name: size === 'small' ? `${name}, phone` : name,
    seconds,
    build(ctx) {
      sound.connect(ctx);
      return () => {
        const { player: p } = play.sim.s;
        sound.update(play.sim, FRAME, { x: p.x, y: p.y, angle: 0 });
        play.sim.bus.clear();
        sound.captions();
      };
    },
    move: k => play.step(k * FRAME, FRAME),
    settled: () => sound.stats().pending === 0,
    count: () => sound.stats(),
  });
  sound.dispose();
  return report;
}

/** One layer of the music as the conductor plays it. */
export async function renderLayer(layer: Layer, seconds: number, seed = 1): Promise<Report> {
  const store = new Store();
  store.open(0);
  const music = new Conductor(store);
  const report = await render({
    name: layer,
    seconds,
    build(ctx) {
      const mixer = new Mixer(ctx);
      mixer.setVolumes(defaultSettings().volume);
      music.attach(mixer);
      music.begin(seed);
      music.set(layer, layer === 'peak' ? 2 : 1);
      return k => {
        if (k % 15 === 0) music.tick();
      };
    },
    settled: () => store.pending === 0,
    count: () => NOBODY,
  });
  store.close();
  return report;
}

export async function renderSting(kind: Sting | number): Promise<Report> {
  const store = new Store();
  store.open(0);
  const music = new Conductor(store);
  const seconds = typeof kind === 'number' ? ending(kind).len + 3 : 8;
  const report = await render({
    name: typeof kind === 'number' ? `ending ${kind}` : kind,
    seconds,
    build(ctx) {
      const mixer = new Mixer(ctx);
      mixer.setVolumes(defaultSettings().volume);
      music.attach(mixer);
      music.begin(1);
      music.set(null);
      return k => {
        if (k === 3 && typeof kind === 'string') music.sting(kind);
        if (k === 3 && typeof kind === 'number') music.finale(kind);
        if (k % 15 === 0) music.tick();
      };
    },
    settled: () => store.pending === 0,
    count: () => NOBODY,
  });
  store.close();
  return report;
}

/** How loud a sound arrives at the end of the chain when it is played right next to the ear. */
export async function renderSound(id: SoundId): Promise<{ id: SoundId; loud: number; peak: number; bad: number }> {
  const t = bakeTake(id, 0);
  const seconds = Math.min(4, t.pcm.length / t.sr + 1.5);
  const ctx = new OfflineAudioContext(2, Math.round(seconds * RATE), RATE);
  const mixer = new Mixer(ctx);
  mixer.setVolumes({ master: 1, effects: 1, music: 0.7, ui: 0.8 });
  const strip = mixer.strip();
  mixer.route(strip, SOUNDS[id].bus);
  const src = ctx.createBufferSource();
  src.buffer = new AudioBuffer({ length: t.pcm.length, numberOfChannels: 1, sampleRate: t.sr });
  src.buffer.copyToChannel(t.pcm, 0);
  src.loop = SOUNDS[id].loop;
  src.connect(strip.tone);
  strip.tone.frequency.value = 14000;
  strip.amp.gain.value = t.gain;
  src.start(0.05);
  const out = await ctx.startRendering();
  const [l, r] = [out.getChannelData(0), out.getChannelData(1)];
  let peak = 0;
  let bad = 0;
  for (const x of [l, r])
    for (const v of x)
      if (Number.isFinite(v)) peak = Math.max(peak, Math.abs(v));
      else bad++;
  return { id, loud: whole(l, r).most, peak: dB(peak), bad };
}

export { SOUND_IDS, STINGS };
