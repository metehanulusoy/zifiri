import { ITEMS } from '../../data/items.ts';
import type { GameState, Stack } from '../../sim/state.ts';

/** What one does with each kind of thing, as a word; those without one cannot be used from the bag or the hand. */
export function verb(s: GameState, stack: Stack): string | null {
  const { id } = stack;
  const { group } = ITEMS[id];
  if (id === 'water' || id === 'tea') return 'ui.do.drink';
  if (id === 'flashcell') return 'ui.do.insert';
  if (id === 'clock') return 'ui.do.wind';
  if (id === 'torch') return s.player.torch > 0 ? 'ui.do.putOut' : 'ui.do.light';
  if (id === 'candle' || id === 'flare') return 'ui.do.light';
  if (id === 'book') return 'ui.do.read';
  if (id === 'bag28' || id === 'bag36') return 'ui.do.carryOn';
  if (group === 'food') return 'ui.do.eat';
  if (group === 'medical') return 'ui.do.use';
  if (group === 'weapon' || group === 'thrown') return 'ui.do.hold';
  if (group === 'gear') return 'ui.do.wear';
  return null;
}
