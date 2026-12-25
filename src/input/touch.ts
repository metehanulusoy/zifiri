import { CORNER, FIGHT, FINGER, type ButtonId, type Rect, type TouchLayout } from './layout.ts';
import { angleBetween, clamp, length } from './math.ts';
import { Stick } from './stick.ts';
import { ABOVE, HOLD_MS, STICK, TAP, TWIST } from './tuning.ts';

export interface TouchListener {
  pressButton(id: ButtonId): void;
  releaseButton(id: ButtonId): void;
  /** Only buttons that are on the screen can be hit. */
  isShown(id: ButtonId): boolean;
  /** A short touch; true when the canvas had something there. */
  tapped(x: number, y: number): boolean;
  /** A short touch on the picture. When `sure`, it is worth a blow only if somebody stands right there. */
  strikeAt(x: number, y: number, sure: boolean): void;
  /** The right stick was flicked: one blow in the direction it still has. */
  flick(x: number, y: number): void;
  /** A button with two meanings has been tapped, or held. */
  twoWay(id: ButtonId, held: boolean): void;
  /** Two fingers have turned the picture by one step, 1 with the clock. */
  twist(by: 1 | -1): void;
  /** A stick has crossed its ring, or the picture has turned: worth a tiny shake. */
  felt(what: 'run' | 'fire' | 'turn'): void;
}

type Role = 'none' | 'move' | 'aim' | 'button' | 'idle' | 'twist' | 'spent';

interface Finger {
  id: number;
  role: Role;
  button: ButtonId | null;
  x0: number;
  y0: number;
  x: number;
  y: number;
  t0: number;
  /** Farthest way from where it landed. */
  slip: number;
}

const FINGERS = 5;
/** So far beyond its edge a large button still answers, CSS pixels. Farther out a thumb means something else. */
const RIM = 5;
const ALL: readonly ButtonId[] = [...FIGHT, ...CORNER];
/** A tap does one thing, holding does the other. */
const TWO_WAY: ReadonlySet<ButtonId> = new Set<ButtonId>(['camera', 'switches']);

/** Sorts the fingers into sticks, buttons, taps and turns. Knows nothing of the page, only of numbers. */
export class Touch {
  readonly move = new Stick(STICK.runAfter);
  readonly aim = new Stick(STICK.fireAfter);
  layout: TouchLayout;
  leftHanded = false;
  private readonly to: TouchListener;
  private readonly fingers: Finger[] = Array.from({ length: FINGERS }, () => ({
    id: -1,
    role: 'none',
    button: null,
    x0: 0,
    y0: 0,
    x: 0,
    y: 0,
    t0: 0,
    slip: 0,
  }));
  private a: Finger | null = null;
  private b: Finger | null = null;
  private angle = 0;
  private need = 0;
  /** The button with two meanings under a finger, and since when. */
  private two: ButtonId | null = null;
  private twoAt = 0;

  constructor(layout: TouchLayout, to: TouchListener) {
    this.layout = layout;
    this.to = to;
  }

  isPressed(id: ButtonId): boolean {
    for (let i = 0; i < FINGERS; i++) if (this.fingers[i].button === id) return true;
    return false;
  }

  private find(id: number): Finger | null {
    for (let i = 0; i < FINGERS; i++) if (this.fingers[i].id === id) return this.fingers[i];
    return null;
  }

  down(id: number, x: number, y: number, now: number): void {
    const f = this.find(id) ?? this.find(-1);
    if (!f) return;
    this.drop(f);
    Object.assign(f, { id, role: 'idle', button: null, x0: x, y0: y, x, y, t0: now, slip: 0 });
    const button = this.hit(x, y);
    if (button) {
      f.role = 'button';
      f.button = button;
      if (TWO_WAY.has(button)) {
        this.two = button;
        this.twoAt = now;
      } else this.to.pressButton(button);
      return;
    }
    if (inside(this.layout.slots, x, y)) {
      this.to.tapped(x, y);
      f.role = 'spent';
      return;
    }
    if (this.pair(f, now)) return;
    this.land(f);
  }

  /** The thumb takes the stick of its side, if the other hand has not got it. */
  private land(f: Finger): void {
    const { w, h, inset } = this.layout.shape;
    if (f.x < STICK.edge || f.x > w - STICK.edge) return;
    const share = f.x / w;
    if (share > 0.45 && share < 0.55) return;
    const aims = share > 0.5 !== this.leftHanded;
    const stick = aims ? this.aim : this.move;
    if (stick.finger >= 0) return;
    const { radius } = this.layout;
    const room = radius * STICK.quiet + 14;
    stick.land(
      f.id,
      f.x,
      f.y,
      clamp(f.x, inset.left + room, w - inset.right - room),
      clamp(f.y, inset.top + room, h - inset.bottom - room),
      radius,
    );
    f.role = aims ? 'aim' : 'move';
  }

  shift(id: number, x: number, y: number): void {
    const f = this.find(id);
    if (!f) return;
    f.x = x;
    f.y = y;
    f.slip = Math.max(f.slip, length(x - f.x0, y - f.y0));
    if (f.role === 'move') this.move.shift(x, y);
    else if (f.role === 'aim') this.aim.shift(x, y);
    else if (f.role === 'twist') this.turn();
  }

