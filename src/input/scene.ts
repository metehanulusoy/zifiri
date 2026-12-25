import { ITEMS, type ItemId } from '../data/items.ts';
import { SHOVE } from '../data/weapons.ts';
import { getLang, t } from '../i18n/index.ts';
import { countIn } from '../sim/bag.ts';
import { gunDef } from '../sim/economy/ids.ts';
import { useless } from '../sim/economy/using.ts';
import { maxHealth } from '../sim/fitness.ts';
import { magSize } from '../sim/guns.ts';
import type { Command } from '../sim/input.ts';
import { REASONS } from '../sim/interact.ts';
import type { Sim } from '../sim/sim.ts';
import type { GameState, Player } from '../sim/state.ts';
import { holdsGun } from './assist.ts';

/** What the hands are for at the moment; the same buttons mean different things. */
export type Mode = 'foot' | 'drive' | 'place' | 'sleep' | 'none';

export interface Scene {
  mode: Mode;
  /** Words of the context button. */
  words: string;
  /** Is there anything to do here? */
  offers: boolean;
  /** False when the words only say why it does not work. */
  can: boolean;
  /** Share of the work that is done, 0 while nothing is going on. */
  share: number;
  /** Thing in the hand, null for the bare hand. */
  held: ItemId | null;
  gun: boolean;
  /** The button for loading or using shoves instead: somebody is within reach, or there is nothing to load. */
  push: boolean;
  /** Something that is thrown lies in the hand. */
  throws: boolean;
  /** Something that is eaten, put on or lit: the button does it, there is no need to touch the picture. */
  uses: boolean;
  hasLamp: boolean;
  lampOn: boolean;
  /** On the first day the large buttons say what they are called. */
  first: boolean;
}

/** Without a word from the game every button is there and says nothing. */
export function newScene(): Scene {
  return {
    mode: 'foot',
    words: '',
    offers: true,
    can: true,
    share: 0,
    held: null,
    gun: true,
    push: false,
    throws: false,
    uses: false,
    hasLamp: true,
    lampOn: false,
    first: false,
  };
}

/** Groups of things that are used up or put on. */
const USED: ReadonlySet<string> = new Set(['medical', 'food', 'light', 'gear', 'mod']);

let label = '';
let arg = '';
let lang = '';
let words = '';

/** The words of the focus, looked up only when it changes. */
function wordsOf(l: string, a: string): string {
  if (l === label && a === arg && lang === getLang()) return words;
  label = l;
  arg = a;
  lang = getLang();
  words = t(l, { arg: a });
  return words;
}

/** So much farther than a shove reaches somebody counts as close: he comes nearer while the thumb is on its way. */
const COMING = { first: 18, then: 26 } as const;

/** Does somebody stand within reach of a shove? What has been seen that near counts until it is a step away again. */
function isClose(s: GameState, before: boolean): boolean {
  const { player: p, zombies: z } = s;
  const reach = SHOVE.reach + (before ? COMING.then : COMING.first);
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < reach * reach) return true;
  return false;
}

/** Is there room in the magazine, and something to put into it? */
function canLoad(p: Player): boolean {
  const gun = p.slots[p.hot];
  const def = gun ? gunDef(gun.id) : null;
  return !!gun && !!def && (gun.mag ?? 0) < magSize(gun) && countIn(p.slots, def.ammo) > 0;
}

/** Reads from the game what the touch controls show. */
export function readScene(sim: Sim, placing: boolean, out: Scene): void {
  const { s } = sim;
  const { player: p } = s;
  const car = p.vehicle >= 0 ? s.vehicles[p.vehicle] : undefined;
  out.mode =
    p.mode === 'dead' || s.over !== ''
      ? 'none'
      : p.mode === 'sleep'
        ? 'sleep'
        : placing
          ? 'place'
          : car
            ? 'drive'
            : 'foot';
  out.held = p.slots[p.hot]?.id ?? null;
  out.gun = holdsGun(sim);
  const group = out.held === null ? '' : ITEMS[out.held].group;
  out.throws = group === 'thrown';
  out.uses = USED.has(group);
  out.push = (out.gun || out.uses) && (isClose(s, out.push) || (out.gun && !canLoad(p)));
  // At the wheel of the truck the same button is for the headlights.
  const truck = car?.kind === 'truck';
  out.hasLamp = truck || p.light.owned;
  out.lampOn = truck ? car.lights : p.light.on;
  out.first = s.day === 1;
  out.share = 0;
  out.can = true;
  out.offers = true;
  if (out.mode === 'place') out.words = t('hud.place');
  else if (out.mode === 'drive') out.words = t('touch.leave');
  else if (out.mode === 'sleep') out.words = t('touch.wake');
  else readFocus(p, out);
}

function readFocus(p: Player, out: Scene): void {
  const { focus: f, action: a } = p;
  const works = a !== null && a.kind.startsWith('deed:');
  if (works && a.total > 0) out.share = Math.min(1, a.t / a.total);
  out.offers = works || (f !== null && a === null);
  // While the hands are at work the words of what they do stay, even if the eyes wander.
  if (f) out.words = wordsOf(f.label, f.arg);
  else if (!works) out.words = '';
  out.can = f === null || !REASONS.has(f.label);
}

/**
 * What a touch on a quick slot orders. What is eaten, drunk or put on a wound needs no aim: it is used at once, before
 * whatever the hands are doing, and the weapon stays in the hand. So does the torch, which burns in the other one.
 * What would be of no use now breaks nothing off, it only says why.
 */
export function slotOrders(sim: Sim, i: number): Command[] {
  const { slots, action } = sim.s.player;
  const id = slots[i]?.id;
  if (!id || (ITEMS[id].use === 0 && id !== 'torch')) return [{ type: 'slot', i }];
  if (action?.kind === 'use') return [];
  const first = action && id !== 'torch' && !useless(sim, id);
  return first ? [{ type: 'cancel' }, { type: 'use', i }] : [{ type: 'use', i }];
}

/**
 * Where something for the wounds lies in the bag, -1 for nowhere. The large box is for large wounds; a scratch
 * gets a bandage.
 */
export function healingSlot(sim: Sim | null): number {
  if (!sim) return -1;
  const { s } = sim;
  const { slots, hp } = s.player;
  const find = (id: ItemId): number => slots.findIndex(q => q?.id === id);
  const bandage = find('bandage');
  const box = find('medkit');
  if (bandage < 0 || box < 0) return Math.max(bandage, box);
  const missing = maxHealth(s) - hp;
  return missing > (ITEMS.bandage.heal ?? 0) * 2 ? box : bandage;
}
