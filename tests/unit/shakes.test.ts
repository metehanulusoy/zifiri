import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PadLike } from '../../src/input/env.ts';
import { Booth } from './page-kit.ts';

afterEach(() => vi.unstubAllGlobals());

const pad = (motors: boolean): PadLike => ({
  index: 0,
  id: 'pad',
  connected: true,
  mapping: 'standard',
  axes: [0, 0, 0, 0],
  buttons: [],
  vibrationActuator: motors ? {} : null,
});

/** The page with the switch, on a device whose browser knows how to shake or does not. */
function open(device: Booth['device'], knows: boolean): Booth {
  const b = new Booth();
  b.device = device;
  const { pads } = b.page;
  vi.stubGlobal('navigator', { getGamepads: () => pads, ...(knows ? { vibrate: () => true } : {}) });
  b.ui.open('settings');
  b.page.press('tab-play');
  return b;
}
const offered = (b: Booth): boolean => b.page.find('set.vibration') !== null;

describe('the switch for vibration', () => {
  it('is offered on a phone that can, and on no other device', () => {
    expect(offered(open('touch', true))).toBe(true);
    // Safari on a phone knows no vibration, and browsers on a desk only pretend to.
    expect(offered(open('touch', false))).toBe(false);
    expect(offered(open('keyboard', true))).toBe(false);
  });

  it('comes and goes with a pad that has motors', () => {
    const b = open('keyboard', true);
    b.page.press('set.holdWork');
    b.page.pads.push(pad(false));
    b.ui.frame(1);
    expect(offered(b)).toBe(false);
    b.page.pads.splice(0, 1, pad(true));
    b.ui.frame(1);
    expect(offered(b)).toBe(true);
    expect(b.page.at, 'nobody loses his place on the page').toBe('set.holdWork');
    b.page.pads.length = 0;
    b.ui.frame(1);
    expect(offered(b)).toBe(false);
  });
});
