import { describe, expect, it } from 'vitest';
import { SPECIAL, ZOMBIES } from '../../src/data/zombies.ts';
import { clock } from '../../src/sim/clock.ts';
import { fields } from '../../src/sim/fields.ts';
import { setEdgeKind, TILES } from '../../src/sim/gridmap.ts';
import { people } from '../../src/sim/people.ts';
import { hearthOf } from '../../src/sim/people/mind.ts';
import { shots } from '../../src/sim/shots.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { ZState, type Person } from '../../src/sim/state.ts';
import { GRAVITY } from '../../src/sim/throw.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { at, candle, meadow, nightfall, resident, shut, start, tick } from './people-kit.ts';

const NIGHT: readonly System[] = [clock, fields, shots, people];

/** The test house shortly before nightfall, with the player far away. */
function house(): Sim {
  const sim = start(meadow(), NIGHT);
  sim.debug.god = true;
  sim.s.player.x = sim.s.player.y = at(20);
  sim.s.t = NIGHT_START - 600;
  return sim;
}

function put(p: Person, tx: number, ty: number): void {
  p.x = p.px = at(tx);
  p.y = p.py = at(ty);
}

const puddle = (sim: Sim, x: number, y: number, t: number = SPECIAL.acidTime): number =>
  sim.s.patches.push({ kind: 'acid', x, y, radius: SPECIAL.acidRadius, t, total: t });

/** A gob that comes down on a spot after a second in the air, as from a spitter in the north. */
function spit(sim: Sim, x: number, y: number): void {
  const { damage } = ZOMBIES.spitter;
  const flight = { vx: 0, vy: 40, vz: GRAVITY / 2 - 16, z: 16 };
  sim.s.shots.push({ kind: 'acid', x, y: y - 40, px: x, py: y - 40, t: 5, damage, from: 6, ...flight });
}

const isWet = (sim: Sim, p: Person): boolean =>
  sim.s.patches.some(q => q.kind === 'acid' && Math.hypot(q.x - p.x, q.y - p.y) < q.radius + 1);

describe('people and the ground under their feet', () => {
  it('step out of acid although one of them has got into the house', () => {
    const sim = house();
    const p = resident(sim, 0, 'guard');
    shut(sim);
    candle(sim);
    nightfall(sim, NIGHT);
    put(p, 101, 101);
    // He has it before his gun and stands still to shoot.
    const i = spawnZombie(sim, at(105), at(103), 'walker', ZState.Stun);
    sim.s.zombies.cool[i] = 99;
    sim.s.zombies.hp[i] = 9999;
    tick(sim, 20, NIGHT);
    puddle(sim, p.x, p.y, 20);
    const { hp } = p;
    tick(sim, 60, NIGHT);
    expect(isWet(sim, p)).toBe(false);
    expect(hp - p.hp).toBeLessThanOrEqual(SPECIAL.acidDamage * SPECIAL.acidPeople * 0.5);
  });

  it('step aside when a gob comes down on them, but not with a bad wound', () => {
    for (const hurt of [false, true]) {
      const sim = house();
      const p = resident(sim, 0, 'rest');
      shut(sim);
      nightfall(sim, NIGHT);
      put(p, 103, 102);
      Object.assign(p, { hurt, hp: 40 });
      spit(sim, p.x, p.y);
      const { hp } = p;
      tick(sim, 80, NIGHT);
      expect(p.hp < hp).toBe(hurt);
    }
  });

  it('go round a puddle in their way', () => {
    const sim = house();
    sim.s.t = 12000;
    const p = resident(sim, 0, 'rest');
    shut(sim);
    tick(sim, 5, NIGHT);
    const m = hearthOf(sim).minds[p.id];
    put(p, 101, 103);
    puddle(sim, at(103), at(103), 60);
    Object.assign(p, { tx: at(105), ty: at(103) });
    m.moving = true;
    for (let k = 0; k < 300 && m.moving; k++) {
      tick(sim, 1, NIGHT);
      expect(isWet(sim, p)).toBe(false);
    }
    expect(Math.hypot(p.x - at(105), p.y - at(103))).toBeLessThan(4);
  });

  it('never settle down in a doorway', () => {
    const sim = house();
    const door = 102;
    for (let y = 100; y < 106; y++) setEdgeKind(sim, TILES + y * MAP + 104, y === door ? Edge.Door : Edge.Wall);
    resident(sim, 0, 'rest');
    shut(sim);
    tick(sim, 1, NIGHT);
    const { spots } = hearthOf(sim);
    expect(spots.length).toBeGreaterThan(40);
    for (let k = 0; k < spots.length; k += 2)
      expect(Math.hypot(spots[k] - 104 * TILE, spots[k + 1] - at(door))).toBeGreaterThan(TILE);
  });

  it('finish a step through a door although their plans have changed', () => {
    const sim = house();
    sim.s.t = 12000;
    for (let y = 100; y < 106; y++) setEdgeKind(sim, TILES + y * MAP + 104, y === 102 ? Edge.Door : Edge.Wall);
    const p = resident(sim, 0, 'rest');
    shut(sim);
    tick(sim, 5, NIGHT);
    const m = hearthOf(sim).minds[p.id];
    put(p, 102, 102);
    Object.assign(p, { tx: at(106), ty: at(103) });
    m.moving = true;
    for (let k = 0; k < 200 && Math.abs(p.x - 104 * TILE) > 1; k++) tick(sim, 1, NIGHT);
    expect(m.through).toBe(true);
    // Work is over, and he has all the time in the world.
    Object.assign(m, { moving: false, timer: 60 });
    tick(sim, 20, NIGHT);
    expect(m.through).toBe(false);
    expect(Math.abs(p.x - 104 * TILE)).toBeGreaterThan(5);
  });

  it('keep watch from inside when it is night', () => {
    const sim = house();
    resident(sim, 0, 'guard');
    shut(sim);
    nightfall(sim, NIGHT);
    const h = hearthOf(sim);
    const m = h.minds[0];
    h.posts = [{ ...h.posts[0], out: true }];
    m.posted = -999;
    tick(sim, 1, NIGHT);
    expect(m.post).toBe(-1);
  });
});
