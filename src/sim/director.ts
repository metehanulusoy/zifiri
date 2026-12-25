import { clamp, datan2, dcos, dsin, TAU } from '../core/dmath.ts';
import { TICKS } from '../data/game.ts';
import { HEAT } from '../data/player.ts';
import { REGIONS } from '../data/regions.ts';
import { DIRECTOR, type ZombieKind } from '../data/zombies.ts';
import { MAP, TILE } from '../world/grid.ts';
import { inBase, makeStack } from './bag.ts';
import { Ev } from './bus.ts';
import { FAR } from './flow.ts';
import { makeRoom, regionAt, resident } from './population.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import { countAlive, hidden, spawnZombie } from './spawn.ts';
import { ZFlag, ZState } from './state.ts';
import { DT, isNight, NIGHT_START } from './time.ts';
import { source } from './zombie/steer.ts';

export const Tempo = { Rise: 0, Peak: 1, Fade: 2, Rest: 3 } as const;

export function dangerAt(sim: Sim, x: number, y: number): number {
  const key = regionAt(sim, x, y);
  return key ? REGIONS[key].danger : 1;
}

/** Hunters near the player and how many of them are at arm's length. */
const threat = { hunters: 0, brawl: 0, around: 0 };

function count(sim: Sim): void {
  const { zombies: z, player: p } = sim.s;
  threat.hunters = threat.brawl = threat.around = 0;
  for (let i = 0; i < z.n; i++) {
    // Herds that cross the country follow their own plan.
    if (z.alive[i] === 0 || (z.flags[i] & ZFlag.Migrating) !== 0) continue;
    const d2 = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (d2 > 520 * 520) continue;
    if (z.state[i] !== ZState.Sleep) threat.around++;
    if (z.state[i] !== ZState.Chase && z.state[i] !== ZState.Attack) continue;
    if (d2 < DIRECTOR.near * DIRECTOR.near) threat.hunters++;
    if (d2 < DIRECTOR.brawl * DIRECTOR.brawl) threat.brawl++;
  }
}

/** A dark, open spot out of sight from which the player can be reached on foot, or null. */
export function hiddenSpot(
  sim: Sim,
  x: number,
  y: number,
  near: number,
  far: number,
): { x: number; y: number } | null {
  const { ai } = sim.rng;
  for (let tries = 0; tries < 24; tries++) {
    const a = ai.range(0, TAU);
    const d = ai.range(near, far);
    const sx = x + dcos(a) * d;
    const sy = y + dsin(a) * d;
    if (!hidden(sim, sx, sy)) continue;
    if (sim.flow.base.at(Math.floor(sx / TILE), Math.floor(sy / TILE)) === FAR) continue;
    return { x: sx, y: sy };
  }
  return null;
}

function sendGroup(sim: Sim): boolean {
  const { s, rng } = sim;
  const { player: p } = s;
  const at = hiddenSpot(sim, p.x, p.y, DIRECTOR.near0, DIRECTOR.far0);
  if (!at || countAlive(sim) >= s.cap) return false;
  const danger = dangerAt(sim, p.x, p.y);
  const n = clamp(rng.ai.between(DIRECTOR.group[0], DIRECTOR.group[0] + 1 + danger), 2, DIRECTOR.group[1]);
  for (let k = 0; k < n; k++) {
    const x = at.x + rng.ai.range(-26, 26);
    const y = at.y + rng.ai.range(-26, 26);
    if (!hidden(sim, x, y, 330)) continue;
    const i = spawnZombie(sim, x, y, resident(sim, danger), ZState.Investigate, ZFlag.Lured);
    if (i < 0) break;
    // They do not know where the player is, only roughly where something moves.
    s.zombies.tx[i] = p.x + rng.ai.range(-60, 60);
    s.zombies.ty[i] = p.y + rng.ai.range(-60, 60);
  }
  return true;
}

