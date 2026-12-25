import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings, type ActionId } from '../../src/app/settings.ts';
import { LESSON_IDS } from '../../src/data/lessons.ts';
import { QUEST_IDS, QUESTS, type QuestId } from '../../src/data/quests.ts';
import { hintKey, setLang, t } from '../../src/i18n/index.ts';
import { touchLayout } from '../../src/input/layout.ts';
import { nameFor, RING } from '../../src/input/names.ts';
import { Camera } from '../../src/render/camera.ts';
import type { Surface } from '../../src/render/font.ts';
import type { Box } from '../../src/render/hud/edges.ts';
import { drawGoal } from '../../src/render/hud/goal.ts';
import { Hud, type HudView } from '../../src/render/hud/hud.ts';
import { INK } from '../../src/render/hud/ink.ts';
import { drawMorning } from '../../src/render/hud/morning.ts';
import { touch } from '../../src/render/hud/places.ts';
import { sizesFor } from '../../src/render/size.ts';
import { createState, openSim } from '../../src/sim/create.ts';
import { edgeCentre } from '../../src/sim/gridmap.ts';
import { NOW, questView } from '../../src/sim/quest/view.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import type { ScreenId } from '../../src/ui/types.ts';
import { MAP, TILE } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';
import { testSim } from '../helpers.ts';
import { Booth, type El } from './page-kit.ts';

const PAD = 'Xbox 360 Controller';
const FIRST = QUEST_IDS.filter(id => QUESTS[id].part === 'first' && QUESTS[id].key);

const name = (device: 'keyboard' | 'pad' | 'touch', a: string, more = {}): string =>
  nameFor(device, a as ActionId, { ...defaultSettings('tr'), ...more }, false, PAD);

describe('the control that a hint names', () => {
  it('exists for every lesson of the first day on every device', () => {
    for (const id of FIRST)
      for (const d of ['keyboard', 'pad', 'touch'] as const)
        expect(name(d, QUESTS[id].key), `${id} ${d}`).not.toBe('');
    expect(name('keyboard', 'up')).toBe('W A S D');
    expect([name('pad', 'up'), name('pad', 'light'), name('pad', 'interact')]).toEqual(['Sol çubuk', 'Yön ↑', 'X']);
    expect([name('touch', 'build'), name('touch', 'crouch'), name('touch', 'interact')]).toEqual([
      'İnşa',
      'Eğil',
      'El düğmesi',
    ]);
    // The sticks change places for the left hand.
    expect([name('touch', 'fire'), name('touch', 'fire', { leftHanded: true })]).toEqual([
      'Sağ çubuk',
      'Sol çubuk',
    ]);
  });

  it('is a button of its own where the player has given one, and nothing without the bag', () => {
    const { pad } = defaultSettings('tr');
    expect(name('pad', 'build', { pad: { ...pad, build: [11] } })).toBe('R3');
    expect(name('pad', 'build', { pad: { ...pad, bag: [] } })).toBe('');
  });

  it('has short words of its own on glass where a key works differently', () => {
    for (const lang of ['tr', 'en'] as const) {
      setLang(lang);
      for (const key of ['tip.hit.touch', 'tip.sneak.touch', 'tip.search.hold']) {
        expect(t(key)).not.toBe(key);
        expect(t(key).split(' ').length, `${lang} ${key}`).toBeLessThanOrEqual(8);
      }
    }
    setLang('tr');
  });

  it('do not ask for one press where the key has to stay down', () => {
    expect(hintKey('tip.search', false, false)).toBe('tip.search');
    expect(hintKey('tip.search', true, true)).toBe('tip.search.hold');
    expect(hintKey('tip.hit', true, true)).toBe('tip.hit.touch');
  });
});

