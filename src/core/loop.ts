export interface LoopHooks {
  /** One fixed simulation step. */
  step(): void;
  /** Draw; alpha in [0, 1) is how far we are between the last two steps. */
  draw(alpha: number, frameMs: number): void;
}

export const STEP_MS = 1000 / 60;
const MAX_CATCH_UP = 5;

/** Fixed 60 Hz simulation with interpolated drawing. A returning tab catches up five steps at most. */
export class Loop {
  /** 0 pauses the simulation; accessibility allows 0.7 to 1, sleeping uses 4. */
  speed = 1;
  running = false;
  private acc = 0;
  private last = 0;
  private freeze = 0;
  private raf = 0;
  private readonly hooks: LoopHooks;

  constructor(hooks: LoopHooks) {
    this.hooks = hooks;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Hit-stop: hold the simulation for a moment in real time. A newer, longer stop wins. */
  hold(ms: number): void {
    if (ms > this.freeze) this.freeze = ms;
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const ms = Math.min(250, Math.max(0, now - this.last));
    this.last = now;
    this.advance(ms);
  };

  /** Exposed for tests: feeds real time in, runs steps and one draw. */
  advance(ms: number): void {
    let left = ms;
    if (this.freeze > 0) {
      const used = Math.min(this.freeze, left);
      this.freeze -= used;
      left -= used;
    }
    this.acc += left * this.speed;
    const cap = Math.max(MAX_CATCH_UP, Math.ceil(this.speed * 2)) * STEP_MS;
    if (this.acc > cap) this.acc = cap;
    while (this.acc >= STEP_MS) {
      this.acc -= STEP_MS;
      this.hooks.step();
    }
    this.hooks.draw(this.acc / STEP_MS, ms);
  }
}
