import { ACTIONS, type ActionId, type Settings } from '../app/settings.ts';
import { Btn, type Command } from '../sim/input.ts';
import { Presses } from './presses.ts';

const BITS: Partial<Record<ActionId, number>> = {
  fire: Btn.Fire,
  alt: Btn.Alt,
  interact: Btn.Interact,
  roll: Btn.Roll,
  reload: Btn.Reload,
  light: Btn.Light,
};
/** These reach the simulation for one step only, however long the button is held. */
const ONCE = Btn.Reload;

const SLOTS: readonly Command[] = [0, 1, 2, 3, 4, 5].map(i => ({ type: 'slot', i }));
const ORDERS: Partial<Record<ActionId, Command>> = {
  slot1: SLOTS[0],
  slot2: SLOTS[1],
  slot3: SLOTS[2],
  slot4: SLOTS[3],
  slot5: SLOTS[4],
  slot6: SLOTS[5],
  next: { type: 'cycle', by: 1 },
  prev: { type: 'cycle', by: -1 },
  horn: { type: 'horn' },
  master: { type: 'master' },
};
const MOST_ORDERS = 6;
/** So long a switched-on hand waits for its work to begin, milliseconds. */
const LATCH_MS = 300;
/**
 * Only after so long a second press ends it: until then it is meant for work that has not been seen to begin.
 * In a row the next one begins by itself, and whoever presses for it as well does so at once.
 */
const SURE_MS = { first: 1500, next: 600 } as const;

const WALK: ReadonlySet<ActionId> = new Set<ActionId>(['up', 'down', 'left', 'right', 'run']);
/** Whoever does one of these has other plans than the work he is at. */
const BREAKS_OFF: ReadonlySet<ActionId> = new Set<ActionId>(
  ACTIONS.filter(a => /^(fire|alt|roll|reload|bandage|next|prev|slot\d)$/.test(a)),
);

/** Moving on is a wish that outlasts a menu, a blow is not. */
export const outlastsMenu = (a: ActionId): boolean => WALK.has(a);

/** What the hands are doing, whichever device they hold. */
export class Actions {
  /** Switched on by one press and off by the next. */
  running = false;
  crouching = false;
  /** One press holds the work of the hands until it is done. */
  latched = false;
  /** The work was broken off for something else, which has to wait until the hands are free: one step. */
  private freeing = false;
  /** The hands are at work, as far as anybody knows. */
  busy = true;
  driving = false;
  /** Quick slot or bag place of something for the wounds, -1 for none. */
  heal: () => number = () => -1;
  private settings: Settings;
  private readonly presses = new Presses();
  private readonly down = new Map<ActionId, Set<string>>(ACTIONS.map(a => [a, new Set<string>()]));
  private readonly orders: Command[] = [];
  private bits = 0;
  private latchedAt = 0;
  private begunAt = 0;
  private sure: number = SURE_MS.first;
  private worked = false;
  private pending: ActionId[] = [];
  private given: ActionId[] = [];

  constructor(settings: Settings) {
    this.settings = settings;
  }

  apply(settings: Settings): void {
    this.settings = settings;
    this.release();
    if (!settings.toggleRun) this.running = false;
    if (!settings.toggleCrouch) this.crouching = false;
  }

  isDown(a: ActionId): boolean {
    return this.down.get(a)!.size > 0;
  }

