import type { Sound } from '../audio/index.ts';
import { t } from '../i18n/index.ts';
import './wake.css';

/** Presses that every browser takes for one. */
const TOUCHES = ['pointerup', 'touchend', 'keydown'] as const;
/** Seconds the sound may take to begin. After that it is being held back. */
const SLOW = 1.2;

/**
 * Lets the sound begin with the first press. Browsers keep a page silent until somebody has touched it or a key, and
 * not all of them count the button of a pad. Where it does not count, a line in the corner says what is missing.
 */
export class Wake {
  private readonly sound: Pick<Sound, 'unlock' | 'locked'>;
  private readonly line = document.createElement('p');
  private said = '';
  private touched = false;
  /** Seconds since the first press of a pad, and when to ask for the sound again. */
  private waits = 0;
  private next = 0;

  constructor(root: HTMLElement, sound: Pick<Sound, 'unlock' | 'locked'>) {
    this.sound = sound;
    this.line.className = 'wake';
    this.line.hidden = true;
    this.line.setAttribute('role', 'status');
    root.append(this.line);
    const touch = (): void => {
      this.touched = true;
      void sound.unlock();
    };
    for (const name of TOUCHES) addEventListener(name, touch, { once: true });
    // Safari counts this moment, and only this one.
    addEventListener('gamepadconnected', () => void sound.unlock(), { once: true });
  }

  /** Once per frame. `pad`: the player holds a gamepad. `loud`: he wants to hear something. */
  frame(pad: boolean, loud: boolean, dt: number): void {
    if (pad && !this.touched) {
      if (this.waits >= this.next) {
        this.next = this.waits + SLOW;
        // Asked once more only when something has changed: the browser writes every refusal down.
        if (this.waits === 0 || navigator.userActivation?.hasBeenActive !== false) void this.sound.unlock();
      }
      this.waits += dt;
    }
    const held = pad && loud && !this.touched && this.waits > SLOW && this.sound.locked;
    const text = held ? t('boot.sound') : '';
    if (text === this.said) return;
    this.said = text;
    this.line.textContent = text;
    this.line.hidden = text === '';
  }
}
