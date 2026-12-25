import type { ActionId } from '../app/settings.ts';
import type { Actions } from './actions.ts';
import type { ButtonId, Rect, TouchLayout } from './layout.ts';
import { newScene, type Mode, type Scene } from './scene.ts';
import { Touch, type TouchListener } from './touch.ts';
import { SETTLE_MS } from './tuning.ts';

export interface ThumbHost {
  readonly actions: Actions;
  now(): number;
  /** A short touch on the picture; true when there was something to tap. */
  tapped(x: number, y: number): boolean;
  rumble(strong: number, weak: number, ms: number): void;
}

/** A blow asked for by pointing at something, not by a stick that is held. */
export interface Strike {
  on: boolean;
  /** Direction of a flicked stick; otherwise a point on the page. */
  flick: boolean;
  /** Only look there, the hands are busy with something else. */
  only: boolean;
  /** Only if somebody stands right there. */
  sure: boolean;
  x: number;
  y: number;
}

/** Where a button can be seen. Nobody rolls behind the wheel, and a lamp has to be found first. */
const SHOWN: Partial<Record<ButtonId, readonly Mode[]>> = {
  roll: ['foot', 'drive', 'place'],
  weapon: ['foot', 'drive', 'place'],
  crouch: ['foot'],
  light: ['foot', 'drive', 'place'],
  context: ['foot', 'drive', 'place', 'sleep'],
};

/** What the sticks and buttons of a touch screen mean at the moment. */
export class Thumbs implements TouchListener {
  readonly touch: Touch;
  readonly scene: Scene = newScene();
  readonly strike: Strike = { on: false, flick: false, only: false, sure: false, x: 0, y: 0 };
  private readonly host: ThumbHost;
  /** What each button meant when it went down; it means the same when it comes up. */
  private readonly told = new Map<ButtonId, ActionId>();
  /** What the hands were for a moment ago, and since when they are for something else. */
  private before: Mode = 'foot';
  private since = -Infinity;
  /** Where the button with the words stood, and until when. */
  private readonly offer: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private offered = -Infinity;

  constructor(layout: TouchLayout, host: ThumbHost) {
    this.host = host;
    this.touch = new Touch(layout, this);
  }

  clear(): void {
    this.strike.on = false;
    this.touch.clear();
    this.told.clear();
  }

  /** Once per frame, after the scene has been read. */
  watch(): void {
    const now = this.host.now();
    if (this.scene.mode !== this.before) this.since = now;
    this.before = this.scene.mode;
    if (!this.isShown('context')) return;
    this.offered = now;
    Object.assign(this.offer, this.touch.layout.spots.context);
  }

  isShown(id: ButtonId): boolean {
    const { mode, offers, hasLamp } = this.scene;
    if (id === 'context' && !offers) return false;
    if (id === 'light' && !hasLamp) return false;
    return SHOWN[id]?.includes(mode) ?? true;
  }

  /** The action behind a button. */
  meaning(id: ButtonId): ActionId | null {
    const { mode, gun, push, uses } = this.scene;
    switch (id) {
      case 'camera':
        return null;
      case 'context':
        return mode === 'place' ? 'fire' : 'interact';
      case 'weapon':
        if (mode === 'drive') return 'horn';
        if (mode === 'place' || (gun && !push)) return 'reload';
        return uses && !push ? 'fire' : 'alt';
      case 'roll':
        return mode === 'place' ? 'pause' : 'roll';
      case 'switches':
        return 'master';
      default:
        return id;
    }
  }

  pressButton(id: ButtonId): void {
    const a = this.meaning(id);
    // The last plank is on the wall, and the thumb on its way to "no" would roll. For a moment nothing counts.
    if (!a || this.host.now() - this.since < SETTLE_MS) return;
    const { actions } = this.host;
    this.host.rumble(0, 0.25, 12);
    // There is no holding and aiming with the same thumb, so on glass sneaking is always switched.
    if (a === 'crouch') {
      actions.press(a, 'touch', this.host.now(), true);
      return;
    }
    this.told.set(id, a);
    actions.press(a, id, this.host.now());
  }

  releaseButton(id: ButtonId): void {
    const a = this.told.get(id);
    if (!a) return;
    this.told.delete(id);
    this.host.actions.let(a, id);
  }

  tapped(x: number, y: number): boolean {
    return this.host.tapped(x, y);
  }

  strikeAt(x: number, y: number, sure: boolean): void {
    const { mode } = this.scene;
    if (mode === 'sleep') this.poke('interact');
    else if (!this.wasOffered(x, y)) this.ask(false, x, y, sure);
  }

  /** Has the button with the words just gone from here? Then the tap was meant for it and is no blow. */
  private wasOffered(x: number, y: number): boolean {
    const { offer: r } = this;
    if (this.isShown('context') || this.host.now() - this.offered > SETTLE_MS) return false;
    return x > r.x - 8 && x < r.x + r.w + 8 && y > r.y - 8 && y < r.y + r.h + 8;
  }

  flick(x: number, y: number): void {
    this.ask(true, x, y, false);
  }

  private ask(flick: boolean, x: number, y: number, sure: boolean): void {
    const { mode } = this.scene;
    if (mode !== 'foot' && mode !== 'place') return;
    // With a structure in the hand a tap only shows where it goes. Building costs wood and wants a button.
    Object.assign(this.strike, { on: true, flick, only: mode === 'place', sure, x, y });
  }

  twist(by: 1 | -1): void {
    this.host.actions.forUi(by > 0 ? 'turnRight' : 'turnLeft');
  }

  /** The camera turns one way or the other; the fuse works all lamps at once or opens its box. */
  twoWay(id: ButtonId, held: boolean): void {
    if (id === 'camera') this.twist(held ? -1 : 1);
    else if (held) this.host.actions.forUi('switches');
    else {
      this.host.rumble(0, 0.25, 12);
      this.poke('master');
    }
  }

  felt(what: 'run' | 'fire' | 'turn'): void {
    const { actions } = this.host;
    if (what === 'fire') {
      if (this.scene.mode !== 'foot') return;
      // The end of it is told by the stick itself, see held().
      actions.press('fire', 'stick', this.host.now());
    }
    if (what === 'run' && actions.crouches) return;
    this.host.rumble(0, 0.4, 14);
  }

  /** Lets go of the trigger when the stick has come back inside its ring. Once per step. */
  settle(): void {
    if (!this.touch.aim.loud) this.host.actions.let('fire', 'stick');
  }

  /** Down and up again. */
  poke(a: ActionId): void {
    const { actions } = this.host;
    actions.press(a, 'poke', this.host.now());
    actions.let(a, 'poke');
  }
}
