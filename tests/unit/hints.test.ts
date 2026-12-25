import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings, type ActionId } from '../../src/app/settings.ts';
import { QUEST_IDS, QUESTS, type QuestId } from '../../src/data/quests.ts';
import { setLang, t } from '../../src/i18n/index.ts';
import { nameFor, RING } from '../../src/input/names.ts';
import { Camera } from '../../src/render/camera.ts';
import type { Surface } from '../../src/render/font.ts';
import { drawGoal } from '../../src/render/hud/goal.ts';
import { Hud, type HudView } from '../../src/render/hud/hud.ts';
import { INK } from '../../src/render/hud/ink.ts';
import { createState, openSim } from '../../src/sim/create.ts';
import { edgeCentre } from '../../src/sim/gridmap.ts';
import { questView } from '../../src/sim/quest/view.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { ScreenId } from '../../src/ui/types.ts';
import { MAP, TILE } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';
import { testSim } from '../helpers.ts';
import { Booth, type El } from './page-kit.ts';

const PAD = 'Xbox 360 Controller';
const FIRST = QUEST_IDS.filter(id => QUESTS[id].part === 'first' && QUESTS[id].key);

describe('the control that a hint names', () => {
  const name = (device: 'keyboard' | 'pad' | 'touch', a: string, more = {}): string =>
    nameFor(device, a as ActionId, { ...defaultSettings('tr'), ...more }, false, PAD);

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
      for (const key of ['tip.hit.touch', 'tip.sneak.touch']) {
        expect(t(key)).not.toBe(key);
        expect(t(key).split(' ').length, `${lang} ${key}`).toBeLessThanOrEqual(8);
      }
    }
    setLang('tr');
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

  it('explains the buttons for a structure in the hand only where they carry no words', () => {
    for (const touch of [false, true]) {
      const q = lesson('night', 0, { touch, placing: true });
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
