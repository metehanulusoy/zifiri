import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beside, DEAF_MS } from '../../src/ui/parts/sure.ts';
import { Booth, settle } from './page-kit.ts';

describe('a button for what cannot be undone', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const album = async (): Promise<Booth> => {
    const b = new Booth();
    b.shelf.put(0, 7);
    b.shelf.put(2, 3);
    b.ui.open('slots');
    await settle();
    return b;
  };

  it('does not take the second tap of the same finger for an answer', async () => {
    const b = await album();
    b.page.press('delete-0');
    // Whatever the finger meets now, on either button or beside them, is still the first tap.
    b.page.press('sure-yes');
    b.page.press('sure-no');
    b.page.html.querySelector('.sure-shade')!.click();
    expect(b.page.find('sure-yes')).not.toBeNull();
    expect(b.page.find('delete-0'), 'the page under the question sleeps').toBeNull();
    vi.advanceTimersByTime(DEAF_MS - 1);
    b.page.press('sure-yes');
    await settle();
    expect(b.shelf.games[0]).not.toBeNull();
    vi.advanceTimersByTime(1);
    b.page.press('sure-yes');
    await settle();
    expect(b.shelf.games.map(g => g?.day)).toEqual([undefined, undefined, 3]);
    expect(b.page.find('new-0')).not.toBeNull();
  });

  it('is taken back with its first answer, a tap beside it and Escape', async () => {
    const b = await album();
    const ways = [
      () => b.page.press('sure-no'),
      () => b.page.html.querySelector('.sure-shade')!.click(),
      () => b.page.key('Escape'),
      () => b.ui.onAction('pause'),
    ];
    for (const way of ways) {
      b.page.press('delete-2');
      expect(b.page.at).toBe('sure-no');
      vi.advanceTimersByTime(DEAF_MS);
      way();
      expect(b.page.find('sure-yes')).toBeNull();
      expect(b.page.at).toBe('delete-2');
      expect(b.ui.current).toBe('slots');
    }
    expect(b.shelf.games[2]).not.toBeNull();
  });

  it('is taken back when the player was in another tab, and the album shows what was done there', async () => {
    const b = await album();
    const page = b.page.html.querySelector('.album-note');
    b.page.press('delete-2');
    expect(b.page.find('sure-yes')).not.toBeNull();
    b.shelf.games[0] = null;
    b.page.leave();
    await settle();
    expect(b.page.find('sure-yes')).toBeNull();
    expect(b.page.find('new-0')).not.toBeNull();
    expect(b.page.find('delete-2')).not.toBeNull();
    // A phone hides the page while a file is chosen. What comes next has to appear on this very page.
    expect(b.page.html.querySelector('.album-note')).toBe(page);
  });

  it('is not answered by a key that is still held down', async () => {
    const b = await album();
    b.page.press('delete-2');
    vi.advanceTimersByTime(DEAF_MS + 100);
    b.page.key('Enter', { repeat: true });
    expect(b.page.find('sure-yes')).not.toBeNull();
    b.page.key('Enter');
    expect(b.page.at).toBe('delete-2');
  });

  it('asks before a file takes the place of a game, and not on an empty page', async () => {
    const b = await album();
    const picker = b.page.html.querySelector('input')!;
    let opened = 0;
    picker.addEventListener('click', () => opened++);
    b.page.press('import-1');
    expect(opened).toBe(1);
    b.page.press('import-2');
    expect(opened).toBe(1);
    vi.advanceTimersByTime(DEAF_MS);
    b.page.press('sure-yes');
    expect(opened).toBe(2);
  });

  it('guards the keys as well', () => {
    const b = new Booth();
    b.settings.keys.reload = ['KeyT'];
    b.ui.open('settings');
    b.page.press('tab-keys');
    b.page.press('reset');
    b.page.press('sure-yes');
    expect(b.settings.keys.reload).toEqual(['KeyT']);
    vi.advanceTimersByTime(DEAF_MS);
    b.page.press('sure-yes');
    expect(b.settings.keys.reload).toEqual(['KeyR']);
  });
});

describe('the slip of a question', () => {
  // Window and slip as they are measured in a browser, from the smallest to the largest letters.
  const cases: [number, number, number, number][] = [
    [1280, 720, 336, 166],
    [1280, 720, 444, 302],
    [844, 390, 460, 138],
    [844, 390, 607, 198],
    [390, 664, 336, 166],
    [390, 664, 374, 240],
    [640, 360, 607, 156],
    [360, 640, 344, 240],
  ];
  it('stands inside the window and never on the button that was pressed', () => {
    for (const [width, height, w, h] of cases)
      for (let x = 0; x < width - 60; x += 20)
        for (let y = 0; y < height - 44; y += 11) {
          const at = beside({ x, y, w: 60, h: 44 }, w, h, width, height);
          expect(at.x).toBeGreaterThanOrEqual(0);
          expect(at.x + w).toBeLessThanOrEqual(width);
          expect(at.y).toBeGreaterThanOrEqual(0);
          expect(at.y + h).toBeLessThanOrEqual(height);
          // Where the window is too low for both, the answers at its foot still lie clear of the button.
          const foot = at.y + h - 60;
          const clear = at.y >= y + 44 || at.y + h <= y || foot >= y + 44;
          expect(clear, `${width}x${height} button at ${x},${y}`).toBe(true);
        }
  });
});
