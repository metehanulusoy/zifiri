/** Reads the game four times a second and tells the conductor what fits. */
import type { GameState } from '../sim/state.ts';
import { isFinal, isNight, isRed } from '../sim/time.ts';
import { MoodKeeper, type Mood, type Signals } from './mood.ts';
import type { Stage } from './stage.ts';

const EVERY = 0.25;
/** The fanfare of a won night first, then so many seconds for the morning song and the breath after it. */
const FANFARE = 4.4;
export const SONG = 36;
/** A wave is over for the ear when only stragglers are left of it. */
const STRAGGLERS = 4;

const signals: Signals = {
  tension: 0,
  phase: 0,
  night: false,
  warned: false,
  running: false,
  calm: false,
};

function read(s: GameState): Signals {
  const { night, director } = s;
  let started = false;
  for (const w of night.waves) if (w.state === 2) started = true;
  signals.tension = director.tension;
  signals.phase = director.phase;
  signals.night = isNight(s);
  signals.warned = night.warned > 0 && !night.calm;
  signals.running = started && night.left > STRAGGLERS;
  signals.calm = night.calm;
  return signals;
}

/** How hard the drums push: 1 to 3. */
function heatOf(s: GameState): number {
  if (isNight(s) && (isRed(s.day) || isFinal(s))) return 3;
  return s.night.warned > 1 || s.director.tension > 88 ? 2 : 1;
}

export class Scene {
  private readonly keeper = new MoodKeeper();
  private due = 0;
  private song = Infinity;

  get mood(): Mood {
    return this.keeper.now;
  }

  reset(): void {
    this.keeper.reset();
    this.due = 0;
    this.song = Infinity;
  }

  /** The night is won: everything ends, a breath, and then the reeds. */
  morning(clock: number): void {
    this.song = clock + FANFARE;
  }

  frame(st: Stage): void {
    if (st.clock < this.due) return;
    this.due = st.clock + EVERY;
    const { s } = st.sim;
    if (this.song < Infinity) {
      if (st.clock >= this.song) {
        this.song = Infinity;
        this.keeper.dawn(SONG);
      } else st.music.set(null);
    }
    if (this.song === Infinity) {
      const mood = this.keeper.step(read(s), EVERY);
      st.music.set(mood, heatOf(s), isRed(s.day) || signals.night);
    }
    st.music.tick();
  }
}
