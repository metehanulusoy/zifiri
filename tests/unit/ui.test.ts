import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { SaveInfo } from '../../src/app/contracts.ts';
import { ACTIONS, defaultSettings } from '../../src/app/settings.ts';
import { ITEMS } from '../../src/data/items.ts';
import { BASE, UI } from '../../src/data/palette.ts';
import { REGION_KEYS } from '../../src/data/regions.ts';
import { SKILLS } from '../../src/data/skills.ts';
import { STRUCTURES } from '../../src/data/structures.ts';
import { setLang } from '../../src/i18n/index.ts';
import { ui as tr } from '../../src/i18n/tr/ui.ts';
import { createState } from '../../src/sim/create.ts';
import { Calls, wanted } from '../../src/ui/auto.ts';
import { directionOf } from '../../src/ui/captions.ts';
import { pack, unpack } from '../../src/ui/explored.ts';
import { nextFocus, type Rect } from '../../src/ui/focus.ts';
import { num, parseSeed, percent, playTime, seedText } from '../../src/ui/format.ts';
import { iconBox, iconPixels, ICON_SIZE, type IconId } from '../../src/ui/icons/index.ts';
import { actionsOf, conflicts, keyName, refuseKey } from '../../src/ui/keys.ts';
import { Pad } from '../../src/ui/pad.ts';
import { KEY_GROUPS } from '../../src/ui/pages/keys.ts';
import { readRecords } from '../../src/ui/records.ts';
import { scaleFor } from '../../src/ui/scale.ts';
import { daysOf } from '../../src/ui/screens/result.ts';
import { chooseSlot, dailySeed } from '../../src/ui/screens/start.ts';
import { contrast, TEXT_PAIRS } from '../../src/ui/theme.ts';

const HOME = join(import.meta.dirname, '../../src/ui');
const FILES = readdirSync(HOME, { recursive: true, encoding: 'utf8' });
const read = (ending: string): string =>
  FILES.filter(f => f.endsWith(ending))
    .map(f => readFileSync(join(HOME, f), 'utf8'))
    .join('\n');

describe('keys', () => {
  it('refuses what belongs to the browser and says why', () => {
    expect(refuseKey({ code: 'F5' })).toBe('browser');
    expect(refuseKey({ code: 'MetaLeft' })).toBe('browser');
    expect(refuseKey({ code: 'KeyW', ctrlKey: true })).toBe('browser');
    expect(refuseKey({ code: '' })).toBe('unknown');
    expect(refuseKey({ code: 'KeyW' })).toBeNull();
    expect(refuseKey({ code: 'ControlLeft', ctrlKey: true })).toBeNull();
    expect(refuseKey({ code: 'ShiftLeft' })).toBeNull();
  });

  it('finds a key with two jobs, and nothing in the standard layout but the horn', () => {
    const { keys, pad } = defaultSettings();
    for (const [code, list] of conflicts(keys)) expect(list, code).toContain('horn');
    keys.light = [...keys.interact];
    const found = conflicts(keys).get(keys.interact[0]);
    expect(found).toContain('interact');
    expect(found).toContain('light');
    // The same key written down twice for one action is no conflict.
    expect(conflicts({ up: ['KeyW', 'KeyW'] }).size).toBe(0);
    expect(conflicts(pad as Record<string, number[]>)).toBeInstanceOf(Map);
  });

  it('shows every action exactly once in the settings', () => {
    const shown = KEY_GROUPS.flatMap(g => g.list);
    expect([...shown].sort()).toEqual([...ACTIONS].sort());
    expect(new Set(shown).size).toBe(ACTIONS.length);
  });

  it('names keys the way they are printed', () => {
    setLang('tr');
    expect(keyName('KeyE')).toBe('E');
    expect(keyName('Digit4')).toBe('4');
    expect(keyName('Space')).toBe(tr['ui.key.space']);
    expect(keyName('ControlLeft')).toBe('Sol Ctrl');
    const { keys } = defaultSettings();
    for (const a of ACTIONS) for (const k of keys[a]) expect(keyName(k).length, `${a} ${k}`).toBeGreaterThan(0);
    expect(actionsOf(keys, keys.bag[0])).toContain('bag');
  });
});

