import type { Env, PadLike } from './env.ts';

/** Shakes the pad, or the phone where that is possible. A weak shake never cuts a strong one short. */
export class Rumble {
  private readonly env: Env;
  private until = 0;
  private power = 0;

  constructor(env: Env) {
    this.env = env;
  }

  /** `strong` and `weak` are the two motors, 0..1. */
  play(pad: PadLike | null, strong: number, weak: number, ms: number): void {
    const now = this.env.now();
    const power = Math.max(strong, weak * 0.7);
    if (power <= 0 || ms <= 0 || (now < this.until && power < this.power)) return;
    this.until = now + ms;
    this.power = power;
    if (!pad) {
      // A phone only knows on and off, so a weak shake becomes a short one.
      this.env.vibrate(Math.max(5, Math.round(ms * Math.min(1, power))));
      return;
    }
    const played = pad.vibrationActuator?.playEffect?.('dual-rumble', {
      startDelay: 0,
      duration: ms,
      strongMagnitude: Math.min(1, strong),
      weakMagnitude: Math.min(1, weak),
    });
    // Some pads promise motors that they do not have.
    played?.catch?.(() => undefined);
  }
}
