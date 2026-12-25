import { NEEDS } from '../../data/player.ts';
import { isAfraid, isCold, maxHealth, maxStamina } from '../../sim/fitness.ts';
import type { IconId } from '../../ui/icons/index.ts';
import { fill, type Surface } from '../font.ts';
import { drawArt, drawIcon, type ArtId } from './art.ts';
import type { Box } from './edges.ts';
import type { HudView } from './hud.ts';
import { gauge, INK } from './ink.ts';

/** The bars in the lower left corner: where they begin, how long they are, and how short large letters make them. */
export const BARS = { x: 12, sign: 10, long: 70, piled: 58, least: 42, gap: 3 } as const;
/** Room for one sign of need. */
const SIGN = 14;

/**
 * Health and breath, and the needs that have become urgent. `piled` they stand under the clock, which ends at `below`,
 * else in the lower left corner beside the quick slots, which begin at `slots`. Returns the room they take.
 */
export function drawBars(s: Surface, v: HudView, below: number, piled: boolean, slots: number): Box {
  const g = v.sim.s;
  const { player: p } = g;
  const x = BARS.x + v.inset.left;
  const from = x + BARS.sign;
  const w = piled ? BARS.piled : Math.min(BARS.long, slots - BARS.gap - from);
  const y = piled ? below + 2 : s.h - 29 - v.inset.bottom;
  const step = piled ? 9 : 11;
  drawArt(s, 'heart', x, y - 1);
  gauge(s, from, y, w, 5, p.hp / maxHealth(g), INK.hp, INK.hpTop);
  drawArt(s, 'bolt', x, y + step - 1);
  gauge(s, from, y + step, w, 5, p.stamina / maxStamina(g), INK.stamina, INK.staminaTop);
  const list: { icon?: IconId; art?: ArtId; level: number }[] = [];
  const need = (icon: IconId, value: number): void => {
    if (value <= NEEDS.warnAt) list.push({ icon, level: value <= 0 ? 3 : value <= NEEDS.badAt ? 2 : 1 });
  };
  need('drop', p.water);
  need('bread', p.food);
  need('sleep', p.sleep);
  if (p.infection >= NEEDS.biteInfection)
    list.push({ art: 'germ', level: p.infection > 70 ? 3 : p.infection > NEEDS.infectionRunsAt ? 2 : 1 });
  if (p.bleed > 0) list.push({ art: 'blood', level: 3 });
  if (isCold(g)) list.push({ icon: 'snow', level: 2 });
  if (isAfraid(g)) list.push({ art: 'eye', level: 2 });
  // An upright phone has its goal below the bars. There the signs stand beside them, as far as the buttons leave room.
  const upright = s.h > s.w;
  const dots = upright ? 12 : 15;
  const beside = { x: from + w + 6, y: y - 1 };
  const row = { x, y: piled ? y + step + 9 : y - 22 };
  const shut = (v.bow ?? []).filter(b => b[1] < beside.y + dots + 2 && b[3] > beside.y).map(b => b[0]);
  const end = Math.min(s.w, ...shut) - SIGN;
  let at = upright ? { ...beside } : { ...row };
  let right = from + w + 2;
  for (const q of list) {
    if (at.y === beside.y && at.x > end) at = { ...row };
    const wide = q.icon ? drawIcon(s, q.icon, at.x, at.y) : drawArt(s, q.art!, at.x, at.y + (upright ? 1 : 2));
    // Dots under the picture say how bad it is.
    for (let k = 0; k < 3; k++) {
      const color = k < q.level ? (q.level === 1 ? INK.text : INK.red) : INK.line;
      fill(s, at.x + (wide >> 1) - 4 + k * 3, at.y + dots, 2, 2, color);
    }
    at.x += Math.max(SIGN - 2, wide) + (upright ? 3 : 5);
    right = Math.max(right, at.x);
  }
  if (!piled) return [0, list.length === 0 ? y - 2 : row.y - 1, right, s.h];
  return [0, y - 2, right, at.y === beside.y ? y + step + 6 : at.y + (list.length > 0 ? dots + 3 : 0)];
}
