import { AIM } from '../data/weapons.ts';
import { NEEDS, PLAYER } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { WEATHER } from '../data/weather.ts';
import { BAG } from '../data/items.ts';
import { hasSkill, isHeavy } from './bag.ts';
import type { GameState, Stack } from './state.ts';

/** Small questions about the player's body that several systems ask. */

export function isFit(s: GameState): boolean {
  const { player: p } = s;
  return p.food > NEEDS.fitAt && p.water > NEEDS.fitAt && p.sleep > NEEDS.fitAt;
}

/** Well fed and rested people hit and repair a tenth faster. */
export function fitBonus(s: GameState): number {
  return isFit(s) ? NEEDS.fitBonus : 1;
}

export function isAfraid(s: GameState): boolean {
  return s.player.dark > NEEDS.fearAfter;
}

export function isCold(s: GameState): boolean {
  return s.player.wet > NEEDS.coldAt;
}

/** Room for breath. Gifts from spare skill choices count too. */
export function maxStamina(s: GameState): number {
  return PLAYER.stamina + (hasSkill(s, 'longWind') ? SKILLS.longWind.value : 0) + (s.player.gifts[1] ?? 0) * 5;
}

export function maxHealth(s: GameState): number {
  return PLAYER.hp + (s.player.gifts[0] ?? 0) * 5;
}

export function carryFactor(s: GameState): number {
  let f = isHeavy(s) ? BAG.heavySpeed : 1;
  if (s.player.carrying >= 0 && !hasSkill(s, 'strongBack')) f *= PLAYER.carrySpeed;
  return f;
}

/** A neglected weapon hits softer but never breaks in the middle of a fight. */
export function condition(stack: Stack | null): number {
  const q = stack?.q ?? 1;
  return q >= AIM.worn ? 1 : AIM.brokenDamage + (1 - AIM.brokenDamage) * (Math.max(0, q) / AIM.worn);
}

type Factor = 'sight' | 'noise' | 'zombies' | 'fire';

/** Weather effect right now; a change of weather blends in slowly. */
export function weather(s: GameState, what: Factor): number {
  const a = WEATHER[s.sky.now][what];
  return a + (WEATHER[s.sky.next][what] - a) * s.sky.blend;
}

export function isWetOut(s: GameState): boolean {
  return WEATHER[s.sky.blend > 0.5 ? s.sky.next : s.sky.now].wet;
}

export function isSnowing(s: GameState): boolean {
  return (s.sky.blend > 0.5 ? s.sky.next : s.sky.now) === 'snow';
}
