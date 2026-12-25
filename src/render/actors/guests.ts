import { animalsOf } from '../../sim/animals.ts';
import { omenOf, type Omen } from '../../sim/happenings/omen.ts';
import { collectShows, type Show } from '../../sim/happenings/show.ts';
import type { Sim } from '../../sim/sim.ts';
import { BASE } from '../../data/palette.ts';
import type { Sprite } from '../bake.ts';
import { FLAG, hex, tintPalette } from '../color.ts';
import { BAYER } from '../composite.ts';
import { animalShape } from '../models/animals.ts';
import type { Glow } from '../lights.ts';
import { shepherd } from '../models/shepherd.ts';
import { aidBox, candle, flagPeg, helicopter, paper, parachute, sampleTube } from '../models/small.ts';
import type { Camera } from '../camera.ts';
import type { Vox } from '../vox.ts';
import type { Cast } from './cast.ts';
import type { Folk } from './folk.ts';
import type { Library } from './library.ts';
import { Outdoors } from './outdoors.ts';
import type { Particles } from '../fx/particles.ts';

const CANDLE = [220, 160, 80] as const;
const TUBE = [60, 130, 50] as const;
const SEARCHLIGHT = [150, 160, 190] as const;

/** The Shepherd from far away: next to nothing but his outline, and two pale eyes. */
const DUSKY = 0x120e1c;
const EYES = (hex(BASE.sky) | (FLAG.GLOW << 24)) >>> 0;
/** Seconds the bell keeps his staff in the air. */
const STROKE = 0.45;

/** Animals, and everything the story puts into the town: the helicopter, the trader, a note on a table. */
export class Guests {
  private readonly lib: Library;
  private readonly folk: Folk;
  /** Lights that came with the guests of this frame. */
  readonly glows: Glow[] = [];
  private readonly outdoors: Outdoors;
  private time = 0;

  constructor(lib: Library, folk: Folk, parts: Particles) {
    this.lib = lib;
    this.folk = folk;
    this.outdoors = new Outdoors(lib, parts);
  }

  private put(
    cast: Cast,
    name: string,
    make: () => Vox,
    x: number,
    y: number,
    z: number,
    angle: number,
    views: number,
  ): void {
    cast.add(this.lib.view(name, make, angle, views), this.lib.palette(name, make), x, y, z, FLAG.SHADE);
  }

  private glow(x: number, y: number, radius: number, color: readonly number[]): void {
    this.glows.push({ x, y, radius, color });
  }

  draw(sim: Sim, cast: Cast, cam: Camera, alpha: number, time: number, dt: number): void {
    this.time = time;
    this.glows.length = 0;
    this.outdoors.draw(sim, cast, cam, time, dt);
    for (const a of animalsOf(sim)) {
      if (!cam.sees(a.x, a.y, 30, 60 + a.z)) continue;
      const q = animalShape(a);
      const x = a.px + (a.x - a.px) * alpha;
      const y = a.py + (a.y - a.py) * alpha;
      this.put(cast, q.name, q.make, x, y, a.z, q.angle + cam.angle, q.views);
    }
    const he = omenOf(sim);
    if (he && he.gone < 1 && cam.sees(he.x, he.y, 40, 90)) this.omen(sim, cast, he, cam.angle);
    const shows = collectShows(sim);
    for (let i = 0; i < shows.n; i++) {
      const q = shows.list[i];
      if (cam.sees(q.x, q.y, 90, 120 + q.z)) this.show(cast, q, cam.angle);
    }
  }

  private omen(sim: Sim, cast: Cast, he: Omen, view: number): void {
    const { player: p } = sim.s;
    const up = he.rung < STROKE;
    // Towards the player, and even more towards whoever sits in front of the picture: his eyes must be seen.
    const to = Math.atan2(p.y - he.y, p.x - he.x) + view;
    const angle = Math.atan2(Math.sin(to) + 1.2, Math.cos(to));
    const name = `omen${up ? 1 : 0}`;
    const make = (): Vox => shepherd(0, up, false);
    const sprite = this.lib.view(name, make, angle, 16);
    const pal = this.lib.derived(name, () => {
      const own = this.lib.palette(name, make);
      return tintPalette(own, DUSKY, 0.58).map((c, i) => (own[i] >>> 24 >= FLAG.GLOW ? EYES : c));
    });
    const share = Math.min(1, he.t / 0.9) * (1 - he.gone);
    cast.add(share < 1 ? thinned(sprite, share) : sprite, pal, he.x, he.y, 0, FLAG.SHADE);
  }

  private show(cast: Cast, q: Show, view: number): void {
    const { x, y, z, t } = q;
    const angle = q.angle + view;
    switch (q.kind) {
      case 'helicopter': {
        const beat = Math.floor(t * 24) & 1;
        this.put(cast, `heli${beat}`, () => helicopter(beat), x, y, z, angle, 24);
        this.glow(x + Math.cos(q.angle) * 40, y + Math.sin(q.angle) * 40, 150, SEARCHLIGHT);
        break;
      }
      case 'parachute':
        this.put(cast, 'chute', parachute, x, y, z, Math.sin(t * 1.7) * 0.3 + view, 16);
        break;
      case 'aidBox':
        this.put(cast, 'aidBox', aidBox, x, y, z, angle, 16);
        break;
      case 'paper':
        this.put(cast, 'paper', paper, x, y, z, angle, 16);
        break;
      case 'sample':
        this.put(cast, 'sample', sampleTube, x, y, z, angle, 8);
        this.glow(x, y, 34, TUBE);
        break;
      case 'dog': {
        const stance = t > 0 ? 'walk' : q.n === 1 ? 'sit' : 'stand';
        const phase = t > 0 ? t * 8 : this.time * 3.6;
        const shape = animalShape({ kind: 'dog', stance, phase, look: 0, angle: q.angle });
        this.put(cast, shape.name, shape.make, x, y, z, shape.angle + view, shape.views);
        break;
      }
      case 'trader': {
        const { sprite, pal } = this.folk.trader(t > 0, t, angle);
        cast.add(sprite, pal, x, y, z, FLAG.SHADE);
        break;
      }
      case 'job': {
        const wave = Math.floor(this.time * 4) & 3;
        this.put(cast, `peg${wave}`, () => flagPeg(wave), x + 10, y + 6, z, view, 8);
        break;
      }
      case 'window':
        this.put(cast, 'candle1', () => candle(true), x, y, z, angle, 4);
        this.glow(x, y, 74, CANDLE);
        break;
    }
  }
}

/** Lets only some pixels of a sprite through, so that a figure can come out of the dark and go back into it. */
function thinned(s: Sprite, share: number): Sprite {
  const idx = s.idx.map((c, i) => (BAYER[((((i / s.w) | 0) & 3) << 2) | ((i % s.w) & 3)] < share * 16 ? c : 0));
  return { ...s, idx, shadow: null };
}
