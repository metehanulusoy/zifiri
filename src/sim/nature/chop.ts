import { datan2, dcos, dsin, PI } from '../../core/dmath.ts';
import { CHOP, CHOP_KINDS, CHOPS, type ChopKind } from '../../data/nature.ts';
import { NOISE } from '../../data/player.ts';
import { SKILLS } from '../../data/skills.ts';
import { WEAPONS, type MeleeDef } from '../../data/weapons.ts';
import { ZOMBIE_KINDS, ZOMBIES } from '../../data/zombies.ts';
import { sees } from '../../world/cast.ts';
import { EDGE_BLOCKS } from '../../world/grid.ts';
import { heldWeapon, wear } from '../arms.ts';
import { hasSkill, makeStack } from '../bag.ts';
import { Ev, HitKind } from '../bus.ts';
import { isFree } from '../collide.ts';
import { layDown } from '../economy/drops.ts';
import { fitBonus } from '../fitness.ts';
import { editWorld, Layer, Who } from '../gridmap.ts';
import { By, hurtZombie } from '../hurt.ts';
import { From, makeNoise } from '../noise.ts';
import { spend } from '../player.ts';
import { openLine } from '../reach.ts';
import { tally } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import type { Stack } from '../state.ts';
import { DT } from '../time.ts';
import { bestProp, hand, watchHands } from './hand.ts';

const AXE = WEAPONS.axe as MeleeDef;

/** A half-cut tree keeps its notch until somebody starts on another one; loading a save closes it. */
interface Work {
  prop: number;
  done: number;
  /** Seconds per blow of the job at hand. */
  blow: number;
  swinging: boolean;
}
const works = new WeakMap<Sim, Work>();

function workOf(sim: Sim): Work {
  let w = works.get(sim);
  if (!w) works.set(sim, (w = { prop: -1, done: 0, blow: CHOP.blow, swinging: false }));
  return w;
}

const axeOf = (sim: Sim): Stack | null => {
  const held = heldWeapon(sim.s.player);
  return held?.id === 'axe' ? held : null;
};

/** Blows a thing can take, 0 when the axe has no business there. Lying wood is searched by hand first. */
function blowsFor(sim: Sim, prop: number): number {
  const def = (CHOPS as Partial<Record<string, (typeof CHOPS)[ChopKind]>>)[sim.world.props[prop].kind];
  if (!def) return 0;
  if (def.falls || sim.world.props[prop].kind === 'tornPine') return def.blows;
  const box = sim.s.boxes.get(prop);
  return box && box.day > 0 && box.items.every(q => !q) ? def.blows : 0;
}

/** One blow lands. Returns false when the breath is gone and the arms sink. */
function strike(sim: Sim, prop: number): boolean {
  const { s, world, bus } = sim;
  const w = workOf(sim);
  const { x, y, kind } = world.props[prop];
  if (w.prop !== prop) {
    w.prop = prop;
    w.done = 0;
  }
  w.done++;
  const angle = datan2(y - s.player.y, x - s.player.x);
  bus.emit(Ev.Chop, x, y, 0, angle, prop, CHOP_KINDS.indexOf(kind as ChopKind));
  makeNoise(sim, x, y, NOISE.chop, From.Work);
  const axe = axeOf(sim);
  if (axe) wear(sim, axe, AXE.wear);
  return spend(sim, AXE.stamina * CHOP.breath);
}

/** Lays wood down in a few heaps along a line, but never where nobody can fetch it. */
function spread(sim: Sim, x: number, y: number, angle: number, wood: number): void {
  const c = dcos(angle);
  const d = dsin(angle);
  const step = (CHOP.reach - CHOP.first) / (CHOP.heaps - 1);
  let left = wood;
  for (let k = 0; k < CHOP.heaps; k++) {
    const n = Math.ceil(left / (CHOP.heaps - k));
    if (n <= 0) return;
    left -= n;
    let far = CHOP.first + step * k;
    while (far > 0 && !reachable(sim, x, y, x + c * far, y + d * far)) far -= 6;
    far = Math.max(0, far);
    layDown(sim, x + c * far, y + d * far, makeStack('wood', n));
  }
}

const reachable = (sim: Sim, x0: number, y0: number, x: number, y: number): boolean =>
  isFree(sim, x, y, 4, Who.Friend) && sees(sim.world, x0, y0, x, y, EDGE_BLOCKS);

