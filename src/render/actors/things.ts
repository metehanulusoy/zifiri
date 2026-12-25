import { hash2f } from '../../core/rng.ts';
import { ITEMS, type ItemGroup } from '../../data/items.ts';
import type { Color } from '../../data/palette.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../../data/structures.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Drop, GameState, Shot, Structure, Vehicle } from '../../sim/state.ts';
import { EDGE_IS_WALL, MAP, TILE, type World } from '../../world/grid.ts';
import { FLAG } from '../color.ts';
import { PLAYER } from '../models/looks.ts';
import * as Small from '../models/small.ts';
import { lying } from '../models/person.ts';
import * as S from '../models/structures.ts';
import { bicycle, truck, type TruckParts } from '../models/vehicles.ts';
import type { Vox } from '../vox.ts';
import { Shade, type Behind } from './behind.ts';
import type { Cast } from './cast.ts';
import { bodyOf, heldOf, idle } from './figure.ts';
import type { Library } from './library.ts';

const QUARTER = Math.PI / 2;
const LAMP_VIEWS = 32;
const CAR_VIEWS = 48;

const BANDS: Record<ItemGroup, Color> = {
  material: 'bark',
  weapon: 'steel',
  ammo: 'mustard',
  medical: 'signgreen',
  food: 'orange',
  light: 'cream',
  thrown: 'red',
  mod: 'iron',
  gear: 'navy',
  quest: 'violet',
};

/** A model by name, the builder for it, and which way it looks. */
interface Shape {
  name: string;
  make: () => Vox;
  angle: number;
  views: number;
}

const still = (name: string, make: () => Vox, angle = 0): Shape => ({ name, make, angle, views: 16 });

const BLANKETS = ['blue', 'brick', 'signgreen'] as const;

/** Which model shows a structure in its present condition. `ghost` is used for the building preview. */
export function shapeOf(st: Structure): Shape {
  const def = STRUCTURES[st.kind];
  const harm = Math.min(4, Math.max(0, Math.floor((1 - st.hp / def.hp) * 5)));
  const edge = def.place === 'edge';
  const angle = edge ? (st.rot === 0 ? QUARTER : 0) : (st.rot % 4) * QUARTER;
  const seed = st.id % 5;
  const lit = st.on && st.powered;
  switch (st.kind) {
    case 'barricade':
      return still(`barricade${harm}/${seed}`, () => S.barricade(harm, seed), angle);
    case 'reinforced':
      return still(`reinforced${harm}/${seed}`, () => S.reinforced(harm, seed), angle);
    case 'steelWall':
      return still(`steel${harm}/${seed}`, () => S.steelWall(harm, seed), angle);
    case 'gate':
      return still(`gate${st.on ? 1 : 0}${harm}`, () => S.gate(st.on, harm), angle);
    case 'electricFence':
      return still(`fence${lit ? 1 : 0}${harm}`, () => S.electricFence(lit, harm), angle);
    case 'barbed':
      return still(`barbed${seed}${harm}`, () => S.barbed(seed, harm), angle);
    case 'spikes': {
      const left = Math.ceil(st.hp);
      return still(`spikes${left}`, () => S.spikes(left), angle);
    }
    case 'projector': {
      const warm = st.fuel > 0.3;
      return {
        name: `projector${warm ? 1 : 0}`,
        make: () => S.projector(warm),
        angle: st.angle,
        views: LAMP_VIEWS,
      };
    }
    case 'generator':
      return still(`generator${st.on ? 1 : 0}`, () => S.generator(st.on), angle);
    case 'turret':
      return still('turret', S.turretBase, angle);
    case 'rainCatcher': {
      const fill = Math.min(3, Math.floor(st.uses));
      return still(`rain${fill}`, () => S.rainCatcher(fill / 3), angle);
    }
    case 'garden': {
      const grown = st.uses >= 1 ? 4 : Math.min(3, Math.floor(st.uses * 4));
      return still(`garden${grown}/${seed}`, () => S.garden(grown / 4, seed), angle);
    }
    case 'workbench':
      return still(`bench${st.level}`, () => S.workbench(st.level), angle);
    case 'infirmary':
      return still('infirmary', S.infirmary, angle);
    case 'bed': {
      const color = BLANKETS[st.id % 3];
      return still(`bed${color}`, () => S.bed(color), angle);
    }
    case 'radio':
      return still(`radio${lit ? 1 : 0}`, () => S.radio(lit), angle);
    case 'campfire':
      return still(`fire${st.fuel > 0 ? 1 : 0}`, () => S.campfire(st.fuel > 0), angle);
    case 'chest':
      return still('chest', () => S.chest(false), angle);
    case 'torchStand':
      return still(`stand${st.fuel > 0 ? 1 : 0}`, () => S.torchStand(st.fuel > 0), angle);
  }
}

