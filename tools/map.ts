/**
 * Top-down picture of a whole generated map, for checking the layout.
 *   node tools/map.ts out.png [seed] [ground | region | walk] [pixels per tile]
 */
import { BASE, type Color } from '../src/data/palette.ts';
import { REGION_KEYS } from '../src/data/regions.ts';
import { PROPS, type PropDef } from '../src/data/props.ts';
import { drawText, type Surface } from '../src/render/font.ts';
import { Edge, Ground, MAP, TILE, type World } from '../src/world/grid.ts';
import { drivable, walkable } from '../src/world/reach.ts';
import { generateTown } from '../src/world/town.ts';
import { savePng } from './lib/png.ts';

const [, , out = 'plans/town-map.png', seed = '1', mode = 'ground', zoom = '4'] = process.argv;
const K = Number(zoom);

const rgb = (c: Color, k = 1): number => {
  const v = BASE[c];
  const f = (n: number): number => Math.min(255, Math.round(n * k));
  return (0xff000000 | (f(v & 255) << 16) | (f((v >> 8) & 255) << 8) | f(v >> 16)) >>> 0;
};

const GROUND: Record<number, number> = {
  [Ground.Grass]: rgb('leaf'),
  [Ground.Forest]: rgb('moss'),
  [Ground.Dirt]: rgb('bark', 1.2),
  [Ground.Mud]: rgb('bark', 0.8),
  [Ground.Asphalt]: rgb('iron'),
  [Ground.Sidewalk]: rgb('felt'),
  [Ground.Yard]: rgb('feltd', 1.2),
  [Ground.Gravel]: rgb('steel'),
  [Ground.Sand]: rgb('sand'),
  [Ground.Water]: rgb('water'),
  [Ground.Tea]: rgb('umber', 1.3),
  [Ground.Field]: rgb('olive'),
  [Ground.Rock]: rgb('slate'),
  [Ground.Plank]: rgb('oak'),
};
const REGION_INK: Color[] = [
  'snow',
  'red',
  'mustard',
  'peach',
  'sky',
  'pine3',
  'steel',
  'lime',
  'rose',
  'olive',
  'violet',
  'teal',
];
const EDGES: Record<number, number> = {
  [Edge.Fence]: rgb('wood'),
  [Edge.Chain]: rgb('ash'),
  [Edge.StoneWall]: rgb('bone'),
  [Edge.Hedge]: rgb('pine1'),
  [Edge.Gate]: rgb('red'),
  [Edge.GateOpen]: rgb('orange'),
};

function draw(w: World): Surface {
  const size = MAP * K;
  const px = new Uint32Array(size * size);
  const start = w.spots.find(q => q.kind === 'start');
  const from = start ? (start.y >> 4) * MAP + (start.x >> 4) : 143 * MAP + 128;
  const walk = mode === 'walk' ? walkable(w, from) : null;
  const drive = mode === 'walk' ? drivable(w, 143 * MAP + 130) : null;
  const dot = (x: number, y: number, c: number, n = 1): void => {
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++)
        if (x + i >= 0 && y + j >= 0 && x + i < size && y + j < size) px[(y + j) * size + x + i] = c;
  };
  for (let ty = 0; ty < MAP; ty++)
    for (let tx = 0; tx < MAP; tx++) {
      const i = ty * MAP + tx;
      let c = GROUND[w.ground[i]] ?? rgb('oak', 0.8);
      const b = w.building[i];
      if (b) c = rgb(w.buildings[b - 1].roofColor, 1.15);
      if (mode === 'region' && w.region[i]) c = rgb(REGION_INK[w.region[i]], b ? 0.6 : 1);
      if (drive && walk) c = drive[i] ? rgb('sky') : walk[i] ? rgb('lime') : rgb('ink');
      dot(tx * K, ty * K, c, K);
    }
  for (const p of w.props) {
    if (p.z > 0) {
      if (p.kind === 'pine') dot(((p.x * K) / TILE) | 0, ((p.y * K) / TILE) | 0, rgb('pine1', 0.8), 2);
      continue;
    }
    const def = (PROPS as Record<string, PropDef | undefined>)[p.kind];
    const c = MARK[p.kind] ?? (def?.loot ? rgb('gold') : def?.block ? rgb('ink') : rgb('snow', 0.8));
    dot(((p.x * K) / TILE) | 0, ((p.y * K) / TILE) | 0, c, def && def.block > 0 ? 2 : 1);
  }
  for (let ty = 0; ty < MAP; ty++)
    for (let tx = 0; tx < MAP; tx++) {
      const i = ty * MAP + tx;
      const wall = (k: number): number => EDGES[k] ?? (k === Edge.Wall ? rgb('ink') : k === 0 ? 0 : rgb('gold'));
      const n = wall(w.edgeN[i]);
      const e = wall(w.edgeW[i]);
      for (let k = 0; k < K; k++) {
        if (n) dot(tx * K + k, ty * K, n);
        if (e) dot(tx * K, ty * K + k, e);
      }
    }
  const s: Surface = { w: size, h: size, px };
  for (const q of w.spots)
    dot(((q.x * K) / TILE) | 0, ((q.y * K) / TILE) | 0, rgb(q.kind === 'nest' ? 'blood' : 'violet'), 2);
  if (mode === 'region')
    for (const a of w.areas)
      drawText(s, REGION_KEYS[a.id - 1], (a.x + a.w / 2 - 8) * K, (a.y + a.l / 2) * K, rgb('ink'), 2, rgb('snow'));
  return s;
}

const MARK: Record<string, number> = {
  pine: rgb('pine1'),
  tree: rgb('pine2'),
  deadTree: rgb('bark'),
  hazel: rgb('pine3'),
  fruitTree: rgb('orange'),
  tea: rgb('lime'),
  crag: rgb('slate', 1.3),
  bluff: rgb('slate', 1.2),
  massif: rgb('slate', 1.1),
  ledge: rgb('steel'),
};

const t0 = performance.now();
const world = generateTown(Number(seed));
const ms = performance.now() - t0;
const s = draw(world);
savePng(out, s.px, s.w, s.h);
console.log(
  `${out}: seed ${seed}, ${ms.toFixed(0)} ms, ${world.buildings.length} buildings, ${world.rooms.length} rooms, ` +
    `${world.props.length} props, ${world.spots.length} spots, ${world.lamps.length} lamps`,
);
