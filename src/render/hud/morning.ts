import { t } from '../../i18n/index.ts';
import { DT } from '../../sim/time.ts';
import { FELL, WON } from '../../sim/waves.ts';
import { drawText, textWidth, type Surface } from '../font.ts';
import type { Box } from './edges.ts';
import type { HudView } from './hud.ts';
import { INK, veil } from './ink.ts';
import { touch } from './places.ts';

/** Seconds after dawn in which nothing else is asked of the player. */
const SHOWS = 7;
/** Below the day, the clock and the buttons in the corner. */
const TOP = 46;
/** How dark the plate behind the words is, 0 to 255. */
const PLATE = 150;

/** The night is over and the player is alive: that is worth a line of its own before the next goal comes. */
export function drawMorning(s: Surface, v: HudView): Box | null {
  const g = v.sim.s;
  const night = g.story.flags[WON] ?? 0;
  const { mode } = g.player;
  if (night === 0 || night !== g.day - 1 || g.t * DT > SHOWS || mode === 'dead' || mode === 'sleep') return null;
  const title = t(night === 1 ? 'hud.morning.first' : 'hud.morning', { n: night });
  const line = t('hud.fell', { n: g.story.flags[FELL] ?? 0 });
  const y = Math.max(TOP + v.inset.top, v.corner.h + 6);
  const plate = (k: number): Box => {
    const w = Math.max(textWidth(title, k), textWidth(line)) + 16;
    const x = (s.w - w) >> 1;
    return [x, y, x + w, y + 9 * k + 20];
  };
  // Large letters are for joy. Where a button would lie over them, small ones tell it better.
  const large = plate(2);
  const big = large[0] >= 4 && !v.bow?.some(b => touch(large, b)) ? 2 : 1;
  const box = plate(big);
  veil(s, box[0], y, box[2] - box[0], box[3] - y, INK.dark, PLATE);
  drawText(s, title, (s.w - textWidth(title, big)) >> 1, y + 6, INK.gold, big, INK.dark);
  drawText(s, line, (s.w - textWidth(line)) >> 1, y + 10 + 8 * big, INK.text, 1, INK.dark);
  return box;
}
