/**
 * All sound of the game. It reads the world and never changes it. Without an audio device, before the
 * first click, or with everything turned down the game runs the same, and the captions still come.
 */
import { Rng } from '../core/rng.ts';
import type { Settings } from '../app/settings.ts';
import { isIndoors } from '../sim/light.ts';
import type { Sim } from '../sim/sim.ts';
import { Air } from './air.ts';
import { CaptionDesk, type Caption } from './captions.ts';
import { Conductor } from './conductor.ts';
import { react } from './events.ts';
import { Horde } from './horde.ts';
import { Machines } from './machines.ts';
import { hearMenus, UI, type UiSound } from './menus.ts';
import { Mixer } from './mixer.ts';
import { Scene } from './scene.ts';
import { Self } from './self.ts';
import { locate, type Ear } from './space.ts';
import { Memory, type Stage } from './stage.ts';
import { Store } from './store.ts';
import { Voices } from './voices.ts';

export type { Caption } from './captions.ts';
export type { UiSound } from './menus.ts';

/** What a machine can carry. A phone gets half the voices and fewer takes of each sound. */
const LARGE = { voices: 48, takes: 99, valley: true } as const;
const SMALL = { voices: 24, takes: 3, valley: false } as const;
export type Size = 'large' | 'small';

const guess = (): Size =>
  typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'small' : 'large';

/** Milliseconds between two looks at a game that stands still, and how many without a frame make a pause. */
const PULSE = 100;
const PAUSED = 3;
/** After so many the player has gone to make tea, and drums behind a menu are no company. */
const GONE = 250;
/** Browsers may refuse to start before a click; nobody should wait for them longer than this. */
const PATIENCE = 600;
const GESTURES = ['pointerup', 'touchend', 'keydown'] as const;

export class Sound {
  private readonly size: typeof LARGE | typeof SMALL;
  private readonly store = new Store();
  private readonly words = new CaptionDesk();
  private readonly voices: Voices;
  private readonly music: Conductor;
  private readonly stage: Omit<Stage, 'sim'> & { sim: Sim | null };
  private volume: Settings['volume'];
  private mixer: Mixer | null = null;
  private ctx: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Stops listening to the menus. */
  private deaf: (() => void) | null = null;
  private inGame = false;
  /** The page is hidden, or the owner asked for silence. */
  private away = false;
  /** Pulses since the last frame, and all of them. */
  private idle = 0;
  private pulses = 0;
  private seen = -1;

  constructor(settings: Settings, size: Size = guess()) {
    this.size = size === 'small' ? SMALL : LARGE;
    this.volume = settings.volume;
    this.voices = new Voices(this.store, this.words, this.size.voices);
    this.music = new Conductor(this.store);
    const ear: Ear = { x: 0, y: 0, angle: 0 };
    this.stage = {
      sim: null,
      ear,
      voices: this.voices,
      words: this.words,
      music: this.music,
      scene: new Scene(),
      horde: new Horde(),
      air: new Air(),
      machines: new Machines(),
      self: new Self(),
      memory: new Memory(),
      clock: 0,
      dt: 0,
      indoors: false,
      crowd: 0,
      alone: 0,
      rng: new Rng(3, 'sound'),
      look: (x, y) => locate(ear, x, y),
    };
    // The menu is open long enough to make everything beside it.
    this.store.open(this.size.takes);
  }

