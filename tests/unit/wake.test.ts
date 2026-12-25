import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { Wake } from '../../src/app/wake.ts';
import { Sound } from '../../src/audio/index.ts';
import { t } from '../../src/i18n/index.ts';

const heard = new Map<string, () => void>();
const line = { className: '', hidden: false, textContent: '', setAttribute: () => undefined };
/** What the browser thinks of the page: has somebody touched it? */
const user = { hasBeenActive: false };
const sound = { locked: true, unlock: vi.fn(() => Promise.resolve()) };
let wake: Wake;

const frames = (seconds: number, pad = true, loud = true): void => {
  for (let k = 0; k < seconds * 60; k++) wake.frame(pad, loud, 1 / 60);
};

beforeEach(() => {
  heard.clear();
  Object.assign(sound, { locked: true });
  user.hasBeenActive = false;
  const deaf = { addEventListener: () => undefined, removeEventListener: () => undefined };
  vi.stubGlobal('document', { createElement: () => line, ...deaf });
  vi.stubGlobal('navigator', { userActivation: user });
  vi.stubGlobal('addEventListener', (name: string, act: () => void) => heard.set(name, act));
  vi.stubGlobal('removeEventListener', () => undefined);
  wake = new Wake({ append: () => undefined } as unknown as HTMLElement, sound);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('the first press', () => {
  it('may come from a touch, a key or a pad', () => {
    for (const name of ['pointerup', 'touchend', 'keydown', 'gamepadconnected']) heard.get(name)!();
    expect(sound.unlock).toHaveBeenCalledTimes(4);
    sound.unlock.mockClear();
    frames(1, false);
    expect(sound.unlock).not.toHaveBeenCalled();
    frames(1);
    expect(sound.unlock, 'a player who still has the pad in his hands').not.toHaveBeenCalled();
  });

  it('of a pad brings the sound, or a line that says what is missing', () => {
    frames(1);
    expect(sound.unlock).toHaveBeenCalledTimes(1);
    expect(line.hidden, 'the browser gets a moment').toBe(true);
    frames(10);
    expect(sound.unlock, 'a refusal is not asked for again and again').toHaveBeenCalledTimes(1);
    expect(line).toMatchObject({ hidden: false, textContent: t('boot.sound') });
    heard.get('keydown')!();
    expect(sound.unlock).toHaveBeenCalledTimes(2);
    frames(0.1);
    expect(line).toMatchObject({ hidden: true, textContent: '' });
  });

  it('of a pad counts later, when the browser first saw only a stick', () => {
    frames(3);
    expect(line.hidden).toBe(false);
    user.hasBeenActive = true;
    frames(2);
    expect(sound.unlock.mock.calls.length).toBeGreaterThan(1);
    sound.locked = false;
    frames(0.1);
    expect(line.hidden).toBe(true);
  });

  it('is not asked for where nobody wants to hear anything', () => {
    frames(3, true, false);
    expect(line.hidden).toBe(true);
    frames(3, false);
    expect(line.hidden).toBe(true);
  });
});

/** Answers every question with itself: enough for a mixing desk nobody listens to. */
const anything: object = new Proxy(() => undefined, {
  get: () => anything,
  apply: () => anything,
  set: () => true,
});

describe('a refusal', () => {
  it('is no broken sound card: the next press can still bring the sound', async () => {
    const card = {
      state: 'suspended',
      sampleRate: 8000,
      currentTime: 0,
      close: () => Promise.resolve(),
      resume: (): Promise<void> => Promise.reject(new Error('NotAllowedError')),
    };
    vi.stubGlobal('AudioContext', function () {
      return new Proxy(card, { get: (c, key) => (key in c ? c[key as keyof typeof c] : anything) });
    });
    const real = new Sound(defaultSettings('tr'));
    await real.unlock();
    expect(real.locked).toBe(true);
    card.resume = () => {
      card.state = 'running';
      return Promise.resolve();
    };
    await real.unlock();
    expect(real.locked).toBe(false);
    real.dispose();
  });
});
