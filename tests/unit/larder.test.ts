import { afterAll, describe, expect, it } from 'vitest';
import type { ItemId } from '../../src/data/items.ts';
import { LOOT } from '../../src/data/loot.ts';
import { hasText, setLang, t } from '../../src/i18n/index.ts';
import { foodName, LARDERS } from '../../src/sim/economy/larder.ts';
import { Btn } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { containerOf, loot } from '../../src/sim/loot.ts';
import { addProp } from '../../src/world/builder.ts';
import { TILE } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';
import { HOUSE, run, testSim, testWorld } from '../helpers.ts';

/** Searches one cupboard with a sure gift in it, in a building of this kind or out in the open. */
function search(kind: string, gift: ItemId): string[] {
  const w = testWorld();
  w.buildings[0].kind = kind;
  const x = kind ? (HOUSE.x + 2) * TILE : 90 * TILE;
  const y = kind ? (HOUSE.y + 2) * TILE : 90 * TILE;
  addProp(w, 'kitchenUnit', x, y);
  w.gifts.set(w.props.length - 1, [{ id: gift, n: 1 }]);
  const list = [interact, loot];
  const sim = testSim({}, list, w);
  // Nothing by chance: only the gift lies there.
  sim.debug.noLoot = true;
  Object.assign(sim.s.player, { x, y: y + 14 });
  run(sim, 6, {}, list);
  run(sim, Math.ceil(LOOT.cupboard.time * 60) + 2, { buttons: Btn.Interact }, list);
  expect(sim.s.player.box?.kind).toBe('prop');
  return sim.s.news.filter(n => n.key === 'say.food').map(n => String(n.args.what));
}

describe('food', () => {
  afterAll(() => setLang('tr'));

  it('has a name of its own where people kept some', () => {
    for (const kind of Object.keys(LARDERS)) {
      const [what, ...more] = search(kind, 'food');
      expect(what, kind).toMatch(new RegExp(`^@food\\.${kind}\\.\\d$`));
      expect(more).toEqual([]);
    }
    expect(search('house', 'water')).toEqual([]);
    expect(search('station', 'food')).toEqual([]);
    expect(search('', 'food')).toEqual([]);
  });

  it('is called something in both languages in every house of a town', () => {
    const w = generateTown(1234);
    const seen = new Set<string>();
    w.props.forEach((_, i) => {
      if (containerOf(w, i)) seen.add(foodName(w, i));
    });
    seen.delete('');
    const all = Object.entries(LARDERS).flatMap(([kind, n]) =>
      Array.from({ length: n! }, (_, k) => `food.${kind}.${k}`),
    );
    expect([...seen].sort()).toEqual(all.sort());
    for (const lang of ['tr', 'en'] as const) {
      setLang(lang);
      for (const key of all) expect(hasText(key), `${lang} ${key}`).toBe(true);
    }
    setLang('tr');
    expect(t('say.food', { what: '@food.bakery.0' })).toBe('Köy ekmeği buldun, yiyeceğe eklendi.');
    setLang('en');
    expect(t('say.food', { what: '@food.bakery.0' })).toBe('Found a village loaf, added to your food.');
  });
});