/** Calm gets a small present: something to find, marked by birds, or a sound from far away. */
function present(sim: Sim): void {
  const { s, rng } = sim;
  const { player: p } = s;
  const roll = rng.story.float();
  if (roll < DIRECTOR.gift) {
    const at = hiddenSpot(sim, p.x, p.y, 200, 360) ?? null;
    if (!at) return;
    const id = rng.loot.pick(['wood', 'metal', 'cloth', 'food', 'water', 'flashcell', 'ammo9'] as const);
    s.drops.push({ x: at.x, y: at.y, stack: makeStack(id, id === 'ammo9' ? 6 : 2), t: 0 });
    sim.bus.emit(Ev.Birds, at.x, at.y);
  } else if (roll < DIRECTOR.gift + DIRECTOR.sound) {
    const a = rng.story.range(0, TAU);
    sim.bus.emit(Ev.Groan, p.x + dcos(a) * 420, p.y + dsin(a) * 420, -1, rng.story.int(3));
  }
}

function enter(sim: Sim, phase: 0 | 1 | 2 | 3): void {
  const { director: d } = sim.s;
  d.phase = phase;
  if (phase === Tempo.Rise) {
    d.t = DIRECTOR.patience;
    d.quiet = sim.rng.ai.range(2, 8);
  } else if (phase === Tempo.Peak) d.t = sim.rng.ai.range(DIRECTOR.peak[0], DIRECTOR.peak[1]);
  else if (phase === Tempo.Rest) {
    d.t = sim.rng.ai.range(DIRECTOR.rest[0], DIRECTOR.rest[1]);
    d.quiet = d.t * 0.45;
  } else d.t = 0;
}

function feel(sim: Sim): void {
  const { director: d } = sim.s;
  const gain = threat.hunters * DIRECTOR.perHunter + (threat.brawl > 0 ? DIRECTOR.perBrawl : 0);
  d.tension = clamp(d.tension + (gain > 0 ? gain : -DIRECTOR.fall) * DT, 0, 100);
}

function tempo(sim: Sim): void {
  const { director: d } = sim.s;
  d.t -= DT;
  switch (d.phase) {
    case Tempo.Rise: {
      if (d.tension >= DIRECTOR.peakAt) {
        enter(sim, Tempo.Peak);
        return;
      }
      if (d.t <= 0) {
        enter(sim, Tempo.Fade);
        return;
      }
      d.quiet -= DT;
      if (d.quiet > 0) return;
      d.quiet = sim.rng.ai.range(DIRECTOR.pause[0], DIRECTOR.pause[1]);
      const danger = dangerAt(sim, sim.s.player.x, sim.s.player.y);
      if (threat.around < DIRECTOR.crowd[0] + DIRECTOR.crowd[1] * danger) sendGroup(sim);
      return;
    }
    case Tempo.Peak:
      if (d.t <= 0) enter(sim, Tempo.Fade);
      return;
    case Tempo.Fade:
      if (d.tension < DIRECTOR.restAt) enter(sim, Tempo.Rest);
      return;
    default:
      d.quiet -= DT;
      if (d.quiet <= 0 && d.quiet > -1) {
        d.quiet = -99;
        present(sim);
      }
      if (d.t <= 0) enter(sim, Tempo.Rise);
  }
}

/** Flag: the tile where the called group waits, counted from 1, for a game that is saved in these eight seconds. */
const CAMP = 'camp';

const middle = (tile: number): { x: number; y: number } => ({
  x: ((tile % MAP) + 0.5) * TILE,
  y: (Math.floor(tile / MAP) + 0.5) * TILE,
});

const campFor = (sim: Sim, x: number, y: number): { x: number; y: number } | null =>
  hiddenSpot(sim, x, y, DIRECTOR.callFrom[0], DIRECTOR.callFrom[1]);

/**
 * Heat of a cell reached the top: a scream from where they wait, and eight seconds later they set out. The night has
 * a horde of its own, so nobody is called who would only arrive after dark.
 */