/** Away from the one who cuts, or as near to that as there is room. */
function wayToFall(sim: Sim, x: number, y: number): number {
  const { player: p } = sim.s;
  const away = datan2(y - p.y, x - p.x);
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
    const c = dcos(away + turn);
    const d = dsin(away + turn);
    if (openLine(sim, x + c * 6, y + d * 6, x + c * CHOP.reach, y + d * CHOP.reach, Who.Friend, 3))
      return away + turn;
  }
  return away;
}

/** The last blow. A tree is on its way down for a moment; the flags carry it across a save. */
function fell(sim: Sim, prop: number): void {
  const { s, world, bus } = sim;
  const { x, y, rot } = world.props[prop];
  const kind = world.props[prop].kind as ChopKind;
  const def = CHOPS[kind];
  const wood = sim.rng.loot.between(def.wood[0], def.wood[1]);
  workOf(sim).prop = -1;
  tally(sim, 'chopped');
  editWorld(sim, Layer.Prop, prop, def.stump ? 2 : 1);
  if (!def.falls) {
    spread(sim, x, y, (rot * PI) / 2, wood);
    return;
  }
  land(sim);
  const { flags } = s.story;
  flags.fellX = x;
  flags.fellY = y;
  flags.fellAngle = wayToFall(sim, x, y);
  flags.fellWood = wood;
  flags.fellT = CHOP.fall;
  bus.emit(Ev.Chop, x, y, 1, flags.fellAngle, prop, CHOP_KINDS.indexOf(kind));
}

/** The tree hits the ground: wood, noise, and bad luck for whoever stood there. */
function land(sim: Sim): void {
  const { flags } = sim.s.story;
  const { fellX: x, fellY: y, fellAngle: angle, fellWood: wood } = flags;
  if (!wood) return;
  delete flags.fellX;
  delete flags.fellY;
  delete flags.fellAngle;
  delete flags.fellWood;
  delete flags.fellT;
  const c = dcos(angle);
  const d = dsin(angle);
  const { zombies: z } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const dx = z.x[i] - x;
    const dy = z.y[i] - y;
    const along = dx * c + dy * d;
    const wide = CHOP.wide + ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].radius;
    if (along > 0 && along < CHOP.reach + 4 && Math.abs(dy * c - dx * d) < wide)
      hurtZombie(sim, i, CHOP.damage, HitKind.Blow, angle, 60, By.Player);
  }
  makeNoise(sim, x + (c * CHOP.reach) / 2, y + (d * CHOP.reach) / 2, CHOP.noise, From.Work);
  spread(sim, x, y, angle, wood);
}

/** Lets a cut tree come down and the arm rest after the work. */
export function stepChop(sim: Sim): void {
  const { s } = sim;
  const { flags } = s.story;
  if (flags.fellT !== undefined) {
    flags.fellT -= DT;
    if (flags.fellT <= 0) land(sim);
  }
  const w = workOf(sim);
  if (!w.swinging || s.player.action?.kind === 'deed:chop') return;
  w.swinging = false;
  // Otherwise the next free tick would carry the swing on as a real blow.
  s.player.swing = 1;
}

export const chop: Deed = {
  kind: 'chop',
  find(sim, x, y) {
    if (!axeOf(sim)) return null;
    const i = bestProp(sim, x, y, CHOP.near, prop => blowsFor(sim, prop) > 0);
    if (i < 0) return null;
    const { s } = sim;
    const w = workOf(sim);
    const left = blowsFor(sim, i) - (w.prop === i ? w.done : 0);
    w.blow = CHOP.blow / (fitBonus(s) * (hasSkill(s, 'quickHands') ? SKILLS.quickHands.value : 1));
    const stands = CHOPS[sim.world.props[i].kind as ChopKind].falls;
    return {
      kind: 'chop',
      id: i,
      x: hand.x,
      y: hand.y,
      label: stands ? 'act.chop' : 'act.chopLogs',
      arg: '',
      hold: (left - 1 + CHOP.lands) * w.blow,
      rank: 6,
    };
  },
  during(sim, id) {
    const { player: p } = sim.s;
    const w = workOf(sim);
    if (!axeOf(sim)) return false;
    watchHands(sim);
    const { t, total } = p.action!;
    const landed = (at: number): number => Math.floor(at / w.blow - CHOP.lands + 1);
    w.swinging = true;
    p.swing = Math.min(0.999, (t / w.blow) % 1);
    return t + DT >= total - DT / 2 || landed(t + DT) === landed(t) || strike(sim, id);
  },
  done(sim, id) {
    if (!axeOf(sim)) return;
    strike(sim, id);
    fell(sim, id);
  },
};
