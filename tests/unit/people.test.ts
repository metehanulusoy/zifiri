import { describe, expect, it } from 'vitest';
import { MORALE, PEOPLE } from '../../src/data/people.ts';
import { XP } from '../../src/data/player.ts';
import { LINES, NAMED, WHO } from '../../src/data/who.ts';
import { ITEMS } from '../../src/data/items.ts';
import { ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { hurtPerson } from '../../src/sim/hurt.ts';
import { addStranger, people } from '../../src/sim/people.ts';
import { Bite, fact, isResident, residents } from '../../src/sim/people/roster.ts';
import { skills } from '../../src/sim/skills.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import type { Sim } from '../../src/sim/sim.ts';
import {
  at,
  chest,
  has,
  meadow,
  nextDawn,
  nightfall,
  resident,
  spoken,
  start,
  SYSTEMS,
  tell,
  tick,
  told,
  until,
  use,
  walk,
} from './people-kit.ts';

const far = [103, 130] as const;

/** Stands the player next to somebody and lets him look around once. */
function visit(sim: Sim, id: number): void {
  const { player, people: list } = sim.s;
  player.x = list[id].x + 14;
  player.y = list[id].y;
  tick(sim, 4);
}

describe('finding people', () => {
  it('puts the six at their places and does without a missing one', () => {
    const spots = { cook: [60, 60], farmer: [62, 60], mechanic: [64, 60], doctor: [66, 60] } as const;
    const sim = start(meadow({ ...spots, marksman: [68, 60] }));
    expect(sim.s.people.map(p => p.role)).toEqual(['cook', 'farmer', 'mechanic', 'doctor', 'marksman']);
    expect(sim.s.people.map(p => p.id)).toEqual([0, 1, 2, 3, 4]);
    for (const p of sim.s.people) {
      expect(p.state).toBe('waiting');
      expect(p.morale).toBe(MORALE.start);
      expect(WHO[p.who].role).toBe(p.role);
    }
    expect([sim.s.people[1].x, sim.s.people[1].y]).toEqual([at(62), at(60)]);
  });

  it('asks before anybody comes along, and "not now" changes nothing', () => {
    const sim = start(meadow({ cook: far }));
    visit(sim, 0);
    expect(sim.s.player.focus).toMatchObject({ kind: 'talk', id: 0, arg: '@role.cook' });
    use(sim);
    expect(sim.s.dialog).toMatchObject({ kind: 'meet', id: 0, options: 2 });
    tell(sim, { type: 'answer', choice: 1 });
    expect(sim.s.dialog).toBeNull();
    expect(sim.s.people[0].state).toBe('waiting');
    // Now he has a name.
    tick(sim, 4);
    expect(sim.s.player.focus?.arg).toBe('@who.0.name');
  });

  it('brings a follower home through the door, with points for the player', () => {
    const list = [...SYSTEMS, skills];
    const sim = start(meadow({ cook: far }), list);
    const p = sim.s.people[0];
    visit(sim, 0);
    use(sim, 1, list);
    tell(sim, { type: 'answer', choice: 0 }, list);
    expect(p.state).toBe('follow');
    walk(sim, at(103), at(112), list);
    const d = Math.sqrt((p.x - sim.s.player.x) ** 2 + (p.y - sim.s.player.y) ** 2);
    expect(d).toBeGreaterThan(15);
    expect(d).toBeLessThan(80);
    walk(sim, at(103), at(103), list);
    tick(sim, 240, list);
    expect(p.state).toBe('base');
    expect(sim.s.player.stats.xp).toBe(XP.rescue);
    expect(sim.s.player.stats.joined).toBe(1);
    expect(told(sim.s, 'people.joined')).toBe(true);
    // He went in by himself: the walls did not let him through anywhere else.
    tick(sim, 1200, list);
    expect(sim.world.building[Math.floor(p.y / 16) * 256 + Math.floor(p.x / 16)]).toBe(1);
  });

  it('lets a follower catch up after getting far behind', () => {
    const sim = start(meadow({ cook: [103, 150] }));
    const p = sim.s.people[0];
    visit(sim, 0);
    use(sim);
    tell(sim, { type: 'answer', choice: 0 });
    walk(sim, at(103), at(140));
    // A sprint that nobody can follow.
    for (let k = 0; k < 60; k++) {
      sim.s.player.y -= 5;
      tick(sim, 1);
    }
    tick(sim, 420);
    expect(p.state).toBe('follow');
    expect(Math.abs(p.y - sim.s.player.y)).toBeLessThan(70);
  });

  it('has the wounded carried home', () => {
    const sim = start();
    const id = addStranger(sim, at(103), at(130), 0);
    const p = sim.s.people[id];
    expect(p).toMatchObject({ role: 'stranger', hurt: true, state: 'waiting' });
    expect(p.who).toBeGreaterThanOrEqual(NAMED);
    visit(sim, id);
    use(sim);
    expect(sim.s.dialog?.data).toMatchObject({ yes: '@people.meet.carry', more: '@people.meet.hurt' });
    tell(sim, { type: 'answer', choice: 0 });
    expect(p.state).toBe('carried');
    expect(sim.s.player.carrying).toBe(id);
    walk(sim, at(103), at(120));
    expect(p.y).toBe(sim.s.player.y);
    // Set down on the way, picked up again without another question.
    expect(sim.s.player.focus?.kind).toBe('putDown');
    use(sim, 30);
    expect([p.state, sim.s.player.carrying]).toEqual(['waiting', -1]);
    tick(sim, 4);
    expect(sim.s.player.focus?.kind).toBe('carry');
    use(sim, 60);
    expect(sim.s.player.carrying).toBe(id);
    walk(sim, at(103), at(107));
    expect([p.state, sim.s.player.carrying]).toEqual(['base', -1]);
  });

  it('puts a follower back on his feet with a bandage', () => {
    const sim = start(meadow({ cook: far }));
    const p = sim.s.people[0];
    visit(sim, 0);
    use(sim);
    tell(sim, { type: 'answer', choice: 0 });
    hurtPerson(sim, p, 45);
    tick(sim, 4);
    expect(p.hurt).toBe(true);
    expect(sim.s.player.focus?.kind).toBe('carry');
    sim.s.player.slots[1] = makeStack('bandage');
    tick(sim, 4);
    expect(sim.s.player.focus?.kind).toBe('patch');
    use(sim, Math.ceil(ITEMS.bandage.use * 60) + 4);
    expect(p.hurt).toBe(false);
    expect(p.hp).toBe(PEOPLE.hp - 45 + 25);
    expect(sim.s.player.slots[1]).toBeNull();
    expect(spoken(sim.s)).toContain('people.thanks.0');
  });

  it('asks who has to go when six are here already', () => {
    const sim = start(meadow({ cook: far }));
    const six = [6, 7, 8, 9, 10, 11].map(who => resident(sim, who));
    visit(sim, 0);
    use(sim);
    tell(sim, { type: 'answer', choice: 0 });
    expect(sim.s.dialog).toMatchObject({ kind: 'full', id: 0, options: 7 });
    expect(sim.s.dialog?.data).toMatchObject({
      who: 0,
      o2: '@who.8.name',
      r2: '@role.stranger',
      o6: '@people.full.no',
    });
    tell(sim, { type: 'answer', choice: 6 });
    expect(sim.s.people[0].state).toBe('waiting');
    expect(six.every(isResident)).toBe(true);
    tick(sim, 4);
    use(sim);
    tell(sim, { type: 'answer', choice: 0 });
    tell(sim, { type: 'answer', choice: 2 });
    expect(sim.s.people[0].state).toBe('follow');
    // He takes his things and walks out.
    tick(sim, 60 * 45);
    expect(six[2].state).toBe('gone');
    expect(told(sim.s, 'people.leaves')).toBe(true);
    expect(residents(sim.s).length).toBe(5);
  });

  it('has somebody left who is told to wait, and everybody waits when the player falls', () => {
    const sim = start(meadow({ cook: far }));
    const p = sim.s.people[0];
    visit(sim, 0);
    use(sim);
    tell(sim, { type: 'answer', choice: 0 });
    tell(sim, { type: 'dismiss', person: 0 });
    expect(p.state).toBe('waiting');
    tick(sim, 4);
    use(sim);
    tell(sim, { type: 'answer', choice: 0 });
    sim.s.player.mode = 'dead';
    tick(sim, 2);
    expect(p.state).toBe('waiting');
  });

  it('gives followers a seat in the truck', () => {
    const sim = start(meadow({ cook: [103, 150] }));
    const p = sim.s.people[0];
    visit(sim, 0);
    use(sim);
    tell(sim, { type: 'answer', choice: 0 });
    const { player } = sim.s;
    const base = { px: 0, py: 0, vx: 0, vy: 0, angle: 0, speed: 0 };
    sim.s.vehicles.push({
      ...base,
      id: 0,
      kind: 'truck',
      x: player.x,
      y: player.y + 20,
      hp: 100,
      fuel: 10,
      battery: 100,
      wheels: 4,
      engine: true,
      lights: false,
    } as unknown as Sim['s']['vehicles'][number]);
    player.vehicle = 0;
    tick(sim, 2);
    expect(p.state).toBe('carried');
    sim.s.vehicles[0].x += 300;
    player.x = sim.s.vehicles[0].x;
    tick(sim, 1);
    expect(p.x).toBe(sim.s.vehicles[0].x);
    player.vehicle = -1;
    tick(sim, 2);
    expect(p.state).toBe('follow');
    expect(Math.abs(p.x - player.x)).toBeLessThan(40);
  });
});

describe('bites', () => {
  it('stay a secret at first, show small signs and end badly', () => {
    const sim = start();
    chest(sim, { food: 30, water: 30 });
    const other = resident(sim, 0, 'rest');
    const p = resident(sim, 6, 'rest');
    p.bite = Bite.Hidden;
    p.biteDay = sim.s.day;
    until(sim, NIGHT_START - 100);
    expect(told(sim.s, 'people.noAppetite')).toBe(true);
    // The first word is an excuse, the second the truth.
    visit(sim, p.id);
    use(sim);
    expect(spoken(sim.s)).toContain(`people.sign.${p.who % LINES.sign}`);
    expect(p.bite).toBe(Bite.Hidden);
    use(sim);
    expect(sim.s.dialog).toMatchObject({ kind: 'bitten', id: p.id });
    expect(sim.s.dialog?.data).toMatchObject({ c0: 'room', c1: 'send', c2: 'wait', pills: '@people.noPills' });
    tell(sim, { type: 'answer', choice: 2 });
    expect(p.bite).toBe(Bite.Known);
    nextDawn(sim);
    expect(p.state).toBe('base');
    nightfall(sim);
    const mood = other.morale;
    sim.bus.clear();
    tick(sim, 60 * 160);
    expect(p.state).toBe('dead');
    expect(told(sim.s, 'people.moan')).toBe(true);
    expect(told(sim.s, 'people.turned')).toBe(true);
    const z = sim.s.zombies;
    expect([z.n, z.alive[0], ZOMBIE_KINDS[z.kind[0]]]).toEqual([1, 1, 'walker']);
    // The moan came first, so that nobody is taken by surprise.
    const seen: number[] = [];
    for (let e = 0; e < sim.bus.n; e++)
      if ([Ev.Groan, Ev.Lost].includes(sim.bus.type[e] as 30)) seen.push(sim.bus.type[e]);
    expect(seen).toEqual([Ev.Groan, Ev.Lost]);
    expect(sim.s.base.wall).toEqual([{ who: 6, role: 'stranger', day: 2 }]);
    expect(other.morale).toBeLessThanOrEqual(mood + MORALE.death);
  });

  it('are cured with antibiotics', () => {
    const sim = start();
    const p = resident(sim, 6, 'rest');
    p.bite = Bite.Known;
    p.biteDay = 1;
    sim.s.player.slots[1] = makeStack('antibiotic');
    // The question comes by itself as soon as the player stands before him.
    visit(sim, p.id);
    tick(sim, 60);
    expect(sim.s.dialog?.data).toMatchObject({ c0: 'treat', pills: '' });
    tell(sim, { type: 'answer', choice: 0 });
    expect(p.bite).toBe(Bite.None);
    expect(sim.s.player.slots[1]).toBeNull();
    nextDawn(sim);
    nextDawn(sim);
    expect(p.state).toBe('base');
  });

  it('are decided in the back room after two days', () => {
    let well = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const sim = start();
      sim.rng.story.next();
      for (let k = 0; k < seed; k++) sim.rng.story.next();
      const p = resident(sim, 6, 'guard');
      p.bite = Bite.Known;
      p.biteDay = 1;
      visit(sim, p.id);
      use(sim);
      tell(sim, { type: 'answer', choice: 0 });
      expect(p.bite).toBe(Bite.Shut);
      tell(sim, { type: 'job', person: p.id, job: 'repair' });
      expect(p.job).toBe('guard');
      sim.s.day = 3;
      sim.s.t = 43190;
      tick(sim, 20);
      if (p.state === 'base' && p.bite === Bite.None) well++;
      else expect([p.state, told(sim.s, 'people.fadedAway')]).toEqual(['dead', true]);
    }
    expect(well).toBeGreaterThan(5);
    expect(well).toBeLessThan(19);
  });
});

describe('the dead', () => {
  it('stay dead, on the wall and in the minds of the others', () => {
    const sim = start();
    chest(sim, { food: 9, water: 9 });
    const a = resident(sim, 0, 'rest');
    const b = resident(sim, 1, 'rest');
    hurtPerson(sim, a, 200);
    tick(sim, 1);
    expect(a.state).toBe('dead');
    expect(sim.s.base.wall).toEqual([{ who: 0, role: 'cook', day: 1 }]);
    // Orhan counts the shoes at the door: his fear comes on top.
    expect(b.morale).toBe(MORALE.start + MORALE.death - 10);
    expect(told(sim.s, 'people.fear.losing')).toBe(true);
    expect(fact(sim.s, a, 'lies')).toBe(1);
    nextDawn(sim);
    expect(a.x).toBeLessThan(0);
    expect(has(sim.s, 'food')).toBe(8);
    expect(people.name).toBe('people');
  });
});
