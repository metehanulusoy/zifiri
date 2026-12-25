import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../../src/app/settings.ts';
import { DIFFICULTY } from '../../src/data/game.ts';
import { RECIPES } from '../../src/data/recipes.ts';
import { SKILLS } from '../../src/data/skills.ts';
import { ui as en } from '../../src/i18n/en/ui.ts';
import { ui as tr } from '../../src/i18n/tr/ui.ts';
import { KEY_GROUPS } from '../../src/ui/pages/keys.ts';

const TR: Record<string, string> = tr;
const EN: Record<string, string> = en;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? sources(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
  );
}
/** The input layer names the keys of the keyboard with texts from here. */
const CODE = ['ui', 'input']
  .flatMap(dir => sources(join(import.meta.dirname, '../../src', dir)))
  .map(f => readFileSync(f, 'utf8'));

/** Keys that are put together while the game runs, by what stands in front. A list may name more than the code. */
const BUILT: Record<string, readonly (string | number)[]> = {
  'set.': [
    ...['plainFont', 'shake', 'flash', 'blood', 'reduceMotion', 'noiseRing'],
    ...['toggleRun', 'toggleCrouch', 'holdWork', 'leftHanded', 'vibration'],
  ],
  'set.act.': ACTIONS,
  'set.aim.': [0, 1, 2],
  'set.group.': KEY_GROUPS.map(g => g.id),
  'set.keys.refuse.': ['browser', 'unknown', 'last'],
  'set.lang.': ['tr', 'en'],
  'set.night.': [0, 1, 2, 3],
  'set.quality.': ['auto', 'high', 'medium', 'low'],
  'set.autoSwitch.': ['easy', 'on', 'off'],
  'set.subtitles.': ['off', 'danger', 'all'],
  'set.size.': [0, 1, 2],
  'set.tab.': ['look', 'sound', 'play', 'keys'],
  'set.volume.': ['master', 'effects', 'music', 'ui'],
  'ui.ach.': ['skill', 'curiosity'],
  'ui.book.': ['goal', 'notes', 'people', 'stats'],
  'ui.build.': ['only', 'never'],
  'ui.credits.': ['design', 'code', 'art', 'sound', 'font'],
  'ui.diff.': Object.keys(DIFFICULTY),
  'ui.group.': ['guard', 'light', 'home'],
  'ui.map.': ['truck', 'bike'],
  'ui.mode.': ['story', 'endless', 'daily', 'custom'],
  'ui.power.': ['up', 'down'],
  'ui.power.turn.': ['left', 'right'],
  'ui.result.': ['kills', 'damage', 'built', 'people', 'searched'],
  'ui.rule.': ['count', 'speed', 'loot', 'night'],
  'ui.slots.file.': ['ok', 'damaged', 'newer', 'full'],
  'ui.stat.': [
    'held',
    ...['kills', 'searched', 'built', 'crafted', 'joined', 'jobs', 'trades'],
    ...['chopped', 'fish', 'game', 'foraged', 'books', 'damage', 'deaths'],
  ],
  'ui.tree.': [...new Set(Object.values(SKILLS).map(k => k.tree))],
  'ui.truck.': ['bumper', 'spot', 'bed'],
  'ui.trunk.': ['truck', 'bike'],
  'touch.': ['interact', 'light', 'master'],
};
/** `ui.craft.at${place}`: by hand, at the fire, and so on. */
const PLACES = [...new Set(RECIPES.map(r => r.at))].map(p => 'ui.craft.at' + p);
const BUILT_KEYS = new Set([
  ...Object.entries(BUILT).flatMap(([head, list]) => list.flatMap(id => [head + id, `${head}${id}.d`])),
  ...PLACES,
]);

describe('texts of the interface', () => {
  it('has the same keys in both languages', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(tr).sort());
  });

  it('asks for the same values in both languages', () => {
    const holes = (s: string): string[] => [...new Set(s.match(/\{\w+\}/g))].sort();
    for (const k of Object.keys(TR)) expect(holes(EN[k]), k).toEqual(holes(TR[k]));
  });

  it('knows every key that the code names', () => {
    const missing = new Set<string>();
    for (const code of CODE)
      for (const [, key] of code.matchAll(/'((?:ui|menu|set|pad|touch)\.[A-Za-z0-9.]*[A-Za-z0-9])'/g))
        if (!(key in TR)) missing.add(key);
    expect([...missing]).toEqual([]);
  });

  it('knows every key that is put together at run time', () => {
    for (const code of CODE)
      for (const [, head] of code.matchAll(/'((?:ui|menu|set)\.[A-Za-z0-9.]*\.|set\.|ui\.|touch\.)'\s*\+/g))
        expect(Object.keys(BUILT), `add the list behind ${head}`).toContain(head);
    for (const [head, list] of Object.entries(BUILT))
      for (const id of list) expect(TR, head + id).toHaveProperty([head + id]);
  });

  it('keeps no text that nobody shows', () => {
    const all = CODE.join('\n');
    for (const k of PLACES) expect(TR, k).toHaveProperty([k]);
    const shown = (k: string): boolean => all.includes(`'${k}'`) || BUILT_KEYS.has(k);
    // A help text comes along with its title.
    expect(Object.keys(TR).filter(k => !shown(k) && !shown(k.replace(/\.d$/, '')))).toEqual([]);
  });

  it('is written without dashes for a pause and without empty lines', () => {
    for (const [k, v] of [...Object.entries(TR), ...Object.entries(EN)]) {
      expect(v.trim(), k).toBe(v);
      expect(v.length, k).toBeGreaterThan(0);
    }
    for (const [k, v] of Object.entries(TR)) expect(/[–—]| - /.test(v), `${k}: ${v}`).toBe(false);
  });
});
