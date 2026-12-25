import { describe, expect, it } from 'vitest';
import { SPECIAL, ZOMBIES } from '../../src/data/zombies.ts';
import { clock } from '../../src/sim/clock.ts';
import { fields } from '../../src/sim/fields.ts';
import { interact } from '../../src/sim/interact.ts';
import { people } from '../../src/sim/people.ts';
import { buildingAt, createPerson } from '../../src/sim/people/roster.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState, type Person } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { at, candle, meadow, nightfall, resident, shut, start, tick } from './people-kit.ts';

const ACID: readonly System[] = [clock, interact, shots, people];
const SPLASH = ZOMBIES.spitter.damage * SPECIAL.acidPeople;

/** A gob that comes down right there in the next tick. */
function gob(sim: Sim, x: number, y: number): void {
  const { damage } = ZOMBIES.spitter;
  sim.s.shots.push({ kind: 'acid', x, y, z: 0.1, px: x, py: y, vx: 0, vy: 0, vz: 0, t: 5, damage, from: 6 });
}

const wetness = (sim: Sim, p: Person): number =>
  Math.min(...sim.s.patches.filter(q => q.kind === 'acid').map(q => Math.hypot(q.x - p.x, q.y - p.y) - q.radius));

describe('the acid of a spitter', () => {
  it('burns a companion, and leaves alone who only waits in the town', () => {
    const sim = start(meadow(), ACID);
    const { player: p } = sim.s;
    p.x = at(20);
    p.y = at(20);
    const friend = createPerson(sim, 7, p.x + 30, p.y)!;
    friend.state = 'follow';
    const stranger = createPerson(sim, 8, p.x, p.y + 60)!;
    const { hp } = friend;
    gob(sim, friend.x, friend.y);
    gob(sim, stranger.x, stranger.y);
    tick(sim, 1, ACID);
    expect(friend.hp).toBe(hp - SPLASH);
    tick(sim, 60, ACID);
    // He has stepped out of the puddle and taken no more than one bite of it.
    expect(wetness(sim, friend)).toBeGreaterThan(1);
    expect(friend.hp).toBeGreaterThanOrEqual(hp - SPLASH - SPECIAL.acidDamage * SPECIAL.acidPeople * 0.5);
    expect(stranger.hp).toBe(hp);
  });

  it('tells the player why his health runs down, once and not at every bite', () => {
    const sim = start(meadow(), ACID);
    const { player: p, news } = sim.s;
    p.x = p.y = at(20);
    gob(sim, p.x, p.y);
    tick(sim, 90, ACID);
    expect(p.hp).toBeLessThan(100 - ZOMBIES.spitter.damage);
    expect(news.filter(n => n.key === 'say.acid')).toHaveLength(1);
  });

  it('drives a guard from the window until it has dried up', () => {
    const sim = start(meadow(), ACID);
    const { s } = sim;
    s.player.x = s.player.y = at(20);
    s.t = NIGHT_START - 600;
    shut(sim);
    candle(sim);
    const guard = resident(sim, 8, 'guard');
    nightfall(sim, ACID);
    tick(sim, 300, ACID);
    const { x, y, hp } = guard;
    gob(sim, x, y);
    tick(sim, 60, ACID);
    expect(guard.hp).toBeLessThan(hp);
    expect(wetness(sim, guard)).toBeGreaterThan(1);
    // Not through the window.
    expect(buildingAt(sim.world, guard.x, guard.y)).toBe(buildingAt(sim.world, x, y));
    const after = guard.hp;
    tick(sim, SPECIAL.acidTime * 60 + 120, ACID);
    expect(guard.hp).toBe(after);
    expect(Math.hypot(guard.x - x, guard.y - y)).toBeLessThan(4);
  });

  it('hits the person it was meant for', () => {
    // Nobody walks here, so that the gob finds him where he was.
    const systems: readonly System[] = [shots, fields, zombies];
    const sim = start(meadow(), systems);
    const { s } = sim;
    s.player.x = s.player.y = at(20);
    s.t = NIGHT_START + 600;
    const p = createPerson(sim, 8, at(60), at(60))!;
    p.state = 'follow';
    const i = spawnZombie(sim, p.x + 85, p.y, 'spitter', ZState.Chase);
    s.zombies.angle[i] = Math.PI;
    const { hp } = p;
    tick(sim, 4 * 60, systems);
    expect(p.hp).toBeLessThan(hp);
  });
});