describe('moving the focus', () => {
  const at = (x: number, y: number, w = 20, h = 10): Rect => ({ x, y, w, h });
  /** Two rows of three, and a wide button below. */
  const page = [at(0, 0), at(30, 0), at(60, 0), at(0, 20), at(30, 20), at(60, 20), at(0, 40, 80)];

  it('goes to the neighbour in the direction of the push', () => {
    expect(nextFocus(page, 0, 1, 0)).toBe(1);
    expect(nextFocus(page, 1, 0, 1)).toBe(4);
    expect(nextFocus(page, 5, 0, 1)).toBe(6);
    expect(nextFocus(page, 6, 0, -1)).toBe(4);
    expect(nextFocus(page, 4, -1, 0)).toBe(3);
  });

  it('comes round at the edges and never gets lost', () => {
    expect(nextFocus(page, 2, 1, 0)).toBe(0);
    expect(nextFocus(page, 6, 0, 1)).toBeLessThan(3);
    expect(nextFocus([], 0, 1, 0)).toBe(-1);
    expect(nextFocus(page, -1, 0, 1)).toBe(0);
    expect(nextFocus([at(0, 0)], 0, 1, 0)).toBe(0);
  });

  it('reaches every button of a page with four directions', () => {
    const seen = new Set([0]);
    const open = [0];
    while (open.length > 0) {
      const i = open.pop()!;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n = nextFocus(page, i, dx, dy);
        if (!seen.has(n)) {
          seen.add(n);
          open.push(n);
        }
      }
    }
    expect(seen.size).toBe(page.length);
  });
});

describe('settings', () => {
  it('has a control for everything that can be set', () => {
    const page = ['screens/settings.ts', 'pages/keys.ts'].map(f => readFileSync(join(HOME, f), 'utf8')).join('\n');
    const shown = (id: string): boolean => page.includes(`flag('${id}')`) || new RegExp(`\\.${id}\\b`).test(page);
    expect(Object.keys(defaultSettings()).filter(id => !shown(id))).toEqual([]);
  });
});

describe('gamepad in the menus', () => {
  const nothing = { dx: 0, dy: 0, ok: false, back: false };

  it('counts a button once until it is let go', () => {
    const pad = new Pad();
    expect(pad.step(1, 0, 0, 0, true, false).ok).toBe(true);
    expect(pad.step(2, 16, 0, 0, true, false).ok).toBe(false);
    expect(pad.step(3, 32, 0, 0, false, true)).toEqual({ ...nothing, back: true });
    expect(pad.step(4, 48, 0, 0, true, true)).toEqual({ ...nothing, ok: true });
  });

  it('takes no notice of what was held before the screen opened', () => {
    const pad = new Pad();
    pad.fresh(10);
    expect(pad.step(11, 0, 1, 0, true, true)).toEqual(nothing);
    expect(pad.step(12, 500, 1, 0, true, true)).toEqual(nothing);
    expect(pad.step(13, 516, 0, 0, false, false)).toEqual(nothing);
    expect(pad.step(14, 532, 1, 0, true, false)).toEqual({ dx: 1, dy: 0, ok: true, back: false });
  });

  it('repeats a held direction, slowly at first', () => {
    const pad = new Pad();
    const moves: number[] = [];
    for (let f = 0; f < 60; f++) if (pad.step(f, f * 16, 0, 1, false, false).dy !== 0) moves.push(f * 16);
    expect(moves.slice(0, 3)).toEqual([0, 384, 496]);
    expect(moves.length).toBeGreaterThan(5);
  });

  it('understands an input layer that only reports presses', () => {
    const pad = new Pad();
    pad.fresh(1);
    expect(pad.step(40, 640, 0, 1, false, false).dy).toBe(1);
    expect(pad.step(80, 1280, 0, 1, false, false).dy).toBe(1);
    expect(pad.step(120, 1920, 0, 0, true, false).ok).toBe(true);
  });
});

