/** Budget for one picture, milliseconds. */
const BUDGET = { large: 9, small: 22 } as const;
const PATIENCE = 2;
const TRUST = 20;

/**
 * Lowers the quality when drawing has been too slow for two seconds and raises it again, once, when there
 * has been plenty of room for a long time.
 */
export class Governor {
  level: 0 | 1 | 2 = 0;
  private mean = 0;
  private slow = 0;
  private easy = 0;
  private raised = 0;
  private readonly budget: number;

  constructor(small: boolean) {
    this.budget = small ? BUDGET.small : BUDGET.large;
  }

  frame(drawMs: number, dt: number): void {
    this.mean += (drawMs - this.mean) * 0.08;
    this.slow = this.mean > this.budget ? this.slow + dt : 0;
    this.easy = this.mean < this.budget * 0.4 ? this.easy + dt : 0;
    if (this.slow > PATIENCE && this.level < 2) {
      this.level++;
      this.slow = 0;
      this.mean = this.budget * 0.7;
    } else if (this.easy > TRUST && this.level > 0 && this.raised < 2) {
      this.level--;
      this.raised++;
      this.easy = 0;
    }
  }

  get ms(): number {
    return this.mean;
  }
}