describe('the pages on a pad', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** The interface with names as they stand on a pad. */
  function booth(): Booth {
    const b = new Booth(testSim());
    b.ui.input.labelOf = a => nameFor(b.device, a, b.settings, false, PAD);
    b.device = 'pad';
    return b;
  }
  const bar = (b: Booth): El => b.page.querySelector('.ring')!;

  it('are reached by the very buttons that the hint names', () => {
    const buttons: Record<string, ActionId> = { Select: 'bag', LB: 'turnLeft', RB: 'turnRight' };
    for (const page of RING) {
      const b = booth();
      for (const label of b.ui.input.labelOf(page).split('\n')) {
        b.ui.onAction(buttons[label]);
        vi.advanceTimersByTime(1000);
      }
      expect(b.ui.current).toBe(page);
    }
  });

  it('stand by name between the two buttons that leaf through them', () => {
    const b = booth();
    b.ui.frame(0.02);
    expect(bar(b).hidden, 'no page is open').toBe(true);
    b.ui.open('bag');
    b.ui.frame(0.02);
    expect(bar(b).children.map(e => e.textContent)).toEqual([
      'LB',
      'Harita',
      'Defter',
      'Çanta',
      'İnşa',
      'Sigorta panosu',
      'RB',
    ]);
    expect(bar(b).hidden).toBe(false);
    b.ui.open('settings' as ScreenId);
    b.ui.frame(0.02);
    expect(bar(b).hidden, 'the settings are no part of the ring').toBe(true);
  });

  it('name the control of the goal in the notebook, where a hint can be read again', () => {
    for (const [device, id, words] of [
      ['keyboard', 'board', 'B Ahşap barikatı'],
      ['pad', 'board', 'Select RB Ahşap barikatı'],
      ['touch', 'board', 'İnşa Ahşap barikatı'],
      ['touch', 'hit', 'Sağ çubuk Halkanın dışına'],
      ['pad', 'grocery', 'Bakkal karşıda.'],
    ] as const) {
      const b = booth();
      b.device = device;
      b.sim!.s.story.quest = QUEST_IDS.indexOf(id);
      b.ui.open('notebook');
      const now = b.page.querySelector('.book-part')!;
      expect(now.children.map(e => e.textContent).find(line => line.startsWith(words))).toBeTruthy();
    }
  });

  it('number the cards of a new skill only for somebody with number keys', () => {
    for (const device of ['keyboard', 'pad', 'touch'] as const) {
      const b = booth();
      b.device = device;
      b.sim!.s.player.offer = ['quickHands', 'coldEye', 'shove'];
      b.ui.open('skills');
      const cards = b.page.html.querySelectorAll('.card.on-paper');
      expect(cards.map(c => c.querySelectorAll('.keycap').length)).toEqual(
        device === 'keyboard' ? [1, 1, 1] : [0, 0, 0],
      );
    }
  });

  it('show no bar to somebody with a key for each of them', () => {
    const b = booth();
    b.device = 'keyboard';
    b.ui.frame(0.02);
    b.ui.open('bag');
    b.ui.frame(0.02);
    expect(bar(b).hidden).toBe(true);
  });
});