/** A structure that is only planned: whole, switched off. */
export function planned(kind: StructureKind, x: number, y: number, rot: number): Structure {
  return {
    id: 1,
    kind,
    x,
    y,
    rot,
    hp: STRUCTURES[kind].hp,
    on: false,
    powered: false,
    angle: rot * QUARTER,
    fuel: 0,
    level: 1,
    uses: 0,
    t: 0,
    store: null,
  };
}

/** Middle of a structure in world pixels. */
export function placeOf(st: { kind: StructureKind; x: number; y: number; rot: number }): { x: number; y: number } {
  if (STRUCTURES[st.kind].place === 'tile') return { x: st.x * TILE + 8, y: st.y * TILE + 8 };
  return st.rot === 0 ? { x: st.x * TILE + 8, y: st.y * TILE } : { x: st.x * TILE, y: st.y * TILE + 8 };
}

/** House walls are thick, so what is nailed to one is drawn on the side of it that the camera sees. */
const PROUD = 6;

export function shownAt(w: World, st: Structure, cos: number, sin: number): { x: number; y: number } {
  const at = placeOf(st);
  if (STRUCTURES[st.kind].place === 'tile') return at;
  const north = st.rot === 0;
  if (EDGE_IS_WALL[(north ? w.edgeN : w.edgeW)[st.y * MAP + st.x]] === 0) return at;
  if (north) at.y += cos > 0 ? PROUD : -PROUD;
  else at.x += sin > 0 ? PROUD : -PROUD;
  return at;
}

/** So near he knows where the things stand that he can use, in units of the world: four tiles. */
const HANDY = 64;
/** Nobody has to look for what only hurts. */
const TRAPS: readonly StructureKind[] = ['barbed', 'spikes'];

/** Has the player this place within a few steps, and in the same house? */
export function handy({ s, world }: Sim, x: number, y: number): boolean {
  const { player: p } = s;
  const house = (px: number, py: number): number =>
    world.building[Math.floor(py / TILE) * MAP + Math.floor(px / TILE)];
  return Math.hypot(x - p.x, y - p.y) < HANDY && house(x, y) === house(p.x, p.y);
}

const THINGS: Record<Shot['kind'], () => Vox> = {
  arrow: Small.arrow,
  acid: Small.spittle,
  molotov: () => Small.bottle('orange', true),
  pipebomb: () => Small.pipe(true),
  clock: Small.alarmClock,
  flare: () => Small.flareStick(true),
};

export class Things {
  private readonly lib: Library;

  constructor(lib: Library) {
    this.lib = lib;
  }

  private put(
    cast: Cast,
    s: Shape,
    view: number,
    x: number,
    y: number,
    lift = 0,
    behind: Behind | null = null,
  ): void {
    const sprite = this.lib.view(s.name, s.make, s.angle + view, s.views);
    const pal = this.lib.palette(s.name, s.make);
    cast.add(sprite, pal, x, y, lift, FLAG.SHADE);
    behind?.add(sprite, pal, x, y, lift, Shade.Thing);
  }

  /** `behind` is given for what the player can use from where he is: that shows through whatever hides it. */
  structure(cast: Cast, w: World, st: Structure, view: number, shake: number, behind: Behind | null): void {
    const { x, y } = shownAt(w, st, Math.cos(view), Math.sin(view));
    const wobble = shake > 0 ? Math.sin(shake * 60) * 1.4 : 0;
    // Things people built are swept clean: no snow on them.
    const shown = STRUCTURES[st.kind].place === 'edge' || TRAPS.includes(st.kind) ? null : behind;
    this.put(cast, shapeOf(st), view, x + wobble, y, 0, shown);
    if (st.kind === 'turret') {
      const on = st.powered && st.fuel > 0;
      const make = (): Vox => S.turretHead(on);
      this.put(cast, { name: `head${on ? 1 : 0}`, make, angle: st.angle, views: LAMP_VIEWS }, view, x, y);
    }
  }

