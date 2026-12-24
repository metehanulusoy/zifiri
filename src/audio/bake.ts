/** Turns the table into finished takes: trimmed, free of clicks, and with the gain that makes them fit the mix. */
import { Rng } from '../core/rng.ts';
import { def, SOUND_IDS, type SoundId } from './bank.ts';
import { db, fade, normalize, peakOf, svf, type Wave } from './dsp.ts';
import { loudness } from './loud.ts';

export interface Take {
  id: SoundId;
  take: number;
  sr: number;
  pcm: Wave;
  /** Linear gain that brings it to the loudness in the table. */
  gain: number;
}

/** Cuts the silent end off, rounds the edges, brings the peak to -1 dBFS. */
export function finish(raw: Wave, sr: number, loop: boolean): Wave {
  // A filter, not a subtraction: taking the mean away would lift the silent end off the zero line.
  const x = svf(raw, sr, 'hp', 24, 0.7, loop);
  if (loop) return normalize(x, -1);
  const floor = peakOf(x) * db(-60);
  let end = x.length - 1;
  while (end > 0 && Math.abs(x[end]) < floor) end--;
  const cut = x.slice(0, Math.min(x.length, end + Math.round(sr * 0.006)));
  fade(cut, sr, 0.0003, Math.min(0.02, cut.length / sr / 6));
  return normalize(cut, -1);
}

export function bakeTake(id: SoundId, take: number): Take {
  const d = def(id);
  const sr = d.khz * 1000;
  const pcm = finish(d.make(sr, new Rng(take, id), take), sr, d.loop);
  return { id, take, sr, pcm, gain: db(d.loud - loudness(pcm, sr, d.loop)) };
}

export interface Job {
  id: SoundId;
  take: number;
}

/**
 * Order of work: group by group, and inside a group the first take of every sound before the second
 * ones, so that everything can be heard early and variety grows while the game is already running.
 */
export function bakeOrder(): Job[] {
  const jobs: Job[] = [];
  for (const group of [0, 1, 2]) {
    const ids = SOUND_IDS.filter(id => def(id).group === group);
    const most = Math.max(...ids.map(id => def(id).takes));
    for (let take = 0; take < most; take++) for (const id of ids) if (take < def(id).takes) jobs.push({ id, take });
  }
  return jobs;
}
