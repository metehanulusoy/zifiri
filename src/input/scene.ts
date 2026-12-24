import { ITEMS, type ItemId } from '../data/items.ts';
import { getLang, hasText, t } from '../i18n/index.ts';
import { maxHealth } from '../sim/fitness.ts';
import type { Sim } from '../sim/sim.ts';
import type { Player } from '../sim/state.ts';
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
  /** Something that is thrown lies in the hand. */
  throws: boolean;
  hasLamp: boolean;
  lampOn: boolean;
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
    throws: false,
    hasLamp: true,
    lampOn: false,
  };
}

const NO_USE: ReadonlySet<string> = new Set(['act.locked', 'act.needBar', 'act.blocked']);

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
  out.throws = out.held !== null && ITEMS[out.held].group === 'thrown';
  // At the wheel of the truck the same button is for the headlights.
  const truck = car?.kind === 'truck';
  out.hasLamp = truck || p.light.owned;
  out.lampOn = truck ? car.lights : p.light.on;
  out.share = 0;
  out.can = true;
  out.offers = true;
  if (out.mode === 'place') out.words = t('hud.place');
  else if (out.mode === 'drive') out.words = wordOr('touch.leave');
  else if (out.mode === 'sleep') out.words = wordOr('touch.wake');
  else readFocus(p, out);
}

const wordOr = (key: string): string => (hasText(key) ? t(key) : '');

function readFocus(p: Player, out: Scene): void {
  const { focus: f, action: a } = p;
  const works = a !== null && a.kind.startsWith('deed:');
  if (works && a.total > 0) out.share = Math.min(1, a.t / a.total);
  out.offers = works || (f !== null && a === null);
  // While the hands are at work the words of what they do stay, even if the eyes wander.
  if (f) out.words = wordsOf(f.label, f.arg);
  else if (!works) out.words = '';
  out.can = f === null || !NO_USE.has(f.label);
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
