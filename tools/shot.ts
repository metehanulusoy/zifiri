/**
 * Pictures of the static scenery without a browser.
 *   node tools/shot.ts out.png <tile x> <tile y> [turn 0-7] [day|night|rain|snow|fog] [seed | street] [building id to open]
 */
import { generateTown } from '../src/world/town.ts';
import { AMBIENT } from '../src/data/palette.ts';
import { TILT } from '../src/render/bake.ts';
import { BAYER, Compositor, type Mood } from '../src/render/composite.ts';
import { Frame } from '../src/render/frame.ts';
import { LightMap } from '../src/render/lightmap.ts';
import { Scenery } from '../src/render/scenery.ts';
import { savePng } from './lib/png.ts';
import { targetStreet } from '../src/world/street.ts';

const [, , out = 'plans/shot.png', cx = '128', cy = '128', turn = '0', when = 'day', seed = '1', open = '0'] =
  process.argv;
const W = 480;
const H = 270;
const world = seed === 'street' ? targetStreet() : generateTown(Number(seed));
const scenery = new Scenery(world);
scenery.setTurn(Number(turn));
const frame = new Frame();
frame.resize(W, H);
const a = scenery.angle;
const x = Number(cx) * 16;
const y = Number(cy) * 16;
const u0 = Math.floor(x * Math.cos(a) - y * Math.sin(a) - W / 2);
const v0 = Math.floor((x * Math.sin(a) + y * Math.cos(a)) * TILT - H / 2);
scenery.draw(frame, u0, v0, 99);
const fade = new Uint8Array(256);
if (Number(open) > 0) fade[Number(open)] = 16;
scenery.drawUpper(frame, u0, v0, fade, BAYER);
const lights = new LightMap();
lights.begin(u0, v0, W, H, a);
const night = when === 'night';
const mood: Mood = {
  sky: night ? AMBIENT.night : AMBIENT.day,
  indoor: night ? AMBIENT.indoorNight : [150, 150, 160],
  haze: 40,
  fog: when === 'fog' ? 150 : 0,
  fogColor: [150, 160, 180],
  reach: 240,
  veil: 0,
  flash: 0,
  wet: when === 'rain' ? 4 : 0,
  snow: when === 'snow' ? 150 : 0,
};
const px = new Uint32Array(W * H);
new Compositor().run(frame, lights, mood, u0, v0, 0, px, night);
savePng(out, px, W, H, 3);
console.log(out, 'centre tile', cx, cy, 'building', world.building[Number(cy) * 256 + Number(cx)]);
