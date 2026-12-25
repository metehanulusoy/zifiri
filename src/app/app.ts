import { Loop } from '../core/loop.ts';
import { GAME } from '../data/game.ts';
import type { StructureKind } from '../data/structures.ts';
import { WEAPONS } from '../data/weapons.ts';
import { getLang, setLang } from '../i18n/index.ts';
import { createInput, onAway, onMenu, onTap, slotOrders, thumbRoom, watchGame } from '../input/index.ts';
import { Screen } from '../render/screen.ts';
import { Stock, type StageView } from '../render/stage.ts';
import { Ev } from '../sim/bus.ts';
import { isSteady } from '../sim/combat.ts';
import type { NewGame } from '../sim/create.ts';
import { fireGlow } from '../sim/happenings/show.ts';
import { obey, step, SYSTEMS } from '../sim/index.ts';
import { quantise, type Command, type InputFrame } from '../sim/input.ts';
import type { Sim } from '../sim/sim.ts';
import { isFinal, nightLength, Part } from '../sim/time.ts';
import { Sound } from '../audio/index.ts';
import { Interface } from '../ui/interface.ts';
import type { Address } from './address.ts';
import { ticksAt } from './address.ts';
import { Backdrop } from './backdrop.ts';
import type { AimContext, App, Input, SaveStore } from './contracts.ts';
import { DebugView } from './debug.ts';
import { AutoSwitch } from './autoswitch.ts';
import { BackButton, goBack, stepsBack } from './back.ts';
import { isHunted, lean, shakeHands } from './feel.ts';
import { Governor } from './governor.ts';
import { keepSettings, loadSettings } from './keep.ts';
import { Keeper } from './keeper.ts';
import { found, onward, reopen } from './open.ts';
import { pace } from './pace.ts';
import { fillScreen, stayAwake } from './phone.ts';
import { Placer } from './placer.ts';
import { SPARE } from './saves.ts';
import type { Settings } from './settings.ts';
import { clearSuspend } from './suspend.ts';
import { Wake } from './wake.ts';

/** Zombies awake at the same time. */
const CROWD = { large: 300, small: 120 } as const;
const PICTURE = { w: 192, h: 108 } as const;
/** Three, two, one: seconds until the game moves again when somebody is waiting on the other side of the pause. */
const BREATH = 1.8;

const pause = (): Promise<void> => new Promise(r => setTimeout(r, 0));

/** Holds everything together: the loop, the picture, the sound, the menus and the saves. */
export class Game implements App {
  readonly settings: Settings = loadSettings();
  readonly saves: SaveStore;
  readonly screen: Screen;
  readonly input: Input;
  readonly sound: Sound;
  readonly ui: Interface;
  private readonly wake: Wake;
  sim: Sim | null = null;
  paused = false;
  private readonly loop: Loop;
  private readonly small = matchMedia('(pointer: coarse)').matches;
  private readonly governor = new Governor(this.small);
  private readonly stock = new Stock();
  private readonly placer = new Placer();
  private readonly keeper: Keeper;
  private readonly auto = new AutoSwitch();
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly back = new BackButton(() => goBack(this.ui, this.isOver));
  private readonly queue: Command[] = [];
  private readonly aim: AimContext = { angle: 0, px: 0, py: 0, scale: 1, inVehicle: false };
  private readonly view: StageView;
  private backdrop: Backdrop | null = null;
  private debug: DebugView | null = null;
  private time = 0;
  /** Seconds for which the picture stands still after a pause in the middle of a fight. */
  private breath = 0;
  private busy = false;
  /** What the last ticks said, for the tests and the developer view. */
  readonly stats = { frames: 0, steps: 0, draw: 0, step: 0 };