  /**
   * One press. `by` names the key or button, so that two of them may hold the same action. Some buttons
   * always switch, like the crouch button on a touch screen, whatever the settings say.
   */
  press(a: ActionId, by: string, now: number, switches = false): void {
    const { settings: st } = this;
    if (a === 'run') {
      this.crouching = false;
      if (st.toggleRun || switches) {
        this.running = !this.running;
        return;
      }
      this.running = false;
    }
    if (a === 'crouch') {
      if (st.toggleCrouch || switches) {
        this.crouching = !this.crouching;
        if (this.crouching) this.running = false;
        return;
      }
      this.crouching = false;
    }
    if (a === 'interact' && !st.holdWork && !this.driving) {
      if (this.latched && this.busy && now - this.begunAt < this.sure) return;
      // Doors open at once and leave nothing to hold, so there the next press is simply the next one.
      this.latched = !this.latched || !this.busy;
      if (!this.latched) return;
      this.latchedAt = this.begunAt = now;
      this.sure = SURE_MS.first;
      this.worked = false;
      this.presses.press(Btn.Interact, now);
      return;
    }
    if (this.latched && BREAKS_OFF.has(a)) {
      this.latched = false;
      this.freeing = this.worked;
    }
    const list = this.down.get(a)!;
    const first = list.size === 0;
    list.add(by);
    if (!first) return;
    const bit = BITS[a];
    if (bit !== undefined) {
      this.bits |= bit;
      this.presses.press(bit, now);
      return;
    }
    const order = ORDERS[a];
    if (order) this.order(order);
    else if (a === 'bandage') {
      const i = this.heal();
      if (i >= 0) this.order({ type: 'use', i });
      else this.pending.push(a);
    } else if (!WALK.has(a) && a !== 'crouch') this.pending.push(a);
  }

  /** The hands have begun with something, or with the next of a row. */
  begins(now: number): void {
    this.begunAt = now;
    this.sure = this.worked ? SURE_MS.next : SURE_MS.first;
  }

  /** A switched-on hand lets go when its work is done, when none has begun, or when the feet move on. */
  watch(setsOff: boolean, now: number): void {
    if (this.busy) this.worked = true;
    const done = !this.busy && (this.worked || now - this.latchedAt > LATCH_MS);
    if (done || setsOff) this.latched = false;
  }

  /** An action for the menus without a button that is held. */
  forUi(a: ActionId): void {
    this.pending.push(a);
  }

  order(cmd: Command): void {
    if (this.orders.length < MOST_ORDERS) this.orders.push(cmd);
  }

  let(a: ActionId, by: string): void {
    const list = this.down.get(a)!;
    if (!list.delete(by) || list.size > 0) return;
    const bit = BITS[a];
    if (bit !== undefined) this.bits &= ~bit;
  }

  /** Every hand off every button. What is switched on stays on. */
  release(): void {
    for (const list of this.down.values()) list.clear();
    this.bits = 0;
    this.latched = false;
    this.freeing = false;
    this.presses.clear();
    this.orders.length = 0;
  }

  /** A new game, a new life: nothing is switched on. */
  reset(): void {
    this.release();
    this.running = false;
    this.crouching = false;
  }

  /** Is the player running, apart from what the stick of a touch screen says? */
  get runs(): boolean {
    return this.running || this.isDown('run');
  }

  get crouches(): boolean {
    return this.crouching || this.isDown('crouch');
  }

  /** Buttons for one step. */
  buttons(now: number, run: boolean): number {
    let held = this.bits & ~ONCE;
    // On foot one roll per press. At the wheel the same button is the brake, and a brake is held.
    if (!this.driving) held &= ~Btn.Roll;
    if (this.latched) held |= Btn.Interact;
    let out = this.freeing ? this.presses.still(held) : this.presses.next(now, held);
    if (run || this.runs) out |= Btn.Run;
    if (this.crouches) out |= Btn.Crouch;
    return out;
  }

  /** Buttons for a step while a panel is open: the body stays as it is. */
  asleep(): number {
    this.presses.rest();
    return this.crouching ? Btn.Crouch : 0;
  }

  /** Hands the waiting orders over. */
  give(out: Command[]): void {
    if (this.freeing) {
      this.freeing = false;
      return;
    }
    for (let i = 0; i < this.orders.length; i++) out.push(this.orders[i]);
    this.orders.length = 0;
  }

  /** Actions for the interface since the last call. The list is reused by the call after the next. */
  takeUi(): ActionId[] {
    const list = this.pending;
    this.pending = this.given;
    this.pending.length = 0;
    this.given = list;
    return list;
  }
}