  up(id: number, now: number, lost = false): void {
    const f = this.find(id);
    if (!f) return;
    const { role, button, x, y } = f;
    const still = !lost && f.slip < TAP.slip;
    const short = still && now - f.t0 < TAP.ms;
    let rested = still && !short && now - f.t0 < TAP.rest;
    if (role === 'aim' && !short) {
      const { x: dx, y: dy } = this.aim;
      if (this.aim.lift() && !lost) {
        this.to.flick(dx, dy);
        rested = false;
      }
    }
    if (button && button === this.two && !lost) this.to.twoWay(button, false);
    this.drop(f);
    if (!(short || rested) || role === 'button' || role === 'spent' || role === 'twist') return;
    if (short && this.to.tapped(x, y)) return;
    // The thumb that walks comes down again and again. It strikes on the picture above its strip; lying
    // down it has to touch somebody, and near its resting place it never does.
    const { portrait, shape, band, move, radius } = this.layout;
    if (role !== 'move') this.to.strikeAt(x, y, rested);
    else if (portrait ? y < shape.h - band : length(x - move.x, y - move.y) > radius * 1.5)
      this.to.strikeAt(x, y, rested || !portrait);
  }

  /** Time passes for the rings and for the buttons with two meanings. */
  tick(now: number): void {
    if (this.move.tick(now)) this.to.felt('run');
    if (this.aim.tick(now)) this.to.felt('fire');
    if (this.two && now - this.twoAt >= HOLD_MS) {
      const id = this.two;
      this.two = null;
      this.to.twoWay(id, true);
      this.to.felt('turn');
    }
  }

  /** Every finger is forgotten; it has to come up and land again before it means anything. */
  clear(): void {
    for (let i = 0; i < FINGERS; i++) this.drop(this.fingers[i]);
  }

  private drop(f: Finger): void {
    if (f.id < 0) return;
    if (f.role === 'move') this.move.lift();
    else if (f.role === 'aim') this.aim.lift();
    if (f.button && f.button === this.two) this.two = null;
    else if (f.button) this.to.releaseButton(f.button);
    if (f === this.a || f === this.b) this.unpair(f);
    f.id = -1;
    f.role = 'none';
    f.button = null;
  }

  /** The button under a point. Every one feels a little larger than it looks, and a round one is round. */
  private hit(x: number, y: number): ButtonId | null {
    let best: ButtonId | null = null;
    let least = Infinity;
    for (let i = 0; i < ALL.length; i++) {
      const id = ALL[i];
      if (!this.to.isShown(id)) continue;
      const r = this.layout.spots[id];
      const large = r.w > FINGER + 4;
      const d =
        large && r.w === r.h
          ? Math.max(length(x - r.x - r.w / 2, y - r.y - r.h / 2) - r.w / 2, 0)
          : Math.max(r.x - x, x - r.x - r.w, r.y - y, y - r.y - r.h, 0);
      if (d > (large ? RIM : 2) || d >= least) continue;
      least = d;
      best = id;
    }
    return best;
  }

  /** Two fingers of one hand land close together at the same time: they want to turn the picture. */
  private pair(f: Finger, now: number): boolean {
    const { shape, portrait, band } = this.layout;
    const floor = shape.h - band;
    if (this.a || f.y > floor) return false;
    for (let i = 0; i < FINGERS; i++) {
      const g = this.fingers[i];
      if (g === f || (g.role !== 'idle' && g.role !== 'move' && g.role !== 'aim')) continue;
      if (now - g.t0 > TWIST.together || g.slip > TAP.slip || g.y > floor) continue;
      // Thumbs that take both sticks at once are farther apart than two fingers of one hand.
      const apart = length(f.x - g.x, f.y - g.y) / shape.w;
      const low = portrait && Math.min(f.y, g.y) > floor - ABOVE;
      if (apart > (low ? 0.5 : portrait ? 0.9 : 0.4)) continue;
      if (g.role === 'move') this.move.lift();
      else if (g.role === 'aim') this.aim.lift();
      f.role = g.role = 'twist';
      this.a = g;
      this.b = f;
      this.angle = Math.atan2(f.y - g.y, f.x - g.x);
      this.need = TWIST.first;
      return true;
    }
    return false;
  }

  private turn(): void {
    const { a, b } = this;
    if (!a || !b) return;
    const now = Math.atan2(b.y - a.y, b.x - a.x);
    const by = angleBetween(this.angle, now);
    if (Math.abs(by) < this.need) return;
    this.angle = now;
    this.need = TWIST.next;
    this.to.twist(by > 0 ? 1 : -1);
    this.to.felt('turn');
  }

  /** One finger of a pair has gone; the other one means nothing until it comes up. */
  private unpair(f: Finger): void {
    const other = f === this.a ? this.b : this.a;
    this.a = this.b = null;
    if (other) other.role = 'spent';
  }
}

function inside(r: Rect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
