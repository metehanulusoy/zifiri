import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../../src/app/settings.ts';
import { DAY } from '../../src/data/game.ts';
import { HAPPENINGS, TOWER } from '../../src/data/happenings.ts';
import { LESSON_IDS } from '../../src/data/lessons.ts';
import { ROLES } from '../../src/data/people.ts';
import { QUEST_IDS, QUESTS } from '../../src/data/quests.ts';
import { POPULATION } from '../../src/data/regions.ts';
import { STRUCTURES } from '../../src/data/structures.ts';
import { TRUCK } from '../../src/data/vehicles.ts';
import { WEATHERS } from '../../src/data/weather.ts';
import { ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { story as en } from '../../src/i18n/en/story.ts';
import { story as tr } from '../../src/i18n/tr/story.ts';
import { GLYPHS } from '../../src/render/glyphs.ts';
import { Cause, CAUSE_KIND } from '../../src/sim/bus.ts';
import { deathKeys } from '../../src/sim/quest/death.ts';
import { ENDING_IDS } from '../../src/sim/quest/endings.ts';

const LANGS: Record<string, Record<string, string>> = { tr, en };
const keys = Object.keys(tr);
const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;
const holes = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

/** Every text the simulation of this part names. `${}` stands for any ending. */
function used(): string[] {
  const files = ['happenings', 'quest'].flatMap(dir => [
    `src/sim/${dir}.ts`,
    ...readdirSync(`src/sim/${dir}/`).map(f => `src/sim/${dir}/${f}`),
  ]);
  files.push('src/sim/achievements.ts');
  const out = new Set<string>();
  for (const f of files)
    for (const m of readFileSync(f, 'utf8')
      .replace(/\$\{[^}]*\}/g, '${}')
      .matchAll(/['"`]@?((?:event|quest|tip|note|ending|death|ach)\.[^'"`<\s]*)['"`]/g))
      out.add(m[1]);
  return [...out];
}

describe('texts of the story', () => {
  it('exist for every key the simulation uses, in both languages', () => {
    expect(Object.keys(en).sort()).toEqual([...keys].sort());
    const list = used();
    expect(list.length).toBeGreaterThan(50);
    for (const key of list) {
      const parts = key.split('${}').map(q => q.replace(/\./g, '\\.'));
      // A string that ends with a dot is only the beginning of a key.
      const pattern = new RegExp(`^${parts.join('[\\w.]+')}${key.endsWith('.') ? '[\\w.]+' : ''}$`);
      expect(
        keys.some(k => pattern.test(k)),
        key,
      ).toBe(true);
    }
  });

  it('cover everything that is put together from parts', () => {
    const need = [
      ...HAPPENINGS.flatMap(k => [`event.${k}`, `event.${k}.d`]),
      ...['n', 'e', 's', 'w'].map(k => `event.way.${k}`),
      ...WEATHERS.map(k => `event.radio.sky.${k}`),
      ...Array.from({ length: DAY.storyDays }, (_, k) => `event.radio.day.${k + 1}`),
      ...Array.from({ length: 6 }, (_, k) => `event.radio.more.${k}`),
      ...['true', 'trap'].flatMap(k => [`event.call.${k}.0`, `event.call.${k}.1`]),
      ...Array.from({ length: 20 }, (_, k) => [`note.${k + 1}`, `note.${k + 1}.d`]).flat(),
      ...QUEST_IDS.flatMap(id => [`quest.${id}`, `tip.${id}`]),
      ...LESSON_IDS.map(id => `tip.${id}`),
      'quest.night.day',
      ...ENDING_IDS.flatMap(id =>
        ['', '.d', '.line', '.dead', '.dog', ...ROLES.map(r => '.' + r)].map(q => `ending.${id}${q}`),
      ),
      ...Object.values(Cause).flatMap(c => [deathKeys(c).text, deathKeys(c).tip]),
      ...ZOMBIE_KINDS.flatMap((_, k) => [
        deathKeys(CAUSE_KIND * (k + 1)).text,
        deathKeys(CAUSE_KIND * (k + 1)).tip,
      ]),
    ];
    for (const key of need)
      for (const [lang, text] of Object.entries(LANGS)) expect(text[key], `${lang} ${key}`).toBeTruthy();
    // Each cause and each kind has words of its own.
    const deaths = need.filter(k => k.startsWith('death.'));
    expect(new Set(deaths.map(k => tr[k as keyof typeof tr])).size).toBe(new Set(deaths).size);
  });

  it('have the same values to fill in and only signs the pixel font knows', () => {
    for (const k of keys) {
      expect(holes(LANGS.en[k]), k).toEqual(holes(LANGS.tr[k]));
      for (const text of Object.values(LANGS))
        for (const ch of text[k].replace(/\{\w+\}/g, ''))
          expect(ch === '\n' || GLYPHS.has(ch), `${k}: ${ch}`).toBe(true);
    }
  });

  it('stay within their length', () => {
    for (const [lang, text] of Object.entries(LANGS)) {
      for (let n = 1; n <= 20; n++) {
        expect(words(text[`note.${n}.d`]), `${lang} note ${n}`).toBeGreaterThanOrEqual(40);
        expect(words(text[`note.${n}.d`]), `${lang} note ${n}`).toBeLessThanOrEqual(70);
      }
      for (const id of ENDING_IDS) {
        expect(words(text[`ending.${id}.d`]), `${lang} ${id}`).toBeGreaterThanOrEqual(80);
        expect(words(text[`ending.${id}.d`]), `${lang} ${id}`).toBeLessThanOrEqual(120);
      }
      for (const id of QUEST_IDS) expect(words(text[`tip.${id}`]), `${lang} tip ${id}`).toBeLessThanOrEqual(8);
      // One sentence of advice, not two.
      for (const k of keys.filter(q => q.startsWith('death.tip.')))
        expect(text[k].match(/[.!?](\s|$)/g), `${lang} ${k}`).toHaveLength(1);
    }
  });

  it('name the numbers the rules use', () => {
    expect([TOWER.cost.metal, TOWER.cost.parts, TRUCK.needsFuel, POPULATION.labOpens]).toEqual([20, 8, 3, 8]);
    const { cost, bench } = STRUCTURES.radio;
    expect([cost.metal, cost.parts, bench]).toEqual([6, 6, 2]);
    for (const [lang, text] of Object.entries(LANGS)) {
      expect(text['event.do.towerNeed']).toMatch(/20.*8/);
      expect(text['note.17.d']).toMatch(/yirmi metal.*sekiz parça|twenty metal.*eight parts/);
      expect(text['tip.drive'], lang).toMatch(/üç|three/i);
      expect(text['tip.radio'], lang).toMatch(/6.*6.*2/);
      const news = keys.filter(k => /^(event|note)\./.test(k)).map(k => text[k]);
      expect(
        news.some(q => /sekiz|eight/i.test(q)),
        lang,
      ).toBe(true);
      for (const k of keys) expect(text[k], k).not.toMatch(/undefined|NaN|TODO/);
    }
  });

  it('use no dash for a pause in Turkish and stay away from what does not belong here', () => {
    // Beginnings of long words, and short ones only when they stand alone: "biraz" is not beer.
    const never =
      /(?<!\p{L})(jandarma|polis|police|asker|army|soldier|kızılay|red cross|afad|allah|tanrı|mosque|church|pray|whisk)|(?<!\p{L})(god|cami|dua|rakı|bira|beer|wine)(?!\p{L})/iu;
    for (const k of keys) {
      expect(LANGS.tr[k], k).not.toMatch(/[–—]|\s-\s/);
      for (const text of Object.values(LANGS)) expect(text[k], k).not.toMatch(never);
    }
  });

  it('hints name keys that exist', () => {
    for (const id of QUEST_IDS) {
      const { key } = QUESTS[id];
      if (key) expect(ACTIONS as readonly string[], id).toContain(key);
    }
  });
});
