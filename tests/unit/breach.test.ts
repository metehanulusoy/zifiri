import { describe, expect, it } from 'vitest';
import { t } from '../../src/i18n/index.ts';
import { breach } from '../../src/sim/breach.ts';
import { edgeStructure, setEdgeKind, TILES } from '../../src/sim/gridmap.ts';
import { hurtEdge, hurtStructure } from '../../src/sim/hurt.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim, testWorld } from '../helpers.ts';

const LIST = [breach];
const SOUTH = (HOUSE.y + HOUSE.l) * MAP;
const DOOR = SOUTH + 103;
const PANE = SOUTH + 105;

/** The base of the tests is the house itself, and its only room is told apart by its number. */
function home(): Sim {
  const w = testWorld();
  for (let y = HOUSE.y; y < HOUSE.y + HOUSE.l; y++) w.room.fill(1, y * MAP + HOUSE.x, y * MAP + HOUSE.x + HOUSE.w);
  const sim = testSim({}, LIST, w);
  sim.s.t = NIGHT_START + 3600;
  sim.s.player.x = sim.s.base.x;
  sim.s.player.y = sim.s.base.y;
  return sim;
}
const go = (sim: Sim, seconds: number): void => run(sim, Math.round(seconds * 60), {}, LIST);
const said = (sim: Sim): string[] => sim.s.news.splice(0).map(n => t(n.key, n.args));
function smash(sim: Sim, key: number): void {
  hurtEdge(sim, key, 9999);
  go(sim, 1 / 60);
}
/** Nobody of the horde has been near for a while. */
function pause(sim: Sim): void {
  sim.s.base.traceT = 60;
  go(sim, 1);
  sim.s.base.traceT = 0;
}

describe('a hole in the house', () => {
  it('is told with its name when the door or the window gives way', () => {
    const sim = home();
    smash(sim, DOOR);
    expect(said(sim)).toEqual(['Salon kapısı kırıldı.']);
    smash(sim, PANE);
    expect(said(sim)).toEqual(['Salon penceresi kırıldı.']);
  });

  it('is told once more in the pause, and then no more', () => {
    const sim = home();
    smash(sim, DOOR);
    smash(sim, PANE);
    said(sim);
    go(sim, 20);
    expect(said(sim)).toEqual([]);
    pause(sim);
    expect(said(sim)).toEqual(['Salon kapısı hâlâ açık. Barikat kur.', 'Salon penceresi hâlâ açık. Barikat kur.']);
    pause(sim);
    expect(said(sim)).toEqual([]);
  });

  it('is not mentioned in the pause when a wall stands in it by then', () => {
    const sim = home();
    smash(sim, DOOR);
    said(sim);
    place(sim, 'barricade', 103, HOUSE.y + HOUSE.l);
    pause(sim);
    expect(said(sim)).toEqual([]);
  });

  it('counts when the barricade in it falls, but not when a sound door is still behind it', () => {
    const sim = home();
    for (const key of [DOOR, PANE]) place(sim, 'barricade', key % MAP, HOUSE.y + HOUSE.l);
    setEdgeKind(sim, DOOR, Edge.DoorOpen);
    for (const key of [PANE, DOOR]) hurtStructure(sim, edgeStructure(sim, key)!, 9999);
    go(sim, 1 / 60);
    expect(said(sim)).toEqual(['Salon kapısı açık, barikat yıkıldı.']);
  });

  it('does not come twice in one wave for a door with three wings', () => {
    const sim = home();
    for (const x of [100, 101, 102]) setEdgeKind(sim, SOUTH + x, Edge.Garage);
    for (const x of [100, 101, 102]) smash(sim, SOUTH + x);
    expect(said(sim)).toEqual(['Garaj kapısı kırıldı.']);
  });

  it('waits for whoever is far away until he is back', () => {
    const sim = home();
    sim.s.player.x -= 60 * TILE;
    smash(sim, DOOR);
    pause(sim);
    expect(said(sim)).toEqual([]);
    sim.s.player.x += 60 * TILE;
    pause(sim);
    expect(said(sim)).toEqual(['Salon kapısı hâlâ açık. Barikat kur.']);
  });

  it('is nobody’s business in another house or between two rooms', () => {
    const sim = home();
    const inner = 103 * MAP + 103 + TILES;
    setEdgeKind(sim, inner, Edge.Door);
    smash(sim, inner);
    sim.s.base.x -= 40 * TILE;
    sim.s.player.x -= 40 * TILE;
    smash(sim, DOOR);
    expect(said(sim)).toEqual([]);
  });
});
