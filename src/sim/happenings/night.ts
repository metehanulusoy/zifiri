import { dcos, dsin, TAU } from '../../core/dmath.ts';
import { hash2f } from '../../core/rng.ts';
import { FIRE } from '../../data/happenings.ts';
import { TILE } from '../../world/grid.ts';
import { Ev } from '../bus.ts';
import { isHome } from '../economy/places.ts';
import { addHeat } from '../noise.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import { setWeather } from '../sky.ts';
import type { GameState } from '../state.ts';
import type { Kind } from './kinds.ts';
import { dice, Stage, ticks, type Entry } from './plan.ts';
import { isOpen, isOpenNear, near, openPlace, pickSpot, regionName, tileOf } from './place.ts';

/** A generator that feeds the base right now. */
const isRunning = (s: GameState): boolean =>
  s.structures.some(st => st?.kind === 'generator' && st.on && st.fuel > 0 && isHome(s, st));

/** Only a fuse under load can blow, and nobody is woken for it once the night is over. */
const canBlow = (s: GameState): boolean => !s.base.fuse && !s.night.calm && isRunning(s);

export const fuse: Kind = {
  warn(sim) {
    const { s } = sim;
    if (!canBlow(s)) return false;
    // The lamps tremble as long as this stands.
    s.story.flags.flicker = 1;
    say(sim, 'event.fuse.warn');
    return true;
  },
  begin(sim, e) {
    const { s } = sim;
    e.state = Stage.Over;
    delete s.story.flags.flicker;
    if (!canBlow(s)) return;
    s.base.fuse = true;
    sim.bus.emit(Ev.LightSwitch, s.base.x, s.base.y, 0);
    say(sim, 'event.fuse.now');
  },
  end(sim) {
    delete sim.s.story.flags.flicker;
  },
};

export const fog: Kind = {
  warn(sim) {
    say(sim, 'event.fog.warn');
    return true;
  },
  begin(sim) {
    setWeather(sim, 'fog');
    say(sim, 'event.fog.now');
  },
};

/** Where the flames stand. Worked out again from the seed whenever it is needed. */
function flames(sim: Sim, e: Entry): { x: number; y: number; r: number }[] {
  const { s } = sim;
  const n = Math.round(FIRE.spots[0] + (FIRE.spots[1] - FIRE.spots[0]) * dice(s, 'fire', 1));
  const out: { x: number; y: number; r: number }[] = [];
  for (let k = 0; k < 60 && out.length < n; k++) {
    const a = hash2f(k, s.day, s.seed) * TAU;
    const d = Math.sqrt(hash2f(k + 99, s.day, s.seed)) * FIRE.spread;
    const x = e.x + dcos(a) * d;
    const y = e.y + dsin(a) * d;
    if (!isOpen(sim, x, y) || out.some(o => near(o, x, y, TILE))) continue;
    out.push({ x, y, r: FIRE.radius[0] + (FIRE.radius[1] - FIRE.radius[0]) * hash2f(k + 199, s.day, s.seed) });
  }
  if (out.length === 0) out.push({ x: e.x, y: e.y, r: FIRE.radius[1] });
  return out;
}

export const fire: Kind = {
  place(sim, e) {
    const { s } = sim;
    const { base } = s;
    const far = (x: number, y: number): boolean => !near(base, x, y, FIRE.baseGap + FIRE.spread);
    const at =
      pickSpot(sim, 'fire', s.day * 8 + 4, q => far(q.x, q.y) && isOpenNear(sim, q.x, q.y)) ??
      openPlace(sim, base.x, base.y, FIRE.baseGap + FIRE.spread + 40, 1500, s.day * 8 + 4, far);
    if (!at) return false;
    e.x = at.x;
    e.y = at.y;
    return true;
  },
  warn(sim, e) {
    const { patches } = sim.s;
    for (const f of flames(sim, e).slice(0, 3))
      patches.push({ kind: 'smoke', x: f.x, y: f.y, radius: 18, t: FIRE.smoke, total: FIRE.smoke });
    say(sim, 'event.fire.warn', { region: regionName(sim, e.x, e.y) });
    return true;
  },
  begin(sim, e) {
    const { patches } = sim.s;
    flames(sim, e).forEach((f, k) => {
      // They do not go out all at once.
      const t = FIRE.lasts * (0.8 + 0.2 * ((k * 7) % 5) * 0.25);
      patches.push({ kind: 'fire', x: f.x, y: f.y, radius: f.r, t, total: t });
    });
    say(sim, 'event.fire.now', { region: regionName(sim, e.x, e.y) });
  },
  step(sim, e) {
    const { s } = sim;
    if (e.state !== Stage.Acting || s.tick % 60 !== 0) return;
    if (s.t < e.at + ticks(FIRE.lasts)) addHeat(sim, e.x, e.y, FIRE.heat);
    else burnt(sim, e);
  },
  end(sim, e) {
    if (e.state === Stage.Acting) burnt(sim, e);
  },
};

/** The quarter is emptier than before: whoever saw the light walked into it. */
function burnt(sim: Sim, e: Entry): void {
  const { s, world } = sim;
  e.state = Stage.Over;
  const id = world.region[tileOf(e.x, e.y)];
  const r = s.regions[id];
  if (r && id > 0) {
    r.asleep = Math.round(r.asleep * (1 - FIRE.burns));
    r.awake = Math.round(r.awake * (1 - FIRE.burns));
  }
  say(sim, 'event.fire.after', { region: regionName(sim, e.x, e.y) });
}

/** For the picture: 1 while a quarter burns, fading in and out. */
export function fireGlow(s: GameState): number {
  const e = s.story.events.find(q => q.kind === 'fire' && q.state === Stage.Acting);
  if (!e) return 0;
  const t = (s.t - e.at) / 60;
  return Math.max(0, Math.min(1, t / 6, (FIRE.lasts - t) / 20));
}
