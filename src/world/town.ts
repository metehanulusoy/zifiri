import { createWorld, Edge, MAP, setEdge, Side, TOWN_PLAN, type World } from './grid.ts';
import { furnishBuilding } from './rooms.ts';
import { layCheckpoint } from './town/checkpoint.ts';
import { dressStreets, layCommons } from './town/dress.ts';
import { buildRock, closeValley } from './town/edge.ts';
import { hideGifts } from './town/gifts.ts';
import { layHomes } from './town/homes.ts';
import { layHospital } from './town/hospital.ts';
import { layIndustry } from './town/industry.ts';
import { layLab } from './town/lab.ts';
import { layMarket } from './town/market.ts';
import { openMarks } from './town/marks.ts';
import { markOutdoors } from './town/outdoors.ts';
import { paintRegions } from './town/plan.ts';
import { laySchool } from './town/school.ts';
import { openSite } from './town/site.ts';
import { layStation, stationDice, YARD } from './town/station.ts';
import { markStory } from './town/story.ts';
import { layStreets } from './town/streets.ts';
import { layTea } from './town/tea.ts';
import { carveWater, layFall, layGround } from './town/terrain.ts';
import { dressRoofs } from './town/tops.ts';
import { layTower } from './town/tower.ts';
import { layTracks } from './town/tracks.ts';
import { layLandslide, layWilds } from './town/wilds.ts';
import { growWoods } from './town/woods.ts';

/** The whole map for a seed. The same seed and the same edition of the town give the same map in every browser. */
export function generateTown(seed: number, plan = TOWN_PLAN): World {
  const s = openSite(createWorld(seed, plan));
  // Land and ways first: everything else keeps clear of them.
  layGround(s);
  paintRegions(s);
  layStreets(s);
  layTracks(s);
  carveWater(s);
  // Quarter by quarter, each with its own random stream.
  layStation(s);
  layMarket(s);
  layHomes(s);
  laySchool(s);
  layHospital(s);
  layIndustry(s);
  layTea(s);
  layCheckpoint(s);
  layTower(s);
  layLab(s);
  layWilds(s);
  layLandslide(s);
  layFall(s);
  // What is left over becomes rock and forest.
  closeValley(s);
  buildRock(s, s.rng('rock'));
  for (const b of s.w.buildings)
    furnishBuilding(s.w, b, b.kind === 'station' ? stationDice(s, b) : s.rng('room:' + b.id));
  dressStreets(s);
  layCommons(s);
  growWoods(s);

  // The laboratory counts as open while places are looked for, or nobody could reach the ones inside.
  const door = s.named.get('labDoor')!;
  setEdge(s.w, door.x, door.y, Side.W, Edge.Door);
  const m = openMarks(s, (YARD.y + 4) * MAP + YARD.x + 8);
  dressRoofs(m);
  markStory(m);
  markOutdoors(m);
  hideGifts(m);
  setEdge(s.w, door.x, door.y, Side.W, Edge.Bars);
  return s.w;
}