describe('looks', () => {
  it('uses no colour, length or picture that nobody defines', () => {
    const css = read('.css');
    const code = read('.ts');
    const known = new Set([
      ...Object.keys(BASE),
      ...Object.keys(UI).map(k => 'ui-' + k),
      ...Object.keys(scaleFor(1920, 1080, 1, 0)),
      ...[...css.matchAll(/--([\w-]+):/g), ...code.matchAll(/'(?:--)?([\w-]+)'/g)].map(m => m[1]),
    ]);
    // The lengths --1 to --24 are made in a loop; one with a second choice may be missing.
    const used = [...css.matchAll(/var\(--([a-z][\w-]*)\)/g)].map(m => m[1]);
    expect(used.length).toBeGreaterThan(500);
    expect([...new Set(used)].filter(name => !known.has(name))).toEqual([]);
  });

  it('keeps text readable: 4.5 to 1 on every ground', () => {
    for (const [a, b] of TEXT_PAIRS) expect(contrast(BASE[a], BASE[b]), `${a} on ${b}`).toBeGreaterThanOrEqual(4.5);
  });

  it('has a picture of its own for every thing, structure, skill and part of the town', () => {
    const ids = [
      ...Object.keys(ITEMS),
      ...Object.keys(STRUCTURES),
      ...Object.keys(SKILLS),
      ...REGION_KEYS,
    ] as IconId[];
    const seen = new Map<string, string>();
    for (const id of ids) {
      const px = iconPixels(id);
      expect(px.length, id).toBe(ICON_SIZE * ICON_SIZE);
      const box = iconBox(id);
      expect(box.w * box.h, `${id} is empty`).toBeGreaterThan(20);
      const print = px.join();
      expect(seen.get(print), `${id} looks like another one`).toBeUndefined();
      seen.set(print, id);
    }
  });

  it('scales to whole pixels of the display, with three sizes that differ', () => {
    for (const [w, h, dpr] of [
      [360, 640, 3],
      [390, 844, 3],
      [412, 915, 2.625],
      [844, 390, 3],
      [768, 1024, 2],
      [1366, 768, 1],
      [1920, 1080, 1],
      [1440, 900, 2],
      [3840, 2160, 1],
    ]) {
      const s = ([0, 1, 2] as const).map(k => scaleFor(w, h, dpr, k));
      for (const v of s) {
        for (const d of [v.px, v.fp, v.tp]) expect(Math.abs(d * dpr - Math.round(d * dpr))).toBeLessThan(1e-6);
        // Ten dots to the em: the type itself is never smaller than 14 pixels.
        expect(v.fp * 10).toBeGreaterThanOrEqual(14);
      }
      expect(s[1].fp).toBeGreaterThan(s[0].fp);
      expect(s[2].fp).toBeGreaterThan(s[1].fp);
    }
  });

  it('points a caption to one of eight sides', () => {
    expect(directionOf(0)).toBe(0);
    expect(directionOf(Math.PI / 2)).toBe(2);
    expect(directionOf(-Math.PI / 2)).toBe(6);
    expect(directionOf(Math.PI)).toBe(4);
    expect(directionOf(-Math.PI)).toBe(4);
    expect(directionOf(-0.1)).toBe(0);
  });
});

describe('screens the game asks for', () => {
  const game = (): ReturnType<typeof createState> => createState({ seed: 7, mode: 'story', difficulty: 'normal' });

  it('puts the end before a question, a question before a card, a card before a chest', () => {
    const s = game();
    expect(wanted(s)).toBeNull();
    s.player.box = { kind: 'chest', id: 1 };
    expect(wanted(s)?.screen).toBe('bag');
    s.player.offer = ['quickHands'];
    expect(wanted(s)?.screen).toBe('skills');
    s.dialog = { kind: 'meet', id: 0, options: 2, data: {} };
    expect(wanted(s)?.screen).toBe('dialog');
    s.dialog.kind = 'radio';
    expect(wanted(s)?.screen).toBe('radio');
    s.over = 'won';
    expect(wanted(s)?.screen).toBe('result');
  });

  it('opens once, waits after an answer and asks again for something new', () => {
    const s = game();
    const calls = new Calls();
    s.dialog = { kind: 'note', id: 3, options: 1, data: {} };
    expect(calls.next(s, null)?.screen).toBe('dialog');
    expect(calls.next(s, 'dialog')).toBeNull();
    // The answer is on its way, the state still shows the old question.
    calls.done(s);
    expect(calls.next(s, null)).toBeNull();
    s.dialog = null;
    expect(calls.next(s, null)).toBeNull();
    s.dialog = { kind: 'note', id: 4, options: 1, data: {} };
    expect(calls.next(s, null)?.screen).toBe('dialog');
  });

  it('lets the player go on from the last page to the noticeboard', () => {
    const s = game();
    const calls = new Calls();
    s.over = 'dead';
    expect(calls.next(s, null)?.screen).toBe('death');
    calls.done(s);
    expect(calls.next(s, 'result')).toBeNull();
    calls.reset();
    expect(calls.next(s, null)?.screen).toBe('death');
  });

  it('leaves a chest closed that was shut with one press, and the card behind it open to come', () => {
    const s = game();
    const calls = new Calls();
    s.player.box = { kind: 'chest', id: 1 };
    expect(calls.next(s, null)?.screen).toBe('bag');
    calls.done(s, 'bag');
    expect(calls.next(s, null)).toBeNull();
    s.player.box = null;
    expect(calls.next(s, null)).toBeNull();
    s.player.box = { kind: 'chest', id: 1 };
    expect(calls.next(s, null)?.screen).toBe('bag');
    // A new card arrives in the same moment: shutting the chest must not count as an answer to it.
    s.player.offer = ['quickHands'];
    calls.done(s, 'bag');
    expect(calls.next(s, null)?.screen).toBe('skills');
  });

  it('does not push a question over the pause menu, but the end of the game', () => {
    const s = game();
    const calls = new Calls();
    s.dialog = { kind: 'note', id: 3, options: 1, data: {} };
    expect(calls.next(s, 'pause')).toBeNull();
    s.over = 'won';
    expect(calls.next(s, 'pause')?.screen).toBe('result');
  });
});