  constructor(root: HTMLElement, saves: SaveStore) {
    this.saves = saves;
    this.keeper = new Keeper(saves);
    setLang(this.settings.lang);
    this.screen = new Screen(root);
    const pick = (id: string): HTMLElement => {
      const el = root.querySelector<HTMLElement>(`#${id}`) ?? document.createElement('div');
      el.id = id;
      if (!el.isConnected) root.append(el);
      return el;
    };
    this.input = createInput(this.screen.surface, pick('touch'), this.settings);
    this.sound = new Sound(this.settings);
    this.ui = new Interface(pick('ui'), this, this.input);
    this.sound.menus(pick('ui'));
    this.wake = new Wake(pick('ui'), this.sound);
    this.view = {
      settings: this.settings,
      calm: false,
      leadX: 0,
      leadY: 0,
      quality: 0,
      plan: null,
      key: '',
      text: 1,
      menu: null,
      aim: null,
      fire: 0,
    };
    onMenu((dx, dy, ok, back) => this.ui.padFocus(dx, dy, ok, back));
    onTap((x, y) => this.tapped(x, y));
    // A hidden page is handled below; this is for a lost window, a lost full screen or a pad without power.
    onAway(why => {
      if (why !== 'hidden') this.interrupt();
    });
    this.loop = new Loop({ step: () => this.step(), draw: (alpha, ms) => this.draw(alpha, ms) });
    this.listen();
    this.apply();
  }

  get slot(): number {
    return this.keeper.slot;
  }

  get placing(): { kind: StructureKind; rot: number } | null {
    return this.placer.kind ? { kind: this.placer.kind, rot: this.placer.rot } : null;
  }

  get calm(): boolean {
    return this.settings.reduceMotion || this.still.matches;
  }

  /** Draws all figures in small portions while the title page shows how far it is. */
  async boot(progress: (share: number) => void): Promise<void> {
    const { horde } = this.stock;
    for (;;) {
      const done = horde.warm(12);
      progress(horde.warmth);
      if (done) break;
      await pause();
    }
  }

  begin(address: Address): void {
    if (address.debug) {
      const debug = (this.debug = new DebugView());
      this.screen.over = stage => debug.arrows(stage);
      // For the tests that look inside, and for nobody else.
      Object.assign(window, { zifiri: this });
    }
    if (address.jump) void this.visit(address);
    else this.toMenu();
    if (!address.jump) this.ui.open('menu');
    this.loop.start();
  }

  /** The developer address: straight into a day, with what a player owns by then. */
  private async visit(a: Address): Promise<void> {
    const { equip } = await import('../sim/kit.ts');
    const seed = a.seed ?? 1234;
    const sim = found({ cap: this.cap, seed, mode: 'story', difficulty: 'normal', day: a.day });
    if (a.hour !== null) sim.s.t = ticksAt(a.hour, nightLength(sim.s));
    equip(sim, a.day);
    // Whoever lives here already is no news. Else the first picture decides whether it is heard of.
    sim.bus.clear();
    clearSuspend(SPARE);
    this.enter(sim, SPARE);
  }

  send(cmd: Command): void {
    // The rules change while the game stands still, and whoever saves or leaves in the same pause takes them along.
    if (cmd.type === 'ease' && this.sim) obey(this.sim, [cmd]);
    else this.queue.push(cmd);
  }

