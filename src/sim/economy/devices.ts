import { TAU } from '../../core/dmath.ts';
import { HOME } from '../../data/loot.ts';
import { LIGHTS } from '../../data/player.ts';
import { BUILD, POWER_ORDER, type StructureKind } from '../../data/structures.ts';
import { canPay, give, owned, pay, supplies, takeOwned } from '../bag.ts';
import { Ev } from '../bus.ts';
import { LAMP_KEY } from '../light.ts';
import { say } from '../say.ts';
import type { Deed, Sim, System } from '../sim.ts';
import type { Focus, GameState, Structure } from '../state.ts';
import { DT } from '../time.ts';
import { distance2, hasPower, isHome, midX, midY, reaches, structure } from './places.ts';
import { mindTorch } from './slots.ts';

/** A turning floodlight keeps its goal in `t`: this number plus the angle. */
export const TURNING = 10;

/** Lamps of the street line carry 1 while the line is switched on and 2 while it is off. */
export const LINE_ON = 1;
export const LINE_OFF = 2;

/** 0 without a street line, else LINE_ON or LINE_OFF. */
export function streetSwitch(s: GameState): number {
  for (const [key, value] of s.edits) if (key >= LAMP_KEY) return value;
  return 0;
}

function setLine(s: GameState, value: number): void {
  for (const key of [...s.edits.keys()]) {
    if (key < LAMP_KEY) continue;
    if (value === 0) s.edits.delete(key);
    else s.edits.set(key, value);
  }
}

/** The wires of the old home are of no use at the new one. */
export function cutLine(s: GameState): void {
  setLine(s, 0);
  s.base.street = false;
}

/** The nearest own structure of a kind within reach that fits, or null. */
export function nearest(
  sim: Sim,
  kind: StructureKind,
  reach: number,
  ok: (st: Structure) => boolean = () => true,
): Structure | null {
  let best: Structure | null = null;
  let score = reach * reach;
  for (const st of sim.s.structures) {
    if (st?.kind !== kind) continue;
    const d2 = distance2(sim.s, st);
    if (d2 > score || !ok(st) || !reaches(sim, st, reach)) continue;
    score = d2;
    best = st;
  }
  return best;
}

export const offer = (
  kind: string,
  st: Structure,
  label: string,
  hold: number,
  rank: number,
): Focus & { rank: number } => ({
  kind,
  id: st.id,
  x: midX(st),
  y: midY(st),
  label,
  arg: `@build.${st.kind}`,
  hold,
  rank,
});

const engine = (sim: Sim, reach: number): Structure | null =>
  nearest(sim, 'generator', reach, st => isHome(sim.s, st));

/** Whole pieces that still go in: cans, nails, wood or a torch. */
export function room(st: Structure): number {
  const c = cargo(st.kind);
  if (!c) return 0;
  const embers = c.worth > 1 ? st.t : 0;
  return Math.max(0, Math.floor((c.most - st.fuel - embers) / c.worth + (c.worth > 1 ? 0.35 : 1e-6)));
}

const fuse: Deed = {
  kind: 'fuse',
  find(sim, _x, _y, reach) {
    const st = sim.s.base.fuse ? engine(sim, reach) : null;
    return st && offer('fuse', st, 'do.fuse', owned(sim.s, 'fuse') > 0 ? HOME.spareFuse : BUILD.fuseTime, 0);
  },
  during: sim => sim.s.base.fuse,
  done(sim, id) {
    const { s } = sim;
    if (!s.base.fuse) return;
    takeOwned(s, 'fuse', 1);
    s.base.fuse = false;
    const st = structure(s, id);
    if (st) sim.bus.emit(Ev.LightSwitch, midX(st), midY(st), 1);
    say(sim, 'say.fuseFixed');
  },
};

export function feedOne(sim: Sim, id: number): void {
  const st = structure(sim.s, id);
  if (st && fill(sim, st, 1) > 0) sim.bus.emit(Ev.Repairing, midX(st), midY(st));
}

/** Holding the key puts in one piece after another, letting go stops in between. The last one goes in with `done`. */
export function feeding(sim: Sim, id: number): boolean {
  const { t, total } = sim.s.player.action!;
  const next = t + DT;
  if (Math.floor(next / HOME.pour) > Math.floor(t / HOME.pour) && next < total - DT) feedOne(sim, id);
  return true;
}

const refuel: Deed = {
  kind: 'refuel',
  find(sim, _x, _y, reach) {
    const st = engine(sim, reach);
    if (!st) return null;
    const cans = Math.min(room(st), owned(sim.s, 'fuel'));
    return cans < 1 ? null : offer('refuel', st, 'do.refuel', cans * HOME.pour, st.fuel < HOME.lowFuel ? 1 : 3);
  },
  during: feeding,
  done: feedOne,
};

const starter: Deed = {
  kind: 'starter',
  find(sim, _x, _y, reach) {
    const st = engine(sim, reach);
    return st && offer('starter', st, st.on ? 'do.stop' : 'do.start', 0, st.on ? 4 : 2);
  },
  done(sim, id) {
    const st = structure(sim.s, id);
    if (!st) return;
    if (!st.on && st.fuel <= 0) {
      say(sim, 'why.noFuel');
      return;
    }
    flip(sim, st);
  },
};

