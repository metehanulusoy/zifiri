import { beforeAll, describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { containerOf, isDarkRoom } from '../../src/sim/loot.ts';
import { lightAt } from '../../src/sim/light.ts';
import { Edge, edgeOf, MAP, TILE, type Prop, type Room, type World } from '../../src/world/grid.ts';
import { isOpenRoom } from '../../src/world/rooms.ts';
import { generateTown } from '../../src/world/town.ts';
import { testSim } from '../helpers.ts';
import { SIDES } from './rooms-kit.ts';

const roomOf = (w: World, p: { x: number; y: number }): number =>
  w.room[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)];

/** The rooms of the tea factory that have a certain piece of furniture in them. */
function roomsWith(w: World, kind: string): Room[] {
  const home = w.buildings.find(b => b.kind === 'teaFactory')!.id;
  const list = new Set(w.props.filter(p => p.building === home && p.kind === kind).map(p => roomOf(w, p)));
  return w.rooms.filter(r => list.has(r.id));
}

/** Everything on the border of a room that is no wall: what it is and whether it leads outside. */
function openings(w: World, r: Room): { kind: number; out: boolean }[] {
  const list: { kind: number; out: boolean }[] = [];
  for (let y = r.y; y < r.y + r.l; y++)
    for (let x = r.x; x < r.x + r.w; x++)
      for (const side of SIDES) {
        const next = (y + [-1, 0, 1, 0][side]) * MAP + x + [0, 1, 0, -1][side];
        const kind = edgeOf(w, x, y, side);
        if (w.room[next] === r.id || kind === Edge.Wall || kind === Edge.Partition) continue;
        list.push({ kind, out: w.building[next] !== r.building });
      }
  return list;
}

const boxesIn = (w: World, r: Room): Prop[] =>
  w.props.filter((p, i) => roomOf(w, p) === r.id && containerOf(w, i) !== null);

describe('the tea factory', () => {
  let towns: World[] = [];
  beforeAll(() => {
    towns = Array.from({ length: 24 }, (_, k) => generateTown(k + 1));
  });

  it('has a laboratory at the street windows, full of places to look for chemicals', () => {
    for (const w of towns) {
      const list = roomsWith(w, 'labBench');
      expect(list, `seed ${w.seed}`).toHaveLength(1);
      const [lab] = list;
      expect(openings(w, lab).filter(o => o.out && o.kind === Edge.Window).length).toBeGreaterThan(2);
      expect(isOpenRoom(w, lab), `seed ${w.seed}`).toBe(true);
      const chemist = w.props.filter((p, i) => roomOf(w, p) === lab.id && containerOf(w, i) === 'labCabinet');
      expect(chemist.length, `seed ${w.seed}`).toBeGreaterThan(3);
      // A sure find on top of what the seed rolls.
      const sure = [...w.gifts].filter(([, items]) => items.some(q => q.id === 'chem' && q.n >= 5));
      expect(sure.map(([k]) => roomOf(w, w.props[k]))).toEqual([lab.id]);
    }
  });

  it('lets its leaf turn brown in a room without a window or a door to the street', () => {
    let first = 0;
    for (const w of towns) {
      const list = roomsWith(w, 'teaRack');
      expect(list, `seed ${w.seed}`).toHaveLength(1);
      const [dark] = list;
      const ways = openings(w, dark);
      expect(ways.length).toBeGreaterThan(0);
      // Shut, not locked: no light falls in from the hall, but everybody gets in.
      for (const o of ways) expect(o, `seed ${w.seed}`).toEqual({ kind: Edge.Door, out: false });
      const boxes = boxesIn(w, dark);
      expect(boxes.length).toBeGreaterThan(2);
      for (const p of boxes) expect(isDarkRoom(w, w.props.indexOf(p))).toBe(true);
      const [hall] = roomsWith(w, 'teaRoller');
      if (dark.x === hall.x + hall.w || dark.x + dark.w === hall.x) first++;
    }
    // It lies next to the hall wherever the back door allows it.
    expect(first).toBeGreaterThan(towns.length / 2);
  });

  it('is black in there at noon, while the sun shines into the laboratory', () => {
    const [w] = towns;
    const sim = testSim({ seed: w.seed }, [], w);
    sim.s.t = DAY.dawn + DAY.day / 2;
    const seen = (r: Room): number[] => {
      const list: number[] = [];
      for (let y = r.y; y < r.y + r.l; y++)
        for (let x = r.x; x < r.x + r.w; x++) list.push(lightAt(sim, x * TILE + 8, y * TILE + 8));
      return list;
    };
    expect(Math.max(...seen(roomsWith(w, 'teaRack')[0]))).toBe(0);
    expect(Math.max(...seen(roomsWith(w, 'labBench')[0]))).toBeGreaterThan(0.3);
  });

  it('warns of that room on a sheet by the rollers', () => {
    for (const w of towns) {
      const note = w.spots.find(s => s.kind === 'note' && s.n === 14)!;
      expect(roomOf(w, note), `seed ${w.seed}`).toBe(roomsWith(w, 'teaRoller')[0].id);
    }
  });

  it('has neither of the two in the first edition of the town', () => {
    for (const seed of [1, 2, 3]) {
      const w = generateTown(seed, 1);
      expect([...roomsWith(w, 'labBench'), ...roomsWith(w, 'labCabinet'), ...roomsWith(w, 'teaRack')]).toEqual([]);
      expect([...w.gifts.values()].flat().some(q => q.id === 'chem')).toBe(false);
    }
  });
});
