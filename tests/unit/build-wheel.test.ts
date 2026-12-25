import { afterEach, describe, expect, it, vi } from 'vitest';
import { testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

afterEach(() => vi.useRealTimers());

describe('the wheel with everything one can build', () => {
  it('follows a mouse that rests, not one that passes on its way to the button', () => {
    vi.useFakeTimers();
    const { ui, page } = new Booth(testSim());
    ui.open('build');
    const chosen = (): string | undefined => page.querySelector('.wheel-item.now')?.dataset.key;
    const mouse = (type: string, key: string): void =>
      page.find(key)!.dispatchEvent({ type, pointerType: 'mouse' });
    const first = chosen();
    for (const key of ['b-gate', 'b-turret', 'b-spikes']) {
      mouse('pointerenter', key);
      vi.advanceTimersByTime(60);
      mouse('pointerleave', key);
    }
    vi.advanceTimersByTime(1000);
    expect(chosen()).toBe(first);
    mouse('pointerenter', 'b-gate');
    vi.advanceTimersByTime(200);
    expect(chosen()).toBe('b-gate');
  });
});
