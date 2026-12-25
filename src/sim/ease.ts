import { clamp } from '../core/dmath.ts';
import { DIFFICULTY, HARM } from '../data/game.ts';
import type { System } from './sim.ts';
import type { GameState } from './state.ts';

/** With a single life the first choice stands, and the town of the day is the same for everybody. */
export const canEase = (s: GameState): boolean => !s.oneLife && s.mode !== 'daily';

/** Makes the running game easier or harder. It closes nothing: no achievement asks how hard the game was. */
export const ease: System = {
  name: 'ease',
  commands: {
    ease({ s }, { difficulty, harm }) {
      if (!canEase(s)) return;
      if (Object.hasOwn(DIFFICULTY, difficulty)) s.difficulty = difficulty;
      if (Number.isFinite(harm)) s.harm = clamp(Math.round(harm * HARM.parts) / HARM.parts, HARM.least, 1);
    },
  },
};
