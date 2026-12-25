import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canFill, fillScreen } from '../../src/app/phone.ts';
import { isInstalled } from '../../src/app/pwa.ts';

/** A browser as far as the full screen goes. `mode` is what it was started as. */
class Browser {
  fullscreenEnabled = true;
  fullscreenElement: unknown = null;
  readonly documentElement = { requestFullscreen: (): Promise<void> => this.fill({}) };
  private readonly mode: string;

  constructor(mode = 'browser') {
    this.mode = mode;
    vi.stubGlobal('document', this);
    vi.stubGlobal('window', {});
    vi.stubGlobal('navigator', { maxTouchPoints: 5, userActivation: { isActive: true } });
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes(`display-mode: ${this.fullscreenElement ? 'fullscreen' : this.mode}`),
    }));
  }

  exitFullscreen(): Promise<void> {
    return this.fill(null);
  }
  private fill(e: unknown): Promise<void> {
    this.fullscreenElement = e;
    return Promise.resolve();
  }
}

let browser: Browser;

beforeEach(() => (browser = new Browser()));
afterEach(() => vi.unstubAllGlobals());

describe('the full screen', () => {
  it('can be left the way it was entered', async () => {
    expect(canFill()).toBe(true);
    await fillScreen(true);
    expect(browser.fullscreenElement).not.toBeNull();
    expect(canFill(), 'the switch stays in the settings').toBe(true);
    await fillScreen(false);
    expect(browser.fullscreenElement).toBeNull();
  });

  it('is left without a touch as well, but not entered', async () => {
    await fillScreen(true);
    vi.stubGlobal('navigator', { userActivation: { isActive: false } });
    await fillScreen(false);
    expect(browser.fullscreenElement).toBeNull();
    await fillScreen(true);
    expect(browser.fullscreenElement).toBeNull();
  });

  it('needs no switch in an app that has it from the start', () => {
    for (const mode of ['fullscreen', 'standalone']) {
      browser = new Browser(mode);
      expect(isInstalled()).toBe(true);
      expect(canFill()).toBe(false);
    }
  });
});
