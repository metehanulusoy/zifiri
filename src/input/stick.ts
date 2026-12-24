import { length } from './math.ts';
import { STICK } from './tuning.ts';

/**
 * A stick that appears where the thumb lands. Its inner part is quiet, its outer ring is loud: there the
 * feet run and the hand strikes. The noise rule of the game lies right under the thumb.
 */
export class Stick {
  /** Pointer that holds it, -1 for none. */
  finger = -1;
  /** Middle, CSS pixels. */
  cx = 0;
  cy = 0;
  /** Push in screen directions, length 0..1. */
  x = 0;
  y = 0;
  loud = false;
  private readonly wait: number;
  private radius = 1;
  private fromX = 0;
  private fromY = 0;
  private went = 0;
  /** Beyond the ring since then, -1 while inside. */
  private since = -1;

  /** `wait` is how long the thumb has to stay beyond the ring, so that crossing it by accident stays quiet. */
  constructor(wait: number) {
    this.wait = wait;
  }

  /** `cx`, `cy` is where the middle fits on the page; near an edge that is not quite under the thumb. */
  land(finger: number, x: number, y: number, cx: number, cy: number, radius: number): void {
    this.finger = finger;
    this.cx = cx;
    this.cy = cy;
    this.radius = radius;
    this.fromX = x;
    this.fromY = y;
    this.went = 0;
    this.x = this.y = 0;
    this.loud = false;
    this.since = -1;
  }

  shift(x: number, y: number): void {
    this.went = Math.max(this.went, length(x - this.fromX, y - this.fromY));
    // Nothing starts by itself: the way between thumb and middle counts only as the thumb begins to move.
    const k = Math.max(0, 1 - this.went / STICK.settle);
    const dx = x - this.cx - (this.fromX - this.cx) * k;
    const dy = y - this.cy - (this.fromY - this.cy) * k;
    const l = Math.max(length(dx, dy), this.radius);
    this.x = dx / l;
    this.y = dy / l;
  }

  /** Lets time pass. True at the moment the push becomes loud. */
  tick(now: number): boolean {
    if (this.finger < 0) return false;
    const push = length(this.x, this.y);
    if (this.loud) {
      if (push < STICK.back) {
        this.loud = false;
        this.since = -1;
      }
      return false;
    }
    if (push < STICK.quiet) {
      this.since = -1;
      return false;
    }
    if (this.since < 0) this.since = now;
    if (now - this.since < this.wait) return false;
    this.loud = true;
    return true;
  }

  /** The thumb comes up. True when it went beyond the ring too quickly to count: a flick. */
  lift(): boolean {
    const flick = !this.loud && length(this.x, this.y) >= STICK.quiet;
    this.finger = -1;
    this.x = this.y = 0;
    this.loud = false;
    this.since = -1;
    return flick;
  }
}

/** Speed for a push of the left stick, 0..1: full walking speed is reached well inside the quiet part. */
export function walkSpeed(push: number): number {
  if (push < STICK.deadMove) return 0;
  const k = Math.min(1, (push - STICK.deadMove) / (STICK.walk - STICK.deadMove));
  return STICK.creep + (1 - STICK.creep) * k;
}