const lamp: Deed = {
  kind: 'lamp',
  find(sim, _x, _y, reach) {
    const st = nearest(sim, 'projector', reach);
    return st && offer('lamp', st, 'do.aim', 0, 3);
  },
  done(sim, id) {
    aim(sim, structure(sim.s, id), sim.s.player.angle);
  },
};

const nails: Deed = {
  kind: 'nails',
  find(sim, _x, _y, reach) {
    if (owned(sim.s, 'nails') === 0) return null;
    const st = nearest(sim, 'turret', reach, q => q.fuel <= BUILD.turretNails - 10);
    return st && offer('nails', st, 'do.nails', HOME.load, st.fuel < 20 ? 1 : 3);
  },
  done(sim, id) {
    fill(sim, structure(sim.s, id), BUILD.turretNails);
  },
};

export const deviceDeeds: Deed[] = [fuse, refuel, starter, lamp, nails];

function aim(sim: Sim, st: Structure | null, angle: number): void {
  if (!st || st.kind !== 'projector' || !Number.isFinite(angle)) return;
  st.t = TURNING + (((angle % TAU) + TAU) % TAU);
  sim.bus.emit(Ev.LightSwitch, midX(st), midY(st), st.on ? 1 : 0);
}

const SWITCHES = new Set<StructureKind>(['generator', 'projector', 'electricFence', 'turret', 'radio']);
const FIRES = new Set<StructureKind>(['campfire', 'torchStand']);

function flip(sim: Sim, st: Structure): void {
  st.on = !st.on;
  sim.bus.emit(Ev.LightSwitch, midX(st), midY(st), st.on ? 1 : 0);
}

/** Puts a fire out or lights what is left of it; the rest that did not burn is kept in `t`. */
export function damp(sim: Sim, st: Structure): void {
  if (st.fuel > 0) {
    st.t = st.fuel;
    st.fuel = 0;
  } else {
    st.fuel = st.t;
    st.t = 0;
  }
  sim.bus.emit(Ev.LightSwitch, midX(st), midY(st), st.fuel > 0 ? 1 : 0);
}

const near = (s: GameState, st: Structure, reach: number): boolean => distance2(s, st) <= reach * reach;

/** The switch board works all around a generator, a single thing also from beside it. */
export function canSwitch(s: GameState, st: Structure | null): boolean {
  if (st && near(s, st, BUILD.reach)) return true;
  return s.structures.some(q => q?.kind === 'generator' && isHome(s, q) && near(s, q, HOME.switchRange));
}

/** What burns in or is shot from a structure, or null when nothing goes in. */
function cargo(
  kind: StructureKind,
): { id: 'fuel' | 'wood' | 'nails' | 'torch'; worth: number; most: number } | null {
  if (kind === 'generator') return { id: 'fuel', worth: 1, most: BUILD.generatorTank };
  if (kind === 'turret') return { id: 'nails', worth: 1, most: BUILD.turretNails };
  if (kind === 'campfire')
    return { id: 'wood', worth: BUILD.campfirePerWood, most: BUILD.campfirePerWood * BUILD.campfireMax };
  if (kind === 'torchStand') return { id: 'torch', worth: LIGHTS.torch.life, most: LIGHTS.torch.life };
  return null;
}

/** Takes a torch, a fresh one if there is any, and returns the seconds it still burns. */
function takeTorch(s: GameState): number {
  const lists = supplies(s);
  for (const fresh of [true, false])
    for (const slots of lists)
      for (let i = slots.length - 1; i >= 0; i--) {
        const q = slots[i];
        // Of a stack that has been started only the first piece has burned.
        if (q?.id !== 'torch' || (q.left === undefined || q.n > 1) !== fresh) continue;
        q.n--;
        if (q.n > 0) return LIGHTS.torch.life;
        slots[i] = null;
        return q.left ?? LIGHTS.torch.life;
      }
  return 0;
}

/** Puts up to n whole pieces in, or takes some out again when n is negative. Returns how many moved. */
export function fill(sim: Sim, st: Structure | null, n: number): number {
  const { s } = sim;
  const c = st && cargo(st.kind);
  if (!st || !c) return 0;
  if (n < 0) {
    // Burning wood cannot be taken back.
    if (c.worth !== 1) return 0;
    const out = Math.min(-n, Math.floor(st.fuel));
    const left = out > 0 ? give(s, { id: c.id, n: out }) : 0;
    st.fuel -= out - left;
    return left - out;
  }
  const embers = c.worth > 1 ? st.t : 0;
  const free = room(st);
  if (c.id === 'torch') {
    if (free < 1 || n < 1) return 0;
    mindTorch(s, () => (st.fuel = Math.min(c.most, st.fuel + embers + takeTorch(s))));
    st.t = 0;
    return 1;
  }
  const got = takeOwned(s, c.id, Math.min(n, free));
  if (got === 0) return 0;
  if (embers > 0) st.t = 0;
  st.fuel = Math.min(c.most, st.fuel + embers + got * c.worth);
  return got;
}

