import { describe, expect, it } from 'vitest';
import type { Color } from '../../src/data/palette.ts';
import { WHO } from '../../src/data/who.ts';
import { PLAYER, SPECIAL_CLOTHES, SURVIVORS, WALKER_CLOTHES, ZOMBIES } from '../../src/render/models/looks.ts';
import { lookOf } from '../../src/ui/art/faces.ts';

/** Without his coat and with it, see render/actors/folk.ts. */
const HIS: readonly (Color | undefined)[] = [PLAYER.shirt, 'mustard'];

describe('clothes', () => {
  it('keep the colours of the player to himself, but for his own old body', () => {
    const worn = Object.entries(ZOMBIES).filter(([kind]) => kind !== 'old');
    for (const [kind, look] of worn) expect(HIS, kind).not.toContain(look.shirt);
    for (const { shirt } of WALKER_CLOTHES) expect(HIS).not.toContain(shirt);
    for (const [kind, list] of Object.entries(SPECIAL_CLOTHES))
      for (const { shirt } of list) if (shirt) expect(HIS, kind).not.toContain(shirt);
    expect(ZOMBIES.old.shirt).toBe(PLAYER.shirt);
  });

  it('fit the person: women do not wear the short hair of men, and nobody mistakes a headscarf for hair', () => {
    // Nurten, Serpil, Merve, Asiye, Zeynep, Hanife, Cemile, Sevim, Havva and Emine.
    const women = [0, 2, 3, 6, 8, 10, 12, 14, 16, 18];
    const hair = new Set<Color>(WHO.map((_, who) => lookOf(who).hair).concat('cream', 'sand', 'rose'));
    WHO.forEach((_, who) => {
      const { hairStyle, hat, beard } = lookOf(who);
      const long = ['bun', 'long', 'scarf'].includes(hairStyle);
      expect(long, `${who}`).toBe(women.includes(who));
      if (long) expect(beard, `${who}`).toBeUndefined();
      if (hairStyle === 'scarf') expect(hair.has(hat!), `${who}: ${hat}`).toBe(false);
    });
  });

  it('are the same in the picture and in the world', () => {
    WHO.forEach(({ role, look }, who) => expect(lookOf(who)).toBe(look ?? SURVIVORS[role]));
  });
});