describe('the goal at the upper rim', () => {
  const town = generateTown(1234);
  /** The step with the broken window, the player this far beside it, and the picture around him. */
  function lesson(
    id: QuestId,
    dx: number,
    more: Partial<HudView> = {},
  ): { sim: Sim; v: HudView; s: Surface; asked: string[] } {
    const sim = openSim(createState({ seed: 1234, mode: 'story', difficulty: 'normal' }), town, [], true);
    sim.s.story.quest = QUEST_IDS.indexOf(id);
    sim.s.story.flags['q.wait'] = QUESTS[id].wait + 1;
    const q = questView(sim);
    const { player: p } = sim.s;
    if (!Number.isNaN(q.x)) {
      p.x = q.x + dx;
      p.y = q.y;
    }
    const cam = new Camera();
    cam.follow(p.x, p.y, 0, 0, 0, true);
    const asked: string[] = [];
    const inset = { top: 0, right: 0, bottom: 0, left: 0 };
    const key = (a: ActionId): string => (asked.push(a), 'X\nY');
    const v = {
      sim,
      cam,
      touch: false,
      css: 2,
      corner: { w: 0, h: 0 },
      inset,
      time: 0,
      placing: false,
      bright: 0,
      key,
    };
    return { sim, v: { ...v, ...more }, s: { w: 479, h: 269, px: new Uint32Array(479 * 269) }, asked };
  }
  /** Golden dots within a box round a place of the world. */
  function gold({ v, s }: { v: HudView; s: Surface }, x: number, y: number): number {
    const [cx, cy] = [Math.round(v.cam.sx(x, y)), Math.round(v.cam.sy(x, y, 34))];
    let n = 0;
    for (let j = cy - 14; j < cy + 4; j++)
      for (let i = cx - 8; i < cx + 8; i++) if (s.px[j * s.w + i] === INK.gold) n++;
    return n;
  }

  it('names the control on glass as well', () => {
    for (const touch of [false, true]) {
      const q = lesson('sneak', 0, { touch });
      drawGoal(q.s, q.v);
      expect(q.asked).toEqual(['crouch']);
    }
  });

  it('makes room for a word about the night that has just been held', () => {
    const { sim, v, s } = lesson('board', 0);
    const drawn = (): number => s.px.fill(0).length && [drawMorning(s, v) ? 1 : 0][0];
    expect(drawn(), 'no night yet').toBe(0);
    sim.s.day = 2;
    sim.s.t = 60;
    Object.assign(sim.s.story.flags, { won: 1, fell: 9 });
    const box = drawMorning(s, v)!;
    expect(box[0] + box[2]).toBeCloseTo(s.w, -1);
    expect(s.px.some(c => c === INK.gold)).toBe(true);
    // It fits on the narrowest telephone as well, and makes way for the next goal.
    expect(drawMorning({ ...s, w: 180 }, v)![0]).toBeGreaterThanOrEqual(0);
    sim.s.t = 9 * 60;
    expect(drawn(), 'later').toBe(0);
    Object.assign(sim.s, { day: 3, t: 60 });
    expect(drawn(), 'a night that was not held').toBe(0);
  });

  it('explains the buttons for a structure in the hand only where they carry no words', () => {
    for (const touch of [false, true]) {
      const q = lesson('grocery', 0, { touch, placing: true });
      const hud = new Hud();
      hud.resize(480, 270);
      hud.draw(q.v);
      expect(q.asked).toEqual(touch ? [] : ['fire', 'reload', 'pause']);
    }
  });

  it('hangs a star over the place itself while it is in the picture', () => {
    const q = lesson('board', -60);
    const [x, y] = edgeCentre(town.spots.find(k => k.kind === 'brokenWindow')!.n);
    drawGoal(q.s, q.v);
    expect(gold(q, x, y)).toBeGreaterThan(20);
    // The words of a thing right beside it say more than a star.
    const beside = lesson('board', -60);
    beside.sim.s.player.focus = { kind: 'search', x: x - 8, y, id: 0, key: '', hold: 0 } as never;
    drawGoal(beside.s, beside.v);
    expect(gold(beside, x, y)).toBe(0);
  });

  it('hangs the star beside a button that lies over its place, in the picture and at the rim', () => {
    for (const dx of [-60, -900]) {
      const q = lesson('board', dx);
      const first: Box[] = [];
      drawGoal(q.s, q.v, first);
      expect(first).toHaveLength(1);
      const button = first[0];
      q.s.px.fill(0);
      const taken = [button];
      drawGoal(q.s, q.v, taken);
      expect(touch(taken[1], button), `${dx}`).toBe(false);
      let hidden = 0;
      for (let y = Math.ceil(button[1]); y < button[3]; y++)
        for (let x = Math.ceil(button[0]); x < button[2]; x++) if (q.s.px[y * q.s.w + x] !== 0) hidden++;
      expect(hidden, `${dx}`).toBe(0);
    }
  });

  it('leaves the star when the words have gone, until it gets dark', () => {
    /** What is on the display after so many seconds of a goal of the second day, at this hour of the clock. */
    const shown = (seconds: number, at: number): { words: boolean; dots: number } => {
      const q = lesson('battery', -900);
      q.sim.s.day = 2;
      q.sim.s.t = at;
      q.sim.s.story.flags['q.wait'] = seconds;
      const words = drawGoal(q.s, q.v) !== null;
      return { words, dots: q.s.px.reduce((n, c) => n + (c !== 0 ? 1 : 0), 0) };
    };
    const { wait } = QUESTS.battery;
    expect(shown(wait + 1, NIGHT_START / 2).words).toBe(true);
    const later = shown(wait + 60, NIGHT_START / 2);
    expect(later.words).toBe(false);
    expect(later.dots).toBeGreaterThan(60);
    expect(shown(wait + 60, NIGHT_START + 60)).toEqual({ words: false, dots: 0 });
  });

  it('says at night only what it has to say, without the job that waits for the morning', () => {
    /** Height of the box with the words, and how much is painted below it: the star and its metres. */
    const shown = (at: number): { tall: number; dots: number } => {
      const q = lesson('battery', -900);
      Object.assign(q.sim.s, { day: 2, t: at });
      q.sim.s.story.flags[NOW] = LESSON_IDS.indexOf('lampsOut') + 1;
      const [, y0, , y1] = drawGoal(q.s, q.v)!;
      expect(q.asked).toEqual(['master']);
      return { tall: y1 - y0, dots: q.s.px.subarray((y1 + 1) * q.s.w).filter(c => c !== 0).length };
    };
    const day = shown(NIGHT_START / 2);
    const night = shown(NIGHT_START + 60);
    expect(night.tall).toBe(day.tall);
    expect(night.tall).toBeLessThan(24);
    expect(day.dots).toBeGreaterThan(60);
    expect(night.dots).toBe(0);
  });

  it('tells a box that holds every line of it, however small the phone is', () => {
    const q = lesson('hit', 0, { touch: true, corner: { w: 72, h: 50 } });
    for (const width of [420, 284]) {
      const px = new Uint32Array(width * 160);
      const low = drawGoal({ w: width, h: 160, px }, q.v)![3];
      const lowest = Math.floor(px.lastIndexOf(INK.gold) / width);
      expect(low, `${width} dots`).toBeGreaterThanOrEqual(lowest);
      expect(low, `${width} dots`).toBeLessThan(lowest + 6);
    }
  });

  // Small phones lying down, with letters a step larger than the normal ones.
  it.each([
    [640, 360, false],
    [640, 360, true],
    [568, 320, true],
  ])('ends beside the buttons round the thumb, %i x %i, left hand %s', (w, h, leftHanded) => {
    const inset = { top: 0, right: 0, bottom: 0, left: 0 };
    const { spots, corner } = touchLayout({ w, h, dpr: 3, dot: 2, inset }, 1, leftHanded);
    const round = [spots.roll, spots.weapon, spots.crouch, spots.light];
    for (const id of FIRST) {
      const q = lesson(id, 0, {
        touch: true,
        corner: { w: corner.w / 2, h: corner.h / 2 },
        bow: round.map(b => [b.x / 2, b.y / 2, (b.x + b.w) / 2, (b.y + b.h) / 2]),
        key: a => name('touch', a, { leftHanded }),
      });
      const s = { w: w / 2, h: h / 2, px: new Uint32Array((w * h) / 4) };
      drawGoal(s, q.v);
      let hidden = 0;
      s.px.forEach((c, i) => {
        if (c !== INK.gold && c !== INK.text) return;
        const [x, y] = [(i % s.w) * 2 + 1, Math.floor(i / s.w) * 2 + 1];
        if (round.some(b => Math.hypot(x - b.x - b.w / 2, y - b.y - b.h / 2) < b.w / 2)) hidden++;
      });
      expect(hidden, id).toBe(0);
    }
  });

  it.each([
    [390, 664, 3],
    [360, 640, 3],
    [320, 568, 2],
    [768, 1024, 2],
  ])('leaves the player free on an upright screen of %i x %i, with letters of every size', (w, h, dpr) => {
    const inset = { top: 0, right: 0, bottom: 0, left: 0 };
    for (const textSize of [0, 1, 2] as const) {
      const first = touchLayout({ w, h, dpr, dot: 2, inset }, 1, false);
      const { world, display } = sizesFor(w * dpr, (h - first.band) * dpr, dpr, 'standing', textSize);
      const css = display / dpr;
      const { band, corner } = touchLayout({ w, h, dpr, dot: css, inset }, 1, false);
      const tall = h - band;
      for (const id of FIRST) {
        const q = lesson(id, 0, {
          touch: true,
          css,
          corner: { w: Math.ceil(corner.w / css), h: Math.ceil(corner.h / css) },
          key: a => name('touch', a),
        });
        const { cam, sim } = q.v;
        Object.assign(cam, { w: Math.ceil((w * dpr) / world), h: Math.ceil((tall * dpr) / world) });
        cam.follow(sim.s.player.x, sim.s.player.y, 0, 0, 1, true);
        const hud = new Hud();
        hud.resize(Math.ceil(w / css), Math.ceil(tall / css));
        hud.draw(q.v);
        const { goal, signs } = hud.rooms!;
        const [x, y, k] = [hud.s.w / 2, hud.s.h / 2, hud.s.h / cam.h];
        const at = `${id}, letters ${textSize}`;
        expect(goal, at).not.toBeNull();
        expect(touch(goal!, [x - 7 * k, y - 19 * k, x + 7 * k, y + 11 * k]), at).toBe(false);
        for (const b of signs) expect(touch(goal!, b), at).toBe(false);
        expect(goal![0], at).toBeGreaterThanOrEqual(0);
        expect(goal![2], at).toBeLessThanOrEqual(hud.s.w);
      }
    }
  });

  it('shows the door to somebody who has to go out', () => {
    const { sim } = lesson('door', 0);
    const { player: p } = sim.s;
    const start = town.spots.find(k => k.kind === 'start')!;
    Object.assign(p, { x: start.x, y: start.y });
    const { x, y } = questView(sim);
    const house = (py: number): number => town.building[Math.floor(py / TILE) * MAP + Math.floor(x / TILE)];
    expect([house(y - 8), house(y + 8)]).toEqual([house(start.y), 0]);
    expect(house(start.y)).toBeGreaterThan(0);
  });
});
