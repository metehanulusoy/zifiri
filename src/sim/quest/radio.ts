import { hash2 } from '../../core/rng.ts';
import { DAY } from '../../data/game.ts';
import { SKY } from '../../data/weather.ts';
import { Ev } from '../bus.ts';
import { distance2, isHome, midX, midY } from '../economy/places.ts';
import { callText } from '../happenings/people.ts';
import { acting, entry, Stage } from '../happenings/plan.ts';
import { regionName } from '../happenings/place.ts';
import { withinReach } from '../interact.ts';
import { say } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import { weatherOf } from '../sky.ts';
import type { Dialog, GameState, Structure } from '../state.ts';

/** Lines for the days after the tenth and for a repaired tower. */
const MORE = 6;

/** The radio of the base, the one with power first. */
function radioOf(s: GameState): Structure | null {
  let any: Structure | null = null;
  for (const st of s.structures) {
    if (st?.kind !== 'radio' || !isHome(s, st)) continue;
    if (st.powered) return st;
    any ??= st;
  }
  return any;
}

/** Text key of today's news. */
function newsOf(s: GameState): string {
  const { day, story } = s;
  // The coast asks for the tower on day 4; once it works they talk about the bridge instead.
  if (day === 4 && story.flags.tower) return 'event.radio.more.1';
  // Day 8 tells of the snow in the town. The endless mode does not promise it, so there it may be untrue.
  const untrue = day === SKY.snowFrom && weatherOf(s, day) !== 'snow';
  if (!untrue && day <= DAY.storyDays && (s.mode !== 'endless' || day < DAY.storyDays))
    return `event.radio.day.${day}`;
  return `event.radio.more.${hash2(day, 41, s.seed) % MORE}`;
}

/** The call that is on the air right now, if there is one. */
function callOf(sim: Sim): Record<string, string> {
  const e = acting(sim.s, 'call') ?? entry(sim.s, 'call');
  if (!e || (e.state !== Stage.Told && e.state !== Stage.Acting)) return {};
  return { call: callText(sim, e), region: regionName(sim, e.x, e.y) };
}

/** News, tomorrow's weather and calls for help. */
export function listen(sim: Sim): void {
  const { s } = sim;
  if (s.dialog || s.player.mode === 'dead') return;
  const st = radioOf(s);
  if (!st?.powered) {
    say(sim, st ? 'event.radio.off' : 'event.radio.none');
    return;
  }
  const data: Dialog['data'] = { day: newsOf(s), sky: s.sky.tomorrow, ...callOf(sim) };
  s.dialog = { kind: 'radio', id: st.id, options: 1, data };
  s.story.flags.heard = s.day;
  sim.bus.emit(Ev.Radio, midX(st), midY(st));
}

export const radioDeed: Deed = {
  kind: 'listen',
  find(sim, _x, _y, reach) {
    const { s } = sim;
    const st = radioOf(s);
    if (!st || distance2(s, st) > reach * reach || !withinReach(sim, midX(st), midY(st), reach)) return null;
    return {
      kind: 'listen',
      id: st.id,
      x: midX(st),
      y: midY(st),
      label: st.powered ? 'event.do.listen' : 'event.do.listenOff',
      arg: '',
      hold: 0,
      rank: 2,
    };
  },
  done: listen,
};