function callHorde(sim: Sim): void {
  const { s } = sim;
  if (s.director.call || s.t + DIRECTOR.callDelay * TICKS >= NIGHT_START) return;
  for (let c = 0; c < s.heat.length; c++) {
    if (s.heat[c] < HEAT.full - 0.5) continue;
    // The middle of the cell may lie in the lake or on a rock. They go as near to it as one can walk.
    const { x, y } = sim.flow.base.nearest(
      ((c % HEAT.cells) + 0.5) * HEAT.cell,
      (Math.floor(c / HEAT.cells) + 0.5) * HEAT.cell,
    );
    const spot = campFor(sim, x, y);
    // Nobody screams for a group that has no place to come from.
    if (!spot) continue;
    const tile = Math.floor(spot.y / TILE) * MAP + Math.floor(spot.x / TILE);
    const camp = middle(tile);
    s.story.flags[CAMP] = tile + 1;
    s.heat[c] = -HEAT.numb;
    const n = HEAT.group[0] + HEAT.group[1] * dangerAt(sim, x, y);
    s.director.call = { x, y, t: DIRECTOR.callDelay, n };
    const a = datan2(camp.y - s.player.y, camp.x - s.player.x);
    sim.bus.emit(Ev.Scream, s.player.x + dcos(a) * 600, s.player.y + dsin(a) * 600, 0);
    say(sim, 'say.horde');
    return;
  }
}

function hordeArrives(sim: Sim): void {
  const { s, rng } = sim;
  const { call } = s.director;
  if (!call) return;
  if (isNight(s)) {
    // They found no way out of hiding all day. Now they belong to the night.
    s.director.call = null;
    return;
  }
  call.t -= DT;
  if (call.t > 0) return;
  let camp: { x: number; y: number } | null = middle((s.story.flags[CAMP] ?? 0) - 1);
  // The player has come too close to it, or carries a light there: they gather somewhere else.
  if (!s.story.flags[CAMP] || !hidden(sim, camp.x, camp.y)) camp = campFor(sim, call.x, call.y);
  if (!camp) return;
  s.director.call = null;
  delete s.story.flags[CAMP];
  makeRoom(sim, countAlive(sim) + call.n - s.cap);
  sim.flow.trail.aim(source(sim), call.x, call.y);
  for (let k = 0; k < call.n && countAlive(sim) < s.cap; k++) {
    // In the first two days nobody screams yet: the horde of a beginner is only slow.
    const kind = k === 0 && s.day >= 3 ? 'screamer' : k % 4 === 3 && s.day >= 2 ? 'runner' : 'walker';
    let { x, y } = camp;
    for (let tries = 0; tries < 12; tries++) {
      const px = camp.x + rng.ai.range(-40, 40);
      const py = camp.y + rng.ai.range(-40, 40);
      if (!hidden(sim, px, py, 330)) continue;
      x = px;
      y = py;
      break;
    }
    const i = spawnZombie(sim, x, y, kind, ZState.Investigate, ZFlag.Lured);
    if (i < 0) return;
    s.zombies.tx[i] = call.x;
    s.zombies.ty[i] = call.y;
    s.zombies.t[i] = -DIRECTOR.callPatience;
  }
}

const MIX: readonly ZombieKind[] = ['walker', 'walker', 'walker', 'runner', 'crawler', 'armored', 'spitter'];

/** Sets the tempo while the player is out by day. Nights have their own plan, home is a safe place. */
export const director: System = {
  name: 'director',
  step(sim) {
    const { s } = sim;
    if (s.tick % 6 === 0) count(sim);
    feel(sim);
    if (sim.debug.noWaves) return;
    callHorde(sim);
    hordeArrives(sim);
    if (isNight(s) || inBase(s) || s.player.mode === 'dead' || s.player.mode === 'sleep') return;
    tempo(sim);
  },
  commands: {
    /** Fills the stage around a player who cannot be hurt, to measure the picture: see `tools/perf.ts`. */
    debug(sim, { what, n = 0 }) {
      if (what !== 'crowd') return;
      const { player: p } = sim.s;
      sim.debug.god = true;
      for (let k = 0; k < n; k++) {
        const a = k * 2.399;
        const r = 60 + (k % 60) * 3.2;
        spawnZombie(sim, p.x + dcos(a) * r, p.y + dsin(a) * r, MIX[k % MIX.length], ZState.Chase);
      }
    },
  },
  on: {
    [Ev.Hurt](sim, e) {
      const { director: d } = sim.s;
      d.tension = clamp(d.tension + sim.bus.a(e) * DIRECTOR.perDamage, 0, 100);
    },
  },
};