  async start(options: NewGame, slot: number): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    void fillScreen(this.settings.fullScreen);
    try {
      // One picture, so that "loading" is on the screen before the town is built.
      await pause();
      await pause();
      const sim = found({ cap: this.cap, ...options });
      clearSuspend(slot);
      this.enter(sim, slot);
      await this.autoSave();
    } finally {
      this.busy = false;
    }
  }

  async resume(slot: number): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    void fillScreen(this.settings.fullScreen);
    try {
      const kept = await this.saves.read(slot);
      if (!kept) return false;
      await pause();
      this.enter(reopen(kept.state, this.cap), slot);
      if (kept.repaired) this.ui.say('say.repaired');
      return true;
    } finally {
      this.busy = false;
    }
  }

  async goOn(): Promise<void> {
    const sim = onward(this.sim);
    if (!sim) return;
    this.enter(sim, this.slot);
    await this.autoSave();
  }

  private get cap(): number {
    return this.small ? CROWD.small : CROWD.large;
  }

  /** Puts a game on the screen. */
  private enter(sim: Sim, slot: number): void {
    this.sim = sim;
    this.auto.reset();
    this.keeper.open(sim, slot);
    this.backdrop = null;
    this.queue.length = 0;
    this.placer.start(null);
    this.stock.horde.forget();
    this.screen.attach(sim, this.stock);
    this.setPaused(false);
    this.sound.scene('game');
    this.arrange();
  }

  async saveNow(): Promise<boolean> {
    if (!this.sim) return false;
    return this.keeper.save(this.sim, () => this.snapshot(PICTURE.w, PICTURE.h).toDataURL('image/png'));
  }

  /** Nobody asked for this save, so nobody looks whether it worked: it has to speak up by itself. */
  private async autoSave(): Promise<void> {
    if (!(await this.saveNow()) && this.saves.available) this.ui.say('ui.pause.failed');
  }

  toMenu(): void {
    this.keeper.putAside(this.sim);
    this.sim = null;
    this.paused = false;
    void stayAwake(false);
    this.placer.start(null);
    this.backdrop = new Backdrop();
    this.stock.horde.forget();
    this.screen.attach(this.backdrop.sim, this.stock);
    this.sound.scene('menu');
    this.arrange();
  }

  setPaused(on: boolean): void {
    this.paused = on;
    void stayAwake(!on);
    if (on) this.keeper.putAside(this.sim);
    if (on || !this.sim) return;
    this.breath = isHunted(this.sim) ? BREATH : 0;
    void fillScreen(this.settings.fullScreen);
  }

  startPlacing(kind: StructureKind | null): void {
    this.placer.start(kind);
  }

  settingsChanged(): void {
    keepSettings(this.settings);
    this.apply();
  }

  private apply(): void {
    if (getLang() !== this.settings.lang) setLang(this.settings.lang);
    document.title = `${GAME.title}: ${GAME.subtitle[this.settings.lang]}`;
    this.input.settingsChanged(this.settings);
    this.sound.setVolumes(this.settings);
    this.ui.settingsChanged();
    this.arrange();
  }

  /** Tells the picture how much room the thumbs need. */
  private arrange(): void {
    const touch = this.input.device === 'touch' && this.sim !== null;
    const room = touch ? thumbRoom() : { band: 0, corner: { w: 0, h: 0 } };
    const { textSize, holdWork: holds } = this.settings;
    this.screen.arrange({ touch, holds, textSize, ...room });
  }

  snapshot(width: number, height: number): HTMLCanvasElement {
    return this.screen.snapshot(width, height);
  }

  private listen(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.away();
      else {
        this.sound.resume();
        this.loop.start();
        // Somebody may have played in another tab meanwhile.
        if (this.ui.current === 'menu') this.ui.redraw();
      }
    });
    addEventListener('pagehide', () => this.away());
    addEventListener('resize', () => this.arrange());
    // The thumbs lose their places when the phone is turned.
    matchMedia('(orientation: portrait)').addEventListener('change', () => {
      if (this.input.device === 'touch') this.interrupt();
    });
  }

  private get isOver(): boolean {
    return this.sim !== null && this.sim.s.over !== '';
  }

  private interrupt(): void {
    if (this.sim && !this.paused && !this.isOver) this.ui.open('pause');
  }

  /** Nobody is looking: stop, keep the game, be quiet. */
  private away(): void {
    this.interrupt();
    this.keeper.putAside(this.sim);
    this.sound.suspend();
    this.loop.stop();
  }

  /** True when the finger found a quick slot; otherwise it was a blow. */
  private tapped(x: number, y: number): boolean {
    const slot = this.screen.slotAt(x, y);
    if (slot < 0) return false;
    if (this.sim) for (const c of slotOrders(this.sim, slot)) this.send(c);
    return true;
  }

  private step(): void {
    const { sim, queue } = this;
    if (!sim || this.paused || this.breath > 0) return;
    const f: InputFrame = sim.input;
    f.cmds.length = 0;
    this.screen.aim(this.aim);
    this.input.sample(this.aim, f);
    this.placer.take(sim, f);
    for (const c of queue) f.cmds.push(c);
    queue.length = 0;
    const { autoSwitch } = this.settings;
    if (autoSwitch === 'on' || (autoSwitch === 'easy' && sim.s.difficulty === 'easy')) {
      const press = this.auto.work(sim);
      if (press) f.cmds.push(press);
    }
    quantise(f);
    const from = performance.now();
    step(sim, SYSTEMS);
    this.stats.step += (performance.now() - from - this.stats.step) * 0.05;
    this.stats.steps++;
  }

  private draw(alpha: number, ms: number): void {
    const dt = Math.min(0.1, ms / 1000);
    this.time += dt;
    this.stats.frames++;
    this.actions();
    const { sim, view, settings, screen } = this;
    view.calm = this.calm;
    view.text = screen.worldText;
    view.quality = settings.quality === 'auto' ? this.governor.level : QUALITY[settings.quality];
    const from = performance.now();
    if (!this.paused) this.breath = Math.max(0, this.breath - dt);
    const live = this.paused || this.breath > 0 ? 0 : dt;
    if (sim) this.frame(sim, alpha, live);
    else if (this.backdrop) {
      view.menu = this.backdrop.frame(dt, view.calm);
      view.plan = null;
      view.fire = 0;
      screen.draw(view, 1, dt);
      screen.blank();
      screen.pointer(null);
    }
    const used = performance.now() - from;
    this.stats.draw += (used - this.stats.draw) * 0.05;
    this.governor.frame(used, dt);
    this.ui.frame(dt);
    this.wake.frame(this.input.device === 'pad', settings.volume.master > 0, dt);
    this.back.hold(stepsBack(this.ui.pages, !sim ? 0 : this.placer.kind ? 2 : 1));
    if (sim) {
      this.watch(sim, dt);
      shakeHands(sim);
      sim.bus.clear();
    } else this.backdrop?.sim.bus.clear();
    const { current } = this.ui;
    this.loop.speed = sim && !this.paused ? pace(sim.s, settings.speed, current, this.placer.kind !== null) : 0;
  }

  private frame(sim: Sim, alpha: number, dt: number): void {
    const { view, screen, input, settings } = this;
    const { player: p } = sim.s;
    const f = sim.input;
    const touch = input.device === 'touch';
    const mouse = input.device === 'keyboard';
    // Under a pointer that rests, the ground rests as well as long as something is being put down there.
    if (this.ui.current === null && !(mouse && this.placer.kind)) lean(view, f, touch);
    view.menu = null;
    view.fire = fireGlow(sim.s);
    view.key = touch ? '' : input.labelOf('interact');
    view.covered = screen.covered = this.ui.current !== null;
    const gun = p.slots[p.hot];
    const armed = gun !== null && gun.id in WEAPONS && p.mode === 'free';
    const steady = isSteady(sim);
    view.aim = mouse || !armed ? null : { angle: p.angle, steady };
    view.plan = this.placer.look(sim, f.ax, f.ay, mouse ? this.aim.angle : null, dt);
    screen.draw(view, alpha, dt);
    this.arrange();
    const count = Math.ceil((this.breath / BREATH) * 3);
    // Everything that hops or blinks on the display goes by this clock.
    screen.display(sim, dt, view.calm ? 0 : this.time, view.plan !== null, count, a => input.labelOf(a));
    screen.words = this.ui.keepClear(screen.rooms);
    const { stage } = screen;
    if (stage) {
      // Standing still is something the sound notices by itself, when nobody calls.
      if (!this.paused)
        this.sound.update(sim, dt, { x: stage.cam.midX, y: stage.cam.midY, angle: stage.cam.angle });
      const words = this.sound.captions(settings.subtitles === 'all');
      this.ui.hear(settings.subtitles === 'off' ? [] : words);
      this.loop.hold(stage.fx.hold);
      this.debug?.draw(this, sim, stage, dt);
    }
    const points = mouse && this.ui.current === null && p.mode !== 'dead';
    const empty = p.reload > 0 || (gun?.mag !== undefined && gun.mag <= 0);
    screen.pointer(!points ? null : view.plan || empty ? 'empty' : steady ? 'steady' : 'aim');
  }

  /** Buttons that belong to the picture or to the menus. */
  private actions(): void {
    watchGame(this.sim, this.placer.kind !== null);
    for (const a of this.input.takeUiActions()) {
      const by = a === 'turnLeft' ? -1 : a === 'turnRight' ? 1 : 0;
      if (by !== 0 && this.ui.current === null) this.screen.stage?.turn(by);
      else this.ui.onAction(a);
    }
  }

  /** Saves at dawn and before the last night, and lets go of a game that goes on in another tab. */
  private watch(sim: Sim, dt: number): void {
    if (this.keeper.lost) {
      this.ui.toMenu();
      this.ui.say('say.elsewhere');
      return;
    }
    const { s, bus } = sim;
    for (let e = 0; e < bus.n; e++) {
      if (bus.type[e] !== Ev.Phase) continue;
      const part = bus.a(e);
      if (part === Part.Dawn || (part === Part.Night && isFinal(s))) void this.autoSave();
    }
    this.keeper.watch(sim, this.paused ? 0 : dt);
  }
}

const QUALITY = { high: 0, medium: 1, low: 2 } as const;
