import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GAME } from '../../src/data/game.ts';
import { setLang, t } from '../../src/i18n/index.ts';
import { textWidth, type Surface } from '../../src/render/font.ts';
import { GLYPHS } from '../../src/render/glyphs.ts';
import { createState } from '../../src/sim/create.ts';
import { CAUSE_NAMES } from '../../src/sim/quest/death.ts';
import type { GameState } from '../../src/sim/state.ts';
import { ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { addressOf, CARD, drawCard, factsOf, wrap, type Facts } from '../../src/ui/card.ts';

const OPAQUE = 0xff000000;
const shot = (w = 480, h = 270, c = 0xff336699): Surface => ({ w, h, px: new Uint32Array(w * h).fill(c) });

function lost(change?: (s: GameState) => void): GameState {
  const s = createState({ seed: 1234, mode: 'story', difficulty: 'normal' });
  s.over = 'dead';
  s.day = 8;
  Object.assign(s.player.stats, { kills: 214, built: 31, searched: 88 });
  change?.(s);
  return s;
}

describe('share card', () => {
  beforeAll(() => setLang('tr'));
  afterAll(() => setLang('tr'));

  it('tells the run in the language of the game', () => {
    const s = lost(x => (x.oneLife = true));
    expect(factsOf(s)).toMatchObject({
      won: false,
      day: 8,
      title: 'Buraya kadar',
      mode: 'Hikâye, Normal, Tek Can',
      line: t('death.zombie'),
      code: 'Kasaba kodu: YA',
    });
    expect(factsOf(s).rows).toEqual([
      ['Zombi', '214'],
      ['Yapı', '31'],
      ['Kişi', '0'],
      ['Arama', '88'],
    ]);
    setLang('en');
    expect(factsOf(s)).toMatchObject({ mode: 'Story, Normal, ' + t('ui.oneLife'), code: 'Town code: YA' });
    setLang('tr');
  });

  it('names the ending of a finished story', () => {
    const s = lost(x => {
      x.over = 'won';
      x.ending = 'cure';
      x.day = 11;
      x.report = Array.from({ length: 10 }, (_, i) => ({
        day: i + 1,
        kills: 0,
        damage: 0,
        built: 0,
        people: 0,
        searched: 0,
      }));
    });
    expect(factsOf(s)).toMatchObject({ won: true, day: 10, title: 'Panzehir', line: '10 gece dayandın.' });
  });

  it('breaks lines at spaces and never in a word', () => {
    expect(wrap('bir iki üç', 1000)).toEqual(['bir iki üç']);
    const text = 'Çığırtkan bütün sokağı başına topladı.';
    const lines = wrap(text, 90);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe(text);
    for (const l of lines) expect(textWidth(l)).toBeLessThanOrEqual(90);
    expect(wrap('sonsuzuzunlukta', 10)).toEqual(['sonsuzuzunlukta']);
    expect(wrap('Hikâye, Normal, Tek Can', 106, ', ')).toEqual(['Hikâye, Normal', 'Tek Can']);
  });

  it.each(['tr', 'en'] as const)('has room and letters for every text (%s)', lang => {
    setLang(lang);
    const lines = [...ZOMBIE_KINDS, ...CAUSE_NAMES].map(name => t('death.' + name));
    for (const l of lines) expect(wrap(l, 224).length, l).toBeLessThanOrEqual(2);
    const modes = (['story', 'endless', 'daily', 'custom'] as const).flatMap(mode =>
      (['easy', 'normal', 'hard', 'nightmare'] as const).map(
        difficulty => factsOf(lost(s => Object.assign(s, { mode, difficulty, oneLife: true }))).mode,
      ),
    );
    for (const m of modes) {
      const broken = wrap(m, 106, ', ');
      expect(broken.length, m).toBeLessThanOrEqual(2);
      for (const l of broken) expect(textWidth(l), l).toBeLessThanOrEqual(106);
    }
    const titles = [t('ui.result.lost'), ...['evacuation', 'cure', 'stay', 'lonely'].map(e => t('ending.' + e))];
    for (const x of titles) expect(textWidth(x), x).toBeLessThanOrEqual(106);
    const f = factsOf(
      lost(s => {
        s.seed = 0xffffffff;
        Object.assign(s.player.stats, { kills: 1234567, built: 98765, searched: 98765 });
      }),
    );
    for (const [label, value] of f.rows) expect(textWidth(label) + textWidth(value), label).toBeLessThan(98);
    for (const x of [f.code, addressOf(GAME.repo)]) expect(textWidth(x), x).toBeLessThanOrEqual(146);
    const used = new Set([...lines, ...modes, ...titles, f.code, ...f.rows.flat(), addressOf(GAME.repo)].join(''));
    expect([...used].filter(ch => !GLYPHS.has(ch))).toEqual([]);
    setLang('tr');
  });

  it('knows its own address', () => {
    expect(addressOf('https://github.com/somebody/zifiri')).toBe('somebody.github.io/zifiri');
  });

  it('fills the whole picture and shows the middle of the shot', () => {
    const f: Facts = factsOf(lost());
    const s = shot();
    s.px[135 * 480 + 240] = 0xff0000ff;
    const p = drawCard(f, s);
    expect([p.w, p.h]).toEqual([CARD.w, CARD.h]);
    expect([p.w * CARD.scale, p.h * CARD.scale]).toEqual([1200, 630]);
    expect(p.px.every(c => c >>> 24 === OPAQUE >>> 24)).toBe(true);
    const at = p.px.indexOf(0xff0000ff);
    expect([at % CARD.w, Math.floor(at / CARD.w)]).toEqual([15 + 4 + 116, 13 + 4 + 65]);
  });

  it('is content with a shot smaller than the photograph', () => {
    const p = drawCard(factsOf(lost()), shot(120, 80));
    expect(p.px.every(c => c >>> 24 === OPAQUE >>> 24)).toBe(true);
    expect(p.px.includes(0xff336699)).toBe(true);
  });
});
