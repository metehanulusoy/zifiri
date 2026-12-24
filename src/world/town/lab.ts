import { Edge, Ground, MAP, Side } from '../grid.ts';
import { scatter } from './garden.ts';
import { build, signOn, sizeOf } from './shell.ts';
import { claim, eachTile, fenceSide, On, put, regionId, Use, type Rect, type Site } from './site.ts';

/** Half of the building is inside the rock; the only way in is the barred door at the front. */
export function layLab(s: Site): void {
  const rng = s.rng('lab');
  const region = regionId('lab');
  const { E, N, S, W } = Side;
  const apron: Rect = { x: 216, y: 219, w: 11, l: 14 };
  claim(s, apron, Use.Lot, Ground.Concrete);
  const size = sizeOf('lab', W, rng);
  const door = (size.l >> 1) - 1 + rng.int(3);
  const plan: Rect = { x: 227, y: 226 - (size.l >> 1), ...size };
  const pane = (at: number): { side: 3; at: number; kind: number }[] =>
    Math.abs(at - door) > 1 ? [{ side: W, at, kind: Edge.Bars }] : [];
  const b = build(
    s,
    {
      style: 'lab',
      region,
      ...plan,
      front: W,
      name: 'lab',
      openings: [
        { side: W, at: door, kind: Edge.Bars },
        ...[2, 4, 13, 15].flatMap(pane),
        { side: E, at: size.l - 5, kind: Edge.Door },
      ],
    },
    rng,
  );
  // A walled yard behind the building: a second way out that leads nowhere but into fresh air.
  const yard: Rect = { x: b.x + b.w, y: b.y + size.l - 7, w: 4, l: 5 };
  claim(s, yard, Use.Lot, Ground.Gravel);
  eachTile({ x: b.x - 1, y: b.y - 5, w: b.w + 11, l: b.l + 10 }, (i, x, y) => {
    const front = x < b.x + 1 && y >= b.y && y < b.y + b.l;
    if (s.use[i] === Use.Free && !front) s.use[i] = Use.Wall;
  });
  for (let k = 0; k < 2; k++)
    eachTile({ x: b.x - 2 - k, y: k ? b.y - 2 : b.y - 4, w: 1, l: 60 }, (i, _x, y) => {
      if (s.use[i] === Use.Free && (y < b.y - 1 || y > b.y + b.l) && y < b.y + b.l + 4 - k) s.use[i] = Use.Wall;
    });
  s.named.set('labDoor', { ...b, x: b.x, y: b.y + door, w: 1, l: 1, id: MAP * MAP + (b.y + door) * MAP + b.x });

  // The door looks like one more barred hole in the wall, so a lane and a board point at it.
  b.signs.push(signOn(b, W, 'GİRİLMEZ', 'brick2', 'snow', door - 2, true));
  claim(s, { x: apron.x, y: b.y + door - 1, w: apron.w, l: 3 }, Use.Way, Ground.Asphalt);
  for (let y = b.y + door - 1; y < b.y + door + 2; y++) for (const x of [225, 226]) s.w.mark[y * MAP + x] = 4;

  put(s, 'airShaft', yard.x + 0.8, yard.y + 0.8);
  put(s, 'crate', yard.x + 3, yard.y + 3.6, { variant: 1 });
  put(s, 'floodlight', 225.6, b.y + door - 3.4, { rot: 2 });
  put(s, 'floodlight', 225.6, b.y + door + 4.4, { rot: 2 });
  put(s, 'container', 219, 220.4, { rot: 0, variant: 3 });
  put(s, 'tank', 224.4, 230.8);
  put(s, 'transformer', 221, 231.4, { rot: 3, variant: 0 });
  put(s, 'sandbags', 218, 224.6, { rot: 0 });
  put(s, 'sandbags', 218, 229.4, { rot: 0 });
  put(s, 'truckWreck', 221.6, 229, { rot: rng.pick([0, 2] as const), variant: 1 });
  for (let k = 0; k < 6; k++)
    put(s, k % 2 ? 'airShaft' : 'roofVent', b.x + 3 + (k % 3) * 4, b.y + 4 + (k > 2 ? 8 : 0), {
      z: b.height,
      on: On.any,
      variant: 1,
    });
  put(s, 'dish', b.x + 2, b.y + 2, { z: b.height, on: On.any, rot: 2 });
  fenceSide(s, apron, W, Edge.Chain, k => rng.chance(0.06) || k === 12);
  fenceSide(s, apron, N, Edge.Chain, k => rng.chance(0.06) || k === 3);
  fenceSide(s, apron, S, Edge.Chain, k => rng.chance(0.06) || k === 5);
  scatter(s, { x: 210, y: 214, w: 16, l: 22 }, ['fern', 'bush', 'cone', 'fern'], 0.03, rng);
}