  vehicle(cast: Cast | null, v: Vehicle, view: number, rides: boolean, load: number): Shape {
    let shape: Shape;
    if (v.kind === 'truck') {
      const parts: TruckParts = {
        body: 'red',
        lights: v.lights && (v.battery > 0 || v.engine),
        bumper: v.bumper,
        spot: v.spot,
        bigBed: v.bed,
        load,
        wreck: v.hp <= 0,
      };
      const name = `truck${Object.values(parts).join('')}`;
      shape = { name, make: () => truck(parts), angle: v.angle, views: CAR_VIEWS };
    } else {
      const make = (): Vox => bicycle(rides ? bodyOf(PLAYER, { ...idle(), kind: 'sit' }) : null);
      shape = { name: `bike${rides ? 1 : 0}`, make, angle: v.angle, views: CAR_VIEWS };
    }
    if (cast) this.put(cast, shape, view, v.x, v.y);
    return shape;
  }

  drop(cast: Cast, d: Drop, view: number, behind: Behind | null): void {
    const { id } = d.stack;
    const { group } = ITEMS[id];
    const turn = hash2f(d.x, d.y, 3) * 6.28;
    const held = heldOf(id);
    const put = (name: string, make: () => Vox): void =>
      this.put(cast, { name, make, angle: turn, views: 16 }, view, d.x, d.y, 0, behind);
    if (group === 'weapon') put(`lying${held}`, () => lying(held));
    else if (id === 'wood') put('firewood', Small.firewood);
    else {
      const band = BANDS[group];
      const boxed = group === 'ammo' || group === 'medical' || group === 'quest';
      put(`${boxed ? 'box' : 'sack'}${band}`, () =>
        boxed ? Small.box(group === 'medical' ? 'snow' : 'oak', band) : Small.sack(band),
      );
    }
  }

  shot(cast: Cast, s: Shot, x: number, y: number, view: number, time: number): void {
    const spin = s.kind === 'molotov' || s.kind === 'pipebomb' || s.kind === 'clock' ? time * 14 : 0;
    const angle = Math.atan2(s.vy, s.vx) + spin;
    this.put(
      cast,
      { name: `shot${s.kind}`, make: THINGS[s.kind], angle, views: 16 },
      view,
      x,
      y,
      Math.max(0, Math.round(s.z)),
    );
  }

  /** What burns, ticks or blinks on the ground. */
  patches(cast: Cast, s: GameState, view: number, time: number): void {
    for (const q of s.patches) {
      if (q.kind === 'clock') {
        const jump = Math.sin(time * 50) > 0 ? 1 : 0;
        this.put(cast, still('shotclock', Small.alarmClock), view, q.x, q.y, jump);
      } else if (q.kind === 'candle')
        this.put(
          cast,
          still('candle', () => Small.candle(true)),
          view,
          q.x,
          q.y,
        );
      else if (q.kind === 'flare')
        this.put(
          cast,
          still('shotflare', () => Small.flareStick(true)),
          view,
          q.x,
          q.y,
        );
      else if (q.kind === 'bomb') {
        const lit = Math.sin(time * (q.t < 1 ? 40 : 18)) > 0;
        this.put(
          cast,
          still(`bomb${lit ? 1 : 0}`, () => Small.pipe(lit)),
          view,
          q.x,
          q.y,
        );
      }
    }
  }

  /** Small things of the story and the sky. */
  small(
    cast: Cast,
    name: string,
    make: () => Vox,
    x: number,
    y: number,
    z: number,
    angle: number,
    view: number,
  ): void {
    this.put(cast, { name, make, angle, views: 16 }, view, x, y, Math.min(190, Math.round(z)));
  }
}

/** Sparks and smoke come from these places on the models. */
export const EXHAUST = { generator: { x: -6, y: 0, z: 13 }, truck: { x: -20, y: 5, z: 4 } } as const;
export const BURN_LEFT = BUILD.campfirePerWood;
