/** So many flashes in so many seconds and no more: beyond that, flickering light can bring on a seizure. */
const MOST = 3;
const WINDOW = 1.05;
/** What flares up this close to another one is the same flash for the eye. */
const TOGETHER = 0.02;

/**
 * Counts everything in the picture that lights up all of a sudden: shots, blasts, lightning, dying lamps. Each of
 * them asks here first, and whoever is refused glows softly instead or stays as it was.
 */
export class Flares {
  /** The player's setting. Without it nothing flashes at all. */
  on = true;
  /** Seconds since the last flashes began, the latest first. */
  private readonly ages = new Array<number>(MOST).fill(WINDOW);
  /** Lights that go on and off by themselves and are on right now, with the answer they were given. */
  private readonly blinks = new Map<number, boolean>();

  step(dt: number): void {
    for (let k = 0; k < MOST; k++) this.ages[k] += dt;
  }

  /** May a light flare up now? `rest` is how many seconds it keeps away from the last one. */
  ask(rest = 0): boolean {
    const { ages } = this;
    if (!this.on) return false;
    if (ages[0] < TOGETHER) return true;
    if (ages[0] < rest || ages[MOST - 1] < WINDOW) return false;
    ages.pop();
    ages.unshift(0);
    return true;
  }

  /** Asks once each time a light goes on by itself, and keeps to the answer until it is off again. */
  blink(id: number, on: boolean): boolean {
    const { blinks } = this;
    if (!on) {
      blinks.delete(id);
      return false;
    }
    let ok = blinks.get(id);
    if (ok === undefined) blinks.set(id, (ok = this.ask()));
    return ok;
  }
}
