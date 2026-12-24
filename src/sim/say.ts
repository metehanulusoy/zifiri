import { Ev } from './bus.ts';
import type { Sim } from './sim.ts';

const KEEP = 60;

/** Leaves a line for the player. Only a text key and values, never finished text. */
export function say(sim: Sim, key: string, args: Record<string, string | number> = {}): void {
  const { s } = sim;
  s.news.push({ key, args, day: s.day, t: s.t });
  if (s.news.length > KEEP) s.news.splice(0, s.news.length - KEEP);
  sim.bus.emit(Ev.News, s.player.x, s.player.y, s.news.length - 1);
}

/** Counts something for the report and the achievements. */
export function tally(sim: Sim, name: string, by = 1): number {
  const { stats } = sim.s.player;
  return (stats[name] = (stats[name] ?? 0) + by);
}
