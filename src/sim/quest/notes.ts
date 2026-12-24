import { Ev } from '../bus.ts';
import { digitOn } from '../happenings/safe.ts';
import { spotsOf } from '../happenings/place.ts';
import { withinReach } from '../interact.ts';
import { tally } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';

/** Papers on a table are read from a little further away than things are picked up. */
const REACH = 32;

/** A sheet nobody has read yet. Reading it opens the page and keeps it in the notebook. */
export const noteDeed: Deed = {
  kind: 'note',
  find(sim, x, y) {
    const { story } = sim.s;
    const spots = spotsOf(sim.world, 'note');
    let best = -1;
    let score = REACH * REACH;
    for (let i = 0; i < spots.length; i++) {
      const q = spots[i];
      const d2 = (q.x - x) * (q.x - x) + (q.y - y) * (q.y - y);
      if (d2 >= score || story.notes.includes(q.n) || !withinReach(sim, q.x, q.y, REACH)) continue;
      score = d2;
      best = i;
    }
    if (best < 0) return null;
    const { x: nx, y: ny, n } = spots[best];
    return { kind: 'note', id: n, x: nx, y: ny, label: 'event.do.note', arg: '', hold: 0, rank: 1 };
  },
  done(sim, id) {
    readNote(sim, id);
  },
};

export function readNote(sim: Sim, n: number): void {
  const { s } = sim;
  if (s.dialog || s.story.notes.includes(n)) return;
  s.story.notes.push(n);
  tally(sim, 'notes');
  const digit = digitOn(s, n);
  s.dialog = { kind: 'note', id: n, options: 1, data: digit < 0 ? {} : { digit } };
  sim.bus.emit(Ev.Note, s.player.x, s.player.y, n);
}
