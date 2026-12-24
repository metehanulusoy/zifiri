/** Milliseconds until a held stick moves on by itself, and between the steps after that. */
const FIRST = 380;
const NEXT = 110;

export interface PadStep {
  dx: number;
  dy: number;
  ok: boolean;
  back: boolean;
}

/**
 * Turns what a gamepad reports in every frame into single steps: a button counts once until it is let go,
 * a stick repeats like a held arrow key.
 */
export class Pad {
  private frame = -9;
  private last: PadStep = { dx: 0, dy: 0, ok: false, back: false };
  private wait = 0;
  /** The stick has been held since before the screen opened; it still belongs to walking. */
  private old = false;

  /** Another screen came up. Whatever is held down right now was meant for something else. */
  fresh(frame: number): void {
    this.frame = frame;
    this.last = { dx: 0, dy: 0, ok: true, back: true };
    this.old = true;
  }

  step(frame: number, now: number, dx: number, dy: number, ok: boolean, back: boolean): PadStep {
    const held = frame - this.frame <= 1;
    const { last } = this;
    const push = dx !== 0 || dy !== 0;
    if (!held || !push) this.old = false;
    const same = held && last.dx === dx && last.dy === dy;
    const go = push && !this.old && (!same || now >= this.wait);
    if (go) this.wait = now + (same ? NEXT : FIRST);
    this.frame = frame;
    this.last = { dx, dy, ok, back };
    return {
      dx: go ? dx : 0,
      dy: go ? dy : 0,
      ok: ok && !(held && last.ok),
      back: back && !(held && last.back),
    };
  }
}
