import { afterEach, describe, expect, it, vi } from 'vitest';
import { CaptionDesk, type Caption } from '../../src/audio/captions.ts';
import { t } from '../../src/i18n/index.ts';
import { Captions } from '../../src/ui/captions.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, testWorld } from '../helpers.ts';
import { Page } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

const meadow = testWorld();
/** A desk and one zombie, number 0, that can be put anywhere. */
function setup() {
  const desk = new CaptionDesk();
  const x = new Float32Array([1000]);
  const y = new Float32Array([800]);
  const at = (clock: number, px = 800, py = 800, angle = 0): readonly Caption[] => {
    desk.begin(clock, angle, px, py, meadow, x, y);
    return desk.standing;
  };
  const pant = (): void => desk.hear('runnerIdle', x[0], y[0], 600, 0);
  return { desk, x, y, at, pant };
}

describe('a sound in words', () => {
  it('is one line for as long as it goes on', () => {
    const { desk, at } = setup();
    const seen = new Set<Caption>();
    for (let f = 0; f < 5 * 60; f++) {
      at(f / 60);
      if (f % 40 === 0) desk.hear('hitWood', 900, 800, 420);
      expect(desk.standing).toHaveLength(1);
      seen.add(desk.standing[0]);
    }
    expect(seen.size).toBe(1);
  });

  it('is no news any more when the same one pants for minutes', () => {
    const { at, pant } = setup();
    const seen = new Set<Caption>();
    for (let clock = 0; clock < 105; clock += 0.5) {
      const lines = at(clock);
      if (clock % 8 === 0) pant();
      for (const c of lines) seen.add(c);
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(seen.size).toBeLessThanOrEqual(4);
  });

  it('is told at once when it has come close', () => {
    const { x, at, pant } = setup();
    at(0);
    pant();
    expect(at(3)).toEqual([]);
    pant();
    expect(at(3)).toEqual([]);
    x[0] = 860;
    at(5);
    pant();
    expect(at(5)).toEqual([expect.objectContaining({ key: 'sub.pant', near: true })]);
  });

  it('follows its source and the steps of the player', () => {
    const { x, at, pant } = setup();
    at(0);
    pant();
    const [line] = at(0);
    expect(line.angle).toBeCloseTo(0, 5);
    // The player has run past it.
    expect(at(0.5, 1100)[0]).toBe(line);
    expect(line.angle).toBeCloseTo(Math.PI, 5);
    // It has run past the player.
    x[0] = 1400;
    at(1, 1100);
    expect(line).toMatchObject({ angle: 0, near: false, far: false });
    // And a quarter turn of the camera takes it along.
    at(1.5, 1100, 800, Math.PI / 2);
    expect(line.angle).toBeCloseTo(Math.PI / 2, 5);
  });

  it('speaks of a wall only close by, and only of one with a room behind it', () => {
    const { desk, at } = setup();
    const west = HOUSE.x * TILE;
    const south = (HOUSE.y + HOUSE.l) * TILE;
    const wallAt = (px: number, py: number, sx: number, sy: number): boolean => {
      desk.clear();
      at(0, px, py);
      desk.hear('runnerIdle', sx, sy, 600);
      return desk.standing[0].behind;
    };
    const middle = (HOUSE.y + 3) * TILE;
    expect(wallAt(west + 24, middle, west - 40, middle)).toBe(true);
    expect(wallAt(west - 40, middle, west + 24, middle)).toBe(true);
    expect(wallAt(west + 24, middle, west - 200, middle)).toBe(false);
    // Both in the open, with the corner of the house between them.
    expect(wallAt(west - 20, south - 20, west + 40, south + 20)).toBe(false);
  });
});

describe('the page', () => {
  const caption = (more: Partial<Caption> = {}): Caption => ({
    key: 'sub.pant',
    ...{ angle: 0, near: false, far: false, behind: false },
    ...more,
  });
  const read = (page: Captions): string[] =>
    [...page.el.children].map(e =>
      [...e.children]
        .filter(c => !(c as HTMLElement).hidden)
        .map(c => c.textContent)
        .join(''),
    );

  it('rewrites a line instead of adding one', () => {
    new Page();
    const page = new Captions();
    const line = caption({ far: true });
    page.show([line]);
    expect(read(page)).toEqual([`${t('sub.pant')}, ${t('ui.dir.right')}${t('sub.far')}`]);
    page.changed = false;
    page.show([line]);
    expect(page.changed).toBe(false);
    Object.assign(line, { angle: Math.PI, far: false, near: true });
    page.show([line]);
    expect(page.changed).toBe(true);
    expect(read(page)).toEqual([`${t('sub.pant')}, ${t('ui.dir.left')}${t('sub.near')}`]);
    page.show([]);
    expect(page.el.children).toHaveLength(0);
  });

  it('turns no arrow for a step at the border between two sides', () => {
    new Page();
    const page = new Captions();
    const line = caption({ angle: Math.PI / 8 - 0.02 });
    const words = (): string => {
      page.show([line]);
      return read(page)[0];
    };
    const first = words();
    line.angle = Math.PI / 8 + 0.05;
    expect(words()).toBe(first);
    line.angle = Math.PI / 4;
    expect(words()).not.toBe(first);
  });

  it('keeps a line away that found no room, for as long as it stands', () => {
    new Page();
    const page = new Captions();
    const [a, b] = [caption(), caption({ key: 'sub.bang' })];
    page.show([a, b]);
    expect(page.fewer()).toBe(true);
    expect(page.fewer()).toBe(false);
    page.show([a, b]);
    expect(read(page)).toEqual([expect.stringContaining(t('sub.bang'))]);
  });
});
