import { DAY } from '../data/game.ts';
import { By } from './hurt.ts';
import { Ev } from './bus.ts';
import { tally } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { GameState } from './state.ts';
import { dayLength, partOf } from './time.ts';

/** How much faster than normal the game may run: only asleep in bed. Whoever is awake lives every minute. */
export function timeScale(s: GameState): number {
  return s.player.mode === 'sleep' ? DAY.sleepSpeed : 1;
}

type Row = GameState['report'][number];

/** Writes the finished day into the report: totals so far minus what earlier days already hold. */
export function closeDay(s: GameState): void {
  const { stats } = s.player;
  const since = (name: string, field: keyof Row): number =>
    Math.round((stats[name] ?? 0) - s.report.reduce((sum, r) => sum + r[field], 0));
  s.report.push({
    day: s.day,
    kills: since('kills', 'kills'),
    damage: since('damage', 'damage'),
    built: since('built', 'built'),
    people: s.people.filter(p => p.state === 'base' || p.state === 'away').length,
    searched: since('searched', 'searched'),
  });
}

export const clock: System = {
  name: 'clock',
  step(sim: Sim) {
    const { s } = sim;
    const before = partOf(s.t);
    s.t++;
    if (s.t >= dayLength(s)) {
      closeDay(s);
      s.day++;
      s.t = 0;
    }
    const now = partOf(s.t);
    if (now !== before) sim.bus.emit(Ev.Phase, s.player.x, s.player.y, now, s.day);
  },
  on: {
    [Ev.Killed](sim, e) {
      tally(sim, 'allKills');
      if (sim.bus.c(e) === By.Player) tally(sim, 'kills');
    },
    [Ev.Hurt](sim, e) {
      tally(sim, 'damage', sim.bus.a(e));
    },
    [Ev.Built](sim) {
      tally(sim, 'built');
    },
    [Ev.SearchDone](sim) {
      tally(sim, 'searched');
    },
  },
};