function layLine(sim: Sim): void {
  const { s, world } = sim;
  if (streetSwitch(s) !== 0) {
    say(sim, 'why.wired');
    return;
  }
  const st = s.structures.find(q => q?.kind === 'generator' && isHome(s, q));
  if (!st) {
    say(sim, 'why.noGenerator');
    return;
  }
  const far = (l: { x: number; y: number }): number => (l.x - midX(st)) ** 2 + (l.y - midY(st)) ** 2;
  const lamps = world.lamps
    .filter(l => far(l) <= BUILD.streetRange ** 2)
    .sort((a, b) => far(a) - far(b) || a.prop - b.prop)
    .slice(0, BUILD.streetLamps);
  if (lamps.length === 0) say(sim, 'why.noLamps');
  else if (!canPay(s, BUILD.streetCost)) say(sim, 'why.material');
  else {
    pay(s, BUILD.streetCost);
    for (const l of lamps) s.edits.set(LAMP_KEY + l.prop, LINE_ON);
    sim.bus.emit(Ev.Repairing, lamps[0].x, lamps[0].y);
    say(sim, 'say.wired', { n: lamps.length });
  }
}

const homeLamps = (s: GameState): Structure[] =>
  s.structures.filter((st): st is Structure => st?.kind === 'projector' && isHome(s, st));

/**
 * One key for the whole yard. In the dark it lights what it has put out before, or everything there is. Without
 * current nothing burns that could be put out: then it only makes sure that the lamps wait for the generator.
 */
function master(sim: Sim): void {
  const { s } = sim;
  const { base } = s;
  if (!canSwitch(s, null)) {
    say(sim, 'why.switchFar');
    return;
  }
  const lamps = homeLamps(s);
  const line = streetSwitch(s);
  const lit = lamps.filter(st => st.on).map(st => st.id);
  if (line === LINE_ON) lit.push(-1);
  const live = hasPower(s);
  const out = live && lit.length > 0;
  let ids = lit;
  if (lit.length === 0) {
    ids = base.resting.filter(id => (id < 0 ? line === LINE_OFF : lamps.some(st => st.id === id)));
    if (ids.length === 0) ids = [...lamps.map(st => st.id), ...(line === LINE_OFF ? [-1] : [])];
  }
  if (ids.length === 0) {
    say(sim, 'why.noLamp');
    return;
  }
  // The lamps keep their switches: what was on burns again as soon as the fuse is changed.
  if (base.fuse) {
    say(sim, 'event.fuse.now');
    return;
  }
  for (const id of ids) {
    const st = structure(s, id);
    if (st) st.on = !out;
    else setLine(s, out ? LINE_OFF : LINE_ON);
  }
  base.resting = out ? ids : [];
  sim.bus.emit(Ev.LightSwitch, base.x, base.y, out ? 0 : 1);
  // Nothing is to be seen of it, so it has to be said.
  if (!live) say(sim, 'say.lampsWait');
}

export const deviceCommands: NonNullable<System['commands']> = {
  master,
  toggle(sim, { id }) {
    const { s } = sim;
    const st = structure(s, id);
    if (id === -1) {
      const now = streetSwitch(s);
      if (now === 0) say(sim, 'why.noLine');
      else if (!canSwitch(s, null)) say(sim, 'why.switchFar');
      else {
        setLine(s, now === LINE_ON ? LINE_OFF : LINE_ON);
        sim.bus.emit(Ev.LightSwitch, s.base.x, s.base.y, now === LINE_ON ? 0 : 1);
      }
      return;
    }
    if (!st) return;
    if (FIRES.has(st.kind) && near(s, st, BUILD.reach)) damp(sim, st);
    else if (SWITCHES.has(st.kind)) {
      if (!canSwitch(s, st)) say(sim, 'why.switchFar');
      else if (st.kind === 'generator' && !st.on && st.fuel <= 0) say(sim, 'why.noFuel');
      else flip(sim, st);
    }
  },
  aimAt(sim, { id, angle }) {
    const st = structure(sim.s, id);
    if (canSwitch(sim.s, st)) aim(sim, st, angle);
    else say(sim, 'why.switchFar');
  },
  fuel(sim, { id, n }) {
    const st = structure(sim.s, id);
    const pieces = Math.trunc(n) || 0;
    if (!st || pieces === 0) return;
    if (!near(sim.s, st, BUILD.reach)) say(sim, 'why.far');
    else if (fill(sim, st, pieces) === 0 && pieces > 0) say(sim, 'why.nothingFits');
  },
  priority(sim, { order }) {
    const known = order.filter((k, i) => (POWER_ORDER as readonly string[]).includes(k) && order.indexOf(k) === i);
    sim.s.base.order = [...known, ...POWER_ORDER.filter(k => !known.includes(k))];
  },
  streetLine: layLine,
};
