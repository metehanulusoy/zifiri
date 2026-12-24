import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JOBS, ROLES } from '../../src/data/people.ts';
import { SKILL_IDS, SPARE_GIFTS } from '../../src/data/skills.ts';
import { LINES, TOPICS, WHO } from '../../src/data/who.ts';
import { people as en } from '../../src/i18n/en/people.ts';
import { people as tr } from '../../src/i18n/tr/people.ts';
import { GLYPHS } from '../../src/render/glyphs.ts';

const LANGS: Record<string, Record<string, string>> = { tr, en };
const keys = Object.keys(tr);
const holes = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

/** Everything in the people part that names a text. `${}` stands for any ending. */
function used(): string[] {
  const dir = 'src/sim/people/';
  const files = ['src/sim/people.ts', 'src/sim/skills.ts', ...readdirSync(dir).map(f => dir + f)];
  const out = new Set<string>();
  for (const f of files)
    // What stands inside the braces does not matter here, and may hold quotes of its own.
    for (const m of readFileSync(f, 'utf8')
      .replace(/\$\{[^}]*\}/g, '${}')
      .matchAll(/['"`]@?((?:people|who|role|skill)\.[^'"`<]*)['"`]/g))
      out.add(m[1]);
  return [...out];
}

describe('texts of the people part', () => {
  it('exist for every key the simulation uses', () => {
    const list = used();
    expect(list.length).toBeGreaterThan(50);
    for (const key of list) {
      const pattern = new RegExp(
        '^' +
          key
            .split('${}')
            .map(q => q.replace(/\./g, '\\.'))
            .join('[\\w.]+') +
          '$',
      );
      expect(
        keys.some(k => pattern.test(k)),
        key,
      ).toBe(true);
    }
  });

  it('come in the numbers the simulation counts on', () => {
    const count = (prefix: string): number => keys.filter(k => k.startsWith(prefix) && /\.\d+$/.test(k)).length;
    for (const role of ROLES) expect(count(`people.line.${role}.`), role).toBe(LINES.role);
    for (const what of ['sign', 'walk', 'call', 'bye', 'sent', 'thanks'] as const)
      expect(count(`people.${what}.`), what).toBe(LINES[what]);
    for (const [topic, n] of Object.entries(TOPICS)) expect(count(`people.say.${topic}.`), topic).toBe(n);
    // No line that nobody ever says.
    const spoken = keys.filter(k => k.startsWith('people.say.')).length;
    expect(spoken).toBe(Object.values(TOPICS).reduce<number>((a, b) => a + b, 0));
    expect(spoken).toBeGreaterThanOrEqual(10);
    expect(LINES.role).toBeGreaterThanOrEqual(6);
  });

  it('tell something about everybody, in two sentences', () => {
    expect(WHO.length).toBeGreaterThanOrEqual(6 + 12);
    for (const [lang, texts] of Object.entries(LANGS))
      WHO.forEach((w, i) => {
        for (const what of ['name', 'full', 'past', 'fear', 'wish', 'hi'])
          expect(texts[`who.${i}.${what}`], `${lang} who.${i}.${what}`).toBeTruthy();
        const sentences = texts[`who.${i}.past`].match(/[.!?](\s|$)/g) ?? [];
        expect(sentences.length, `${lang} who.${i}.past`).toBe(2);
        expect(texts[`who.${i}.full`].startsWith(texts[`who.${i}.name`]), `${lang} ${w.role}`).toBe(true);
      });
    const names = WHO.map((_, i) => LANGS.tr[`who.${i}.name`]);
    expect(new Set(names).size).toBe(names.length);
  });

  it('name every role, job and skill', () => {
    for (const texts of Object.values(LANGS)) {
      for (const r of ROLES) expect(texts[`role.${r}`] && texts[`role.${r}.d`]).toBeTruthy();
      for (const j of JOBS) expect(texts[`job.${j}`] && texts[`job.${j}.d`]).toBeTruthy();
      for (const k of [...SKILL_IDS, ...SPARE_GIFTS])
        expect(texts[`skill.${k}`] && texts[`skill.${k}.d`], k).toBeTruthy();
    }
  });

  it('have the same places to fill in both languages, and nothing glued to a name', () => {
    expect(Object.keys(en).sort()).toEqual([...keys].sort());
    for (const k of keys) {
      expect(holes(LANGS.en[k]), k).toEqual(holes(LANGS.tr[k]));
      // Turkish endings follow the sound of a name, so a name has to stand alone.
      expect(LANGS.tr[k], k).not.toMatch(/\{(name|region|item)\}['’]?[a-zçğıöşü]/);
      expect(LANGS.tr[k], k).not.toMatch(/ [-–—] /);
      for (const texts of Object.values(LANGS)) {
        expect(texts[k].trim(), k).toBe(texts[k]);
        expect(texts[k], k).not.toMatch(/ {2}|\.\.\./);
      }
    }
  });

  it('use only signs the game font has', () => {
    for (const texts of Object.values(LANGS))
      for (const k of keys)
        for (const ch of texts[k].replace(/\{\w+\}/g, '')) expect(GLYPHS.has(ch), `${k}: ${ch}`).toBe(true);
  });
});
