import { afterAll, describe, expect, it } from 'vitest';
import { WHO } from '../../src/data/who.ts';
import { setLang, t } from '../../src/i18n/index.ts';
import { please } from '../../src/sim/people/hearts.ts';
import { wishLine } from '../../src/ui/pages/people.ts';
import { resident, start } from './people-kit.ts';

describe('a wish that came true', () => {
  afterAll(() => setLang('tr'));

  it('stands in the notebook with its day, for all people and in both languages', () => {
    WHO.forEach(({ wish }, who) => {
      const sim = start();
      const p = resident(sim, who);
      sim.s.day = 3;
      expect(wishLine(sim.s, p)).toBe('');
      please(sim, p, wish);
      sim.s.day = 5;
      for (const [lang, day] of [
        ['tr', '3. gün: '],
        ['en', 'Day 3: '],
      ] as const) {
        setLang(lang);
        const line = wishLine(sim.s, p);
        expect(line).toBe(day + t(`people.wish.${wish}`, { name: t(`who.${who}.name`) }));
        expect(line).not.toMatch(/[{}@]|people\./);
      }
    });
  });
});
