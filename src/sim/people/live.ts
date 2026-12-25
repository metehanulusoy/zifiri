import { PACE, WATCH } from '../../data/who.ts';
import type { Sim } from '../sim.ts';
import type { Person } from '../state.ts';
import { isNight } from '../time.ts';
import { flee, hitOut, stepOut } from './danger.ts';
import { errand, leave, outside } from './errand.ts';
import { aimAndFire, guard, isWatch } from './guard.ts';
import { backRoom, idle, isAstray, rest, spotAt } from './home.ts';
import { craft, repair } from './labour.ts';
import type { Hearth, Mind } from './mind.ts';
import { Bite, isAtHome, isFit, LEAVING } from './roster.ts';
import { paceOf, passThrough, putAt, walkTo } from './walk.ts';

/** The base has moved and somebody was left behind: he comes after it with his bundle. */
function comeAfter(sim: Sim, h: Hearth, p: Person, m: Mind): void {
  const { base, player } = sim.s;
  const spot = spotAt(h, p.id * 7) ?? base;
  m.doing = 'stand';
  m.errand = false;
  m.behind = !isAtHome(sim, p.x, p.y);
  if (isAstray(sim, p) && (p.x - player.x) ** 2 + (p.y - player.y) ** 2 > PACE.leave ** 2) {
    // Nobody saw him walk, so he is almost there already.
    const at = outside(sim, p.x, p.y) ?? spot;
    putAt(p, m, at.x, at.y);
  } else walkTo(sim, h, p, m, spot.x, spot.y, paceOf(p, true), 8);
}

/** What somebody who lives in the base does right now. The first thing that applies wins. */
export function live(sim: Sim, h: Hearth, p: Person, m: Mind): void {
  const { s } = sim;
  const fit = isFit(p);
  const watch = fit && p.job === 'guard';
  m.asleep = false;
  hitOut(sim, p, m);
  if (passThrough(sim, h, p, m)) return;
  // Once they are in the house, those on guard fight by day as well.
  const armed = watch && (isWatch(s) || h.raid.length > 0);
  if (!armed) m.post = -1;
  if (p.region === LEAVING) leave(sim, h, p, m);
  else if (p.bite === Bite.Shut) backRoom(sim, h, p, m, paceOf(p, false));
  else if (errand(sim, h, p, m)) return;
  else if (m.behind || isAstray(sim, p)) comeAfter(sim, h, p, m);
  else if (armed) guard(sim, h, p, m);
  else if (watch && aimAndFire(sim, h, p, m)) {
    flee(sim, h, p, m, paceOf(p, true), WATCH.keep, 0);
    m.doing = 'guard';
  } else if (flee(sim, h, p, m, paceOf(p, true), h.raid.length > 0 ? PACE.safe : PACE.flee)) return;
  else if (stepOut(sim, p, m)) return;
  else if (fit && p.job === 'repair' && repair(sim, h, p, m)) return;
  else if (fit && p.job === 'craft' && craft(sim, h, p, m)) return;
  else if (isNight(s) || p.hurt) rest(sim, h, p, m, paceOf(p, false));
  else idle(sim, h, p, m, paceOf(p, false));
}
