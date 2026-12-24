import { TICKS } from '../../data/game.ts';
import { BASE_LEVELS, type StructureKind } from '../../data/structures.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Structure } from '../state.ts';
import { household, isHome } from './places.ts';
import { chestSize } from './works.ts';

/** One thing a base level asks for; `label` is a text key. */
export interface Need {
  label: string;
  have: number;
  want: number;
}

function standing(s: GameState, kind: StructureKind, ok: (st: Structure) => boolean = () => true): number {
  let n = 0;
  for (const st of s.structures) if (st?.kind === kind && ok(st) && isHome(s, st)) n++;
  return n;
}

const thing = (s: GameState, kind: StructureKind, want = 1): Need => ({
  label: `build.${kind}`,
  have: Math.min(want, standing(s, kind)),
  want,
});
const people = (s: GameState, want: number): Need => ({
  label: 'home.people',
  have: Math.min(want, household(s)),
  want,
});

/** What a level asks for beyond the one before. The generator has to run for once, a cold one lights nobody's way. */
export function needsFor(s: GameState, level: number): Need[] {
  switch (level) {
    case 2:
      return [
        {
          label: 'home.generator',
          have: Math.min(
            1,
            standing(s, 'generator', st => st.powered),
          ),
          want: 1,
        },
      ];
    case 3:
      return [thing(s, 'infirmary'), people(s, 3)];
    case 4:
      return [thing(s, 'steelWall'), thing(s, 'turret')];
    case 5:
      return [people(s, BASE_LEVELS.people), thing(s, 'garden', 2)];
    default:
      return [];
  }
}

/** The next level of the base and what is still missing for it, or null at the top. */
export function nextBaseLevel(s: GameState): { level: number; needs: Need[] } | null {
  const level = s.base.level + 1;
  return level > BASE_LEVELS.max ? null : { level, needs: needsFor(s, level) };
}

/** Chests grow with the base and never shrink again. */
export function growChests(s: GameState): void {
  const size = chestSize(s);
  for (const st of s.structures) if (st?.store && isHome(s, st)) while (st.store.length < size) st.store.push(null);
}

/** A base that has reached a level keeps it until it moves; losing a wall in the night is bad enough. */
export function watchLevel(sim: Sim): void {
  const { s } = sim;
  if (s.tick % TICKS !== 0) return;
  let next = nextBaseLevel(s);
  if (!next?.needs.every(q => q.have >= q.want)) return;
  while (next?.needs.every(q => q.have >= q.want)) {
    s.base.level = next.level;
    next = nextBaseLevel(s);
  }
  growChests(s);
  say(sim, 'say.baseLevel', { n: s.base.level });
}