describe('saves and numbers', () => {
  const save = (slot: number, at: number): SaveInfo => ({
    ...{ slot, at, mode: 'story', difficulty: 'normal', oneLife: false },
    ...{ day: 1, place: '', playSeconds: 0, seed: 1, picture: '' },
  });

  it('continues with the newest game and starts in a free slot, else in the oldest', () => {
    expect(chooseSlot([])).toEqual({ save: null, free: 0, full: false });
    const two = chooseSlot([save(0, 50), null, save(2, 90)]);
    expect(two.save?.slot).toBe(2);
    expect(two).toMatchObject({ free: 1, full: false });
    expect(chooseSlot([save(0, 50), save(1, 20), save(2, 90)])).toMatchObject({ free: 1, full: true });
  });

  it('reads back the number of a town', () => {
    for (const n of [0, 1, 20261223, 48151623, 4294967295]) expect(parseSeed(seedText(n))).toBe(n);
    expect(parseSeed('')).toBeNull();
    expect(parseSeed('   ')).toBeNull();
    expect(dailySeed(new Date(2026, 11, 23, 9))).toBe(20261223);
  });

  it('counts the day on which it ended, so that the days add up to what the player did', () => {
    const s = createState({ seed: 1, mode: 'story', difficulty: 'normal' });
    const done = { day: 1, kills: 12, damage: 30, built: 2, people: 0, searched: 5 };
    s.report.push(done);
    s.day = 2;
    Object.assign(s.player.stats, { kills: 40, damage: 130.4, built: 2, searched: 9 });
    expect(daysOf(s)).toEqual([done, { day: 2, kills: 28, damage: 100, built: 0, people: 0, searched: 4 }]);
    // A day the clock has closed already is not written down twice.
    s.day = 1;
    expect(daysOf(s)).toEqual([done]);
  });

  it('writes numbers the way each language does', () => {
    setLang('tr');
    expect(num(2.5, 1)).toBe('2,5');
    expect(percent(0.63)).toBe('%63');
    setLang('en');
    expect(num(2.5, 1)).toBe('2.5');
    expect(percent(0.63)).toBe('63%');
    expect(playTime(3600 + 16 * 60)).toMatch(/1.*16/);
    setLang('tr');
  });

  it('keeps the walked part of the map in a short text', () => {
    const cells = new Uint8Array(4096);
    for (let i = 0; i < cells.length; i += 7) cells[i] = 1;
    const back = new Uint8Array(4096);
    const text = pack(cells);
    unpack(text, back);
    expect(back).toEqual(cells);
    expect(text.length).toBe(1024);
    unpack('zz', back);
    expect(back.some(v => v !== 0)).toBe(false);
  });

  it('does not trust damaged records', () => {
    const none = { nights: 0, kills: 0, done: [] };
    for (const text of [null, '', 'null', '[]', '{"nights":"9","done":7}', '{broken'])
      expect(readRecords(text)).toEqual(none);
    const some = readRecords('{"nights":12.9,"kills":400,"done":["firstNight","nonsense","firstNight"]}');
    expect(some).toEqual({ nights: 12, kills: 400, done: ['firstNight'] });
  });
});
