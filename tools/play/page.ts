import type { Game } from '../../src/app/app.ts';
import type { Loop } from '../../src/core/loop.ts';
import { makeHands, type Device } from './hands.ts';
import { Pilot } from './pilot.ts';

declare global {
  interface Window {
    zifiri?: Game;
  }
}

/** The parts of the game that the clock of the test hangs on. */
interface Inside {
  step(): void;
  draw(alpha: number, ms: number): void;
  readonly loop: Loop;
}

/** Puts somebody in front of the game who has one device and plays `speed` times as fast as a person. */
export function start(device: Device, speed: number): Pilot {
  const game = window.zifiri!;
  const inside = game as unknown as Inside;
  const pilot = new Pilot(game, makeHands(game, device));
  const { step, draw, loop } = inside;
  inside.step = () => {
    pilot.step();
    step.call(game);
  };
  inside.draw = (alpha, ms) => {
    pilot.frame();
    draw.call(game, alpha, ms);
  };
  // The game sets its clock after every step, and here that clock runs faster than it says.
  let pace = loop.speed;
  Object.defineProperty(loop, 'speed', { get: () => pace * speed, set: (v: number) => (pace = v) });
  return pilot;
}