  /** Call it on the first click or key; more often does no harm. Never throws, never waits for long. */
  async unlock(): Promise<void> {
    if (typeof AudioContext === 'undefined') return;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        this.connect(this.ctx);
        for (const g of GESTURES) addEventListener(g, this.wakeUp, { passive: true });
        document.addEventListener('visibilitychange', this.look);
        this.timer = setInterval(() => this.pulse(), PULSE);
      }
      if (this.away || this.ctx.state === 'running') return;
      // A refusal is no broken sound card: the next touch asks again.
      const begun = this.ctx.resume().catch(() => undefined);
      await Promise.race([begun, new Promise(done => setTimeout(done, PATIENCE))]);
    } catch {
      // A machine without a working sound card plays the game in silence.
      this.voices.attach(null);
      this.music.detach();
      this.mixer = null;
    }
  }

  /** The browser holds the sound back: it wants a touch or a key first. */
  get locked(): boolean {
    return this.mixer !== null && !this.away && this.ctx?.state === 'suspended';
  }

  /** Builds the mixing desk in a context. `unlock` does it for the page, the measuring tool for a file. */
  connect(ctx: BaseAudioContext): void {
    const mixer = new Mixer(ctx);
    this.store.onRoom = (room, pair) => mixer.addRoom(room, pair);
    this.store.room('house', ctx.sampleRate);
    if (this.size.valley) this.store.room('valley', ctx.sampleRate);
    this.voices.attach(mixer);
    this.music.attach(mixer);
    mixer.setVolumes(this.volume);
    this.mixer = mixer;
  }

  /** Phones cut the sound off for a call; the next touch brings it back. */
  private readonly wakeUp = (): void => {
    if (this.ctx && !this.away && this.ctx.state !== 'running') void this.ctx.resume().catch(() => undefined);
  };

  private readonly look = (): void => {
    if (document.hidden) this.suspend();
    else this.resume();
  };

  /** Once per frame while the game runs. Reads the events on the bus, so call it before they are cleared. */
  update(sim: Sim, dt: number, listener: Ear): void {
    const st = this.stage as Stage;
    if (sim !== this.stage.sim) this.enter(sim);
    st.dt = Math.min(Math.max(dt, 0), 0.25);
    st.clock += st.dt;
    st.ear.x = listener.x;
    st.ear.y = listener.y;
    st.ear.angle = listener.angle;
    const { player: p, zombies: z } = sim.s;
    st.indoors = p.vehicle < 0 && isIndoors(sim, p.x, p.y);
    this.idle = 0;
    this.mixer?.hold(false);
    this.voices.begin(st.clock, st.ear, p.x, p.y, sim.world, z.x, z.y);
    react(st);
    st.horde.frame(st);
    st.alone = st.crowd > 0 ? 0 : st.alone + st.dt;
    st.self.frame(st);
    st.air.frame(st);
    st.machines.frame(st);
    st.memory.frame(st);
    st.scene.frame(st);
    this.voices.settle();
    if (this.mixer) this.mixer.frame(this.mixer.ctx.currentTime, st.indoors);
  }

  /** Another game than a moment ago: nothing of the old one may be heard. */
  private enter(sim: Sim): void {
    const st = this.stage;
    st.sim = sim;
    this.inGame = true;
    this.quiet();
    st.alone = 0;
    st.crowd = 0;
    // A saved game that is opened again on another day gets other phrases.
    this.music.begin(sim.s.seed + sim.s.day * 7919);
    this.music.set('calm');
    this.music.nights = sim.s.day - 1;
  }

  private quiet(): void {
    const st = this.stage;
    this.voices.silence();
    this.words.clear();
    for (const part of [st.scene, st.horde, st.air, st.machines, st.self, st.memory]) part.reset();
  }

  /** Back to the title screen: the world falls silent and the theme begins. */
  scene(name: 'menu' | 'game'): void {
    if (name === 'game' || !this.inGame) return;
    this.inGame = false;
    this.stage.sim = null;
    this.quiet();
    this.music.begin(1);
    this.music.set('menu');
  }

  /** Runs beside the frames and takes over when there are none: in menus, and while the game stands still. */
  private pulse(): void {
    const { mixer, ctx } = this;
    if (!mixer || !ctx || this.away) return;
    this.pulses++;
    if (this.pulses % 10 === 0) this.watch(ctx);
    if (++this.idle < PAUSED) return;
    mixer.hold(this.inGame);
    if (this.inGame && this.idle === GONE) this.music.set(null);
    this.voices.settle();
    mixer.frame(ctx.currentTime, this.stage.indoors);
    if (this.pulses % 3 === 0) this.music.tick();
  }

  /** After a call or a locked screen some phones say that they play while their clock stands still. */
  private watch(ctx: AudioContext): void {
    const now = ctx.currentTime;
    if (ctx.state === 'running' && now === this.seen)
      void ctx
        .suspend()
        .then(() => ctx.resume())
        .catch(() => undefined);
    this.seen = now;
  }

  setVolumes(settings: Settings): void {
    this.volume = settings.volume;
    this.mixer?.setVolumes(settings.volume);
  }

  ui(name: UiSound): void {
    this.voices.play(UI[name], 0, 0);
  }

  /** Listens at the root of the interface, so that no screen has to call `ui`. */
  menus(root: HTMLElement): void {
    this.deaf?.();
    this.deaf = hearMenus(root, name => this.ui(name));
  }

  suspend(): void {
    this.away = true;
    void this.ctx?.suspend().catch(() => undefined);
  }

  resume(): void {
    this.away = false;
    if (this.ctx?.state !== 'running') void this.ctx?.resume().catch(() => undefined);
  }

  /** The captions that stand now, from now on only the dangerous ones when not `all`. See captions.ts. */
  captions(all = true): readonly Caption[] {
    this.words.all = all;
    return this.words.standing;
  }

  dispose(): void {
    this.deaf?.();
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (this.ctx) {
      for (const g of GESTURES) removeEventListener(g, this.wakeUp);
      document.removeEventListener('visibilitychange', this.look);
      void this.ctx.close().catch(() => undefined);
    }
    this.store.close();
    this.music.detach();
    this.mixer = null;
    this.ctx = null;
  }

  /** Numbers for the lab page and the measuring tool. */
  stats(): Record<'takes' | 'made' | 'pending' | 'voices' | 'strips' | 'started', number> & { mood: string } {
    return {
      takes: this.store.count(),
      made: Math.round(this.store.took),
      pending: this.store.pending,
      voices: this.voices.count(),
      strips: this.voices.strips(),
      started: this.voices.started,
      mood: this.inGame ? this.stage.scene.mood : 'menu',
    };
  }
}
