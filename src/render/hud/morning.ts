import { t } from '../../i18n/index.ts';
import { DT } from '../../sim/time.ts';
import { FELL, WON } from '../../sim/waves.ts';
import { drawText, textWidth, type Surface } from '../font.ts';
import type { Box } from './edges.ts';
import type { HudView } from './hud.ts';
import { INK, veil } from './ink.ts';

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
  const big = textWidth(title, 2) + 24 <= s.w ? 2 : 1;
  const wide = Math.max(textWidth(title, big), textWidth(line)) + 16;
  const tall = 9 * big + 20;
  const x = (s.w - wide) >> 1;
  const y = Math.max(TOP + v.inset.top, v.corner.h + 6);
  veil(s, x, y, wide, tall, INK.dark, PLATE);
  drawText(s, title, (s.w - textWidth(title, big)) >> 1, y + 6, INK.gold, big, INK.dark);
  drawText(s, line, (s.w - textWidth(line)) >> 1, y + 10 + 8 * big, INK.text, 1, INK.dark);
  return [x, y, x + wide, y + tall];
}
