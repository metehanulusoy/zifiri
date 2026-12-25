import type { Settings } from '../app/settings.ts';
import { t } from '../i18n/index.ts';
import { showPerson } from '../sim/people.ts';
import type { Sim } from '../sim/sim.ts';
import type { Vehicle } from '../sim/state.ts';
import { MAP, TILE } from '../world/grid.ts';
import { Cast } from './actors/cast.ts';
import { Dead } from './actors/dead.ts';
import { Folk } from './actors/folk.ts';
import { Guests } from './actors/guests.ts';
import { Horde } from './actors/horde.ts';
import { Library } from './actors/library.ts';
import { Things } from './actors/things.ts';
import type { Sprite } from './bake.ts';
import { Camera, TURNS } from './camera.ts';
import { FLAG, rimmed } from './color.ts';
import { BAYER, Compositor } from './composite.ts';
import type { Surface } from './font.ts';
import { Frame, type Hero } from './frame.ts';
import { Blows } from './fx/blows.ts';
import { Decals } from './fx/decals.ts';
import { flames } from './fx/flames.ts';
import { Life, smoulder } from './fx/life.ts';
import { Particles } from './fx/particles.ts';
import { Prints } from './fx/prints.ts';
import { Effects } from './fx/react.ts';
import { Vignette, Weather } from './fx/weather.ts';
import { drawPlan, type Plan } from './ghost.ts';
import type { Box } from './hud/edges.ts';
import { blend, INK, paint } from './hud/ink.ts';
import { LightMap } from './lightmap.ts';
import { Lights } from './lights.ts';
import { pools } from './pools.ts';
import { Sky } from './mood.ts';
import { Scenery } from './scenery.ts';
import { Signs, type AimDots } from './signs.ts';
import { closeIn, curtain, dissolve } from './veils.ts';

/** What the application adds to a picture. */
export interface StageView {
  settings: Settings;
  /** Less movement was asked for, by the system or in the settings. */
  calm: boolean;
  /** Where the picture leans, in world pixels. */
  leadX: number;
  leadY: number;
  /** 0 high, 1 medium, 2 low. */
  quality: 0 | 1 | 2;
  plan: Plan | null;
  key: string;
  /** Size of the letters in the world, 1 or 2. */
  text: number;
  /** The picture behind the main menu: no signs, and the camera goes its own way. */
  menu: { x: number; y: number } | null;
  /** Shown when a stick aims instead of a mouse. */
  aim: AimDots | null;
  /** Parts of the picture that words cover. */
  taken?: readonly Box[];
  /** A page lies over the picture. */
  covered?: boolean;
  /** How strongly a burning quarter colours the sky, 0..1. */
  fire: number;
}

/** Baked pictures that outlive a single game. */
export class Stock {
  readonly lib = new Library();
  readonly horde = new Horde(new Dead());
}

const HERO = { left: 40, right: 52, up: 62, down: 30 } as const;
const CAR = { left: 52, right: 62, up: 66, down: 46 } as const;
const MY_RIM = 0xb98a4a;
/** A turn of the camera waits at most so many seconds for its picture; what is missing then is drawn at once. */
const PATIENCE = 0.8;
/** Milliseconds of a quiet picture for chunks that nobody sees yet: around this one, and seen from the next sides. */
const AHEAD = { rim: 4, side: 2 } as const;
/** The camera stands still when it has not left a circle of so many pixels for so many seconds. */
const STILL = { reach: 24, after: 0.4 } as const;
const PARTS = [1400, 900, 480] as const;
const SHARE = [1, 0.7, 0.45] as const;

/** Draws the running game into plain pixels. Knows nothing about the page, so tools can take pictures with it. */
export class Stage {
  readonly cam = new Camera();
  readonly out: Surface = { w: 0, h: 0, px: new Uint32Array(0) };
  readonly hero: Hero = { px: new Uint32Array(0), w: 0, h: 0, x: 0, y: 0, shown: false, body: null };
  readonly sim: Sim;
  readonly fx: Effects;
  readonly horde: Horde;
  readonly lib: Library;
  readonly scenery: Scenery;
  readonly sky = new Sky();
  private readonly frame = new Frame();
  private readonly map = new LightMap();
  private readonly compositor = new Compositor();
  private readonly decals = new Decals();
  private readonly prints = new Prints();
  private readonly parts = new Particles(this.decals);
  private readonly lights = new Lights();
  private readonly blows = new Blows();
  private readonly folk: Folk;
  private readonly things: Things;
  private readonly guests: Guests;
  private readonly cast: Cast;
  private readonly life: Life;
  private readonly weather = new Weather();
  private readonly vignette = new Vignette();
  readonly signs = new Signs();
  /** How far each roof has dissolved, 0..16. */
  private readonly fade = new Uint8Array(256);
  private readonly open = new Float32Array(256);
  private tmp = new Uint32Array(0);
  private before = new Uint32Array(0);
  private saveC = new Uint32Array(0);
  private saveZ = new Uint8Array(0);
  private inside = 0;
  private count = 0;
  /** Seconds since the lamps were worked out last. */
  private unlit = 0;
  /** The house with the names of the dead on its walls, and how many there are. */
  private readonly wall = { x: -1, y: -1, n: 0 };
  /** The side the player asked for, how long he has been waiting for it, and which way he turned to get there. */
  private wanted = 0;
  private waited = 0;
  private way = 1;
  /** Where the camera stands, and for how many seconds. */
  private readonly rest = { x: 0, y: 0, t: 0 };
  time = 0;

  constructor(sim: Sim, stock = new Stock()) {
    this.sim = sim;
    this.lib = stock.lib;
    this.horde = stock.horde;
    this.folk = new Folk(this.lib);
    this.things = new Things(this.lib);
    this.guests = new Guests(this.lib, this.folk, this.parts);
    this.scenery = new Scenery(sim.world, this.decals);
    this.cast = new Cast(sim.world);
    this.life = new Life(sim.world, this.lib);
    this.fx = new Effects(this.parts, this.decals, this.lights, this.folk, this.cam, this.scenery);
    this.sky.settle(sim.s);
    this.cam.jump(sim.s.player.x, sim.s.player.y);
  }

  /** Looks from another side at once, for tools and the start of a game. */
  look(turn: number): void {
    this.cam.setTurn(turn);
    this.wanted = this.cam.turn;
  }

  resize(w: number, h: number): void {
    if (w === this.out.w && h === this.out.h) return;
    this.out.w = this.cam.w = w;
    this.out.h = this.cam.h = h;
    this.out.px = new Uint32Array(w * h);
    this.tmp = new Uint32Array(w * h);
    this.before = new Uint32Array(w * h);
    this.frame.resize(w, h);
  }

  /** Whoever dies here gets his name on the wall of the house. */
  private remember(): void {
    const { base } = this.sim.s;
    const { wall } = this;
    if (base.wall.length === wall.n && base.x === wall.x && base.y === wall.y) return;
    Object.assign(wall, { x: base.x, y: base.y, n: base.wall.length });
    const { building, buildings } = this.sim.world;
    const id = building[Math.floor(base.y / TILE) * MAP + Math.floor(base.x / TILE)];
    this.scenery.write(
      buildings[id - 1] ?? null,
      base.wall.map(q => t(`who.${q.who}.name`)),
    );
  }

  /** Asks for a view from another side, in eighths. The change comes when its picture is ready. */
  turn(by: number): void {
    this.wanted = (this.wanted + by + TURNS) % TURNS;
    this.waited = 0;
    this.way = Math.sign(by);
  }

  /** Works on the picture from one of the sides. True when all of it is there. */
  private side(turn: number, ms: number): boolean {
    const { cam } = this;
    const { u, v } = cam.corner((turn + TURNS) % TURNS);
    return this.scenery.prepare((turn + TURNS) % TURNS, u - 8, v - 8, cam.w + 16, cam.h + 16, ms);
  }

  /**
   * What is left of a quiet picture goes into the rim around it, so that walking never waits. While the camera stands
   * still, the two sides next to this one get ready too, and a turn needs no time at all.
   */
  private ahead(dt: number, sides: boolean): void {
    const { cam, rest, way } = this;
    if (Math.hypot(cam.midX - rest.x, cam.midY - rest.y) > STILL.reach)
      Object.assign(rest, { x: cam.midX, y: cam.midY, t: 0 });
    rest.t += dt;
    if (!this.scenery.prepare(cam.turn, cam.u0 - 64, cam.v0 - 48, cam.w + 128, cam.h + 96, AHEAD.rim)) return;
    if (!sides || rest.t < STILL.after) return;
    if (this.side(cam.turn + way, AHEAD.side)) this.side(cam.turn - way, AHEAD.side);
  }

  /** Prepares the wanted side a little in every frame and changes over with the old picture as a cross-fade. */
  private approach(dt: number): void {
    const { cam, wanted } = this;
    if (wanted === cam.turn) return;
    this.waited += dt;
    // The longer it takes, the more of every picture goes into it.
    if (!this.side(wanted, 7 + this.waited * 20) && this.waited < PATIENCE) return;
    this.before.set(this.out.px);
    let by = wanted - cam.turn;
    if (by > TURNS / 2) by -= TURNS;
    if (by < -TURNS / 2) by += TURNS;
    cam.rotate(by);
  }

  /** `dt` is real time in seconds, 0 while the game is held. */
  draw(v: StageView, alpha: number, dt: number): void {
    const { cam, frame, sim, out, cast } = this;
    const { s } = sim;
    const { player: p } = s;
    const { calm, settings: cfg } = v;
    this.time += dt;
    this.count++;
    this.parts.max = PARTS[v.quality];
    this.weather.share = SHARE[v.quality];
    const car = p.vehicle >= 0 ? s.vehicles[p.vehicle] : null;
    const own = car ?? p;
    const x = own.px + (own.x - own.px) * alpha;
    const y = own.py + (own.y - own.py) * alpha;
    // First the side, then the corner of the picture: the other way round one frame looks past the player.
    this.approach(dt);
    if (v.menu) cam.beside(v.menu.x, v.menu.y, dt);
    else cam.follow(x, y, v.leadX, v.leadY, dt, calm);

    const { flares } = this.lights;
    flares.on = cfg.flash;
    flares.step(dt);
    this.fx.hold = 0;
    this.fx.react(sim, cfg);
    this.blows.follow(sim, cam, dt);
    this.fx.update(dt);
    this.life.update(sim, cam, this.parts, this.time, dt);
    smoulder(sim, cam, this.parts, dt);
    this.parts.update(dt);

    this.remember();
    this.scenery.setTurn(cam.turn);
    const built = this.scenery.draw(frame, cam.u0, cam.v0, 2);
    if (built === 0 && this.wanted === cam.turn) this.ahead(dt, v.menu === null);
    if (this.sky.mood.snow > 0) {
      this.prints.follow(sim);
      this.prints.draw(frame, cam);
    } else this.prints.clear();
    this.weather.splashes(frame, cam, this.sky, this.parts, dt);
    pools(frame, cam, s, this.time);
    this.roofs(v, x, y, dt);

    cast.begin();
    this.collect(v, alpha, dt, car);
    cast.draw(frame, cam);
    flames(frame, cam, sim, this.time, calm);
    this.parts.draw(frame, cam);
    this.life.lamps(sim, frame, cam);
    this.scenery.drawUpper(frame, cam.u0, cam.v0, this.fade, BAYER);

    const mood = this.sky.update(s, dt, v.fire, this.lights.lightning(s), NIGHT_LIFT[cfg.nightLight]);
    this.unlit += dt;
    if (v.quality < 2 || (this.count & 1) === 0 || cam.fade > 0.9) {
      this.map.cell = v.quality === 2 ? 4 : 2;
      this.map.begin(cam.u0, cam.v0, cam.w, cam.h, cam.angle);
      this.lights.build(this.map, cam, sim, this.time, this.unlit, this.inside, calm, this.guests.glows);
      this.unlit = 0;
    }
    const { needed } = this.lights;
    // The picture behind the menu has nobody in it from whom anything could be hidden.
    if (v.menu) mood.veil = 0;
    this.compositor.eyeX = Math.round(cam.sx(x, y));
    this.compositor.eyeY = Math.round(cam.sy(x, y));
    this.compositor.run(frame, this.map, mood, cam.u0, cam.v0, this.time, out.px, needed);
    this.figure(v, x, y, dt, car);
    this.weather.draw(frame, cam, this.sky, out.px, this.time);
    if (v.menu) curtain(out);
    else {
      const { body } = this.hero;
      // The figure is laid over the picture afterwards, and over any words that stand under it.
      let taken = body ? [...(v.taken ?? []), body] : (v.taken ?? []);
      if (v.plan) taken = [...taken, drawPlan(out, cam, this.lib, sim.world, v.plan, v.text, taken)];
      this.signs.draw(sim, cam, frame, this.fx, out, {
        key: v.key,
        scale: v.text,
        noiseRing: cfg.noiseRing,
        aim: v.aim,
        taken,
        body,
        covered: v.covered === true,
      });
    }
    closeIn(out, this.vignette, s);
    if (cam.fade > 0 && !calm) dissolve(out, this.before, cam.fade);
  }

  /** Opens the roof over the player and closes the one behind. */
  private roofs(v: StageView, x: number, y: number, dt: number): void {
    this.inside = v.menu ? 0 : this.cast.indoors(x, y);
    for (let id = 1; id < 256; id++) {
      const goal = id === this.inside ? 1 : 0;
      if (this.open[id] === goal) continue;
      const k = goal === 1 ? dt * 7 : -dt * 5;
      this.open[id] = Math.min(1, Math.max(0, this.open[id] + (v.calm ? (goal === 1 ? 1 : -1) : k)));
      this.fade[id] = Math.round(this.open[id] * 16);
    }
  }

  private collect(v: StageView, alpha: number, dt: number, car: Vehicle | null): void {
    const { cast, cam, sim, things, folk, horde, time } = this;
    const { s } = sim;
    const view = cam.angle;
    const at = (a: number, b: number): number => a + (b - a) * alpha;
    for (const st of s.structures) {
      if (!st) continue;
      if (cam.sees(st.x * 16 + 8, st.y * 16 + 8))
        things.structure(cast, sim.world, st, view, this.fx.shakes.get(st.id) ?? 0);
    }
    for (const c of s.vehicles) {
      if (c === car && !v.menu) continue;
      if (cam.sees(c.x, c.y, 60, 60)) things.vehicle(cast, c, view, c === car, load(c));
    }
    horde.flashes = v.settings.flash ? 5 : 0;
    horde.bodies(sim, cast, cam, this.inside);
    horde.draw(sim, cast, cam, alpha, time, dt, this.inside);
    for (const o of s.people) {
      const w = showPerson(sim, o, alpha);
      if (w.hidden || !cam.sees(w.x, w.y)) continue;
      const q = folk.person(o, w, view, time, dt);
      cast.add(q.sprite, q.pal, w.x, w.y, q.lift + w.lift);
    }
    for (const d of s.drops) if (cam.sees(d.x, d.y)) things.drop(cast, d, view);
    for (const q of s.shots) if (cam.sees(q.x, q.y)) things.shot(cast, q, at(q.px, q.x), at(q.py, q.y), view, time);
    things.patches(cast, s, view, time);
    this.life.hang(cast, cam, time, v.calm);
    if (!v.menu) this.guests.draw(sim, cast, cam, alpha, time, dt);
  }

  /** Draws the player (or the car he drives) apart from the rest. */
  private figure(v: StageView, x: number, y: number, dt: number, car: Vehicle | null): void {
    const { hero, cam, frame, folk, sim, out, tmp } = this;
    const { player: p } = sim.s;
    Object.assign(hero, { shown: false, body: null });
    if (v.menu) return;
    let sprite: Sprite;
    let pal: Uint32Array;
    let lift = 0;
    const size = car ? CAR : HERO;
    if (car) {
      const q = this.things.vehicle(null, car, cam.angle, true, load(car));
      sprite = this.lib.view(q.name, q.make, q.angle + cam.angle, q.views);
      pal = this.lib.palette(q.name, q.make);
    } else {
      if (dt > 0) folk.step(p, x, y, dt);
      ({ sprite, pal, lift } = folk.player(p, cam.angle, this.time, dt));
      if (p.dark > 0.4 && p.mode !== 'dead') pal = rimmed(pal, MY_RIM);
    }
    const ex = cam.sx(x, y);
    const ey = cam.sy(x, y);
    const hx = Math.floor(ex);
    const hy = Math.floor(ey);
    const x0 = Math.max(0, hx - size.left);
    const y0 = Math.max(0, hy - size.up);
    const x1 = Math.min(out.w, hx + size.right);
    const y1 = Math.min(out.h, hy + size.down);
    const w = x1 - x0;
    const h = y1 - y0;
    if (w <= 0 || h <= 0) return;
    if (hero.w !== w || hero.h !== h) {
      hero.w = w;
      hero.h = h;
      hero.px = new Uint32Array(w * h);
    }
    if (this.saveC.length < w * h) {
      this.saveC = new Uint32Array(w * h);
      this.saveZ = new Uint8Array(w * h);
    }
    const { C, Z, stride, origin } = frame;
    for (let j = 0; j < h; j++) {
      const row = origin + (y0 + j) * stride + x0;
      this.saveC.set(C.subarray(row, row + w), j * w);
      this.saveZ.set(Z.subarray(row, row + w), j * w);
    }
    const flags = FLAG.SHADE | (this.inside !== 0 ? FLAG.INDOOR : 0);
    if (sprite.shadow) frame.shadow(sprite.shadow, hx + (lift >> 1), hy);
    frame.blit(sprite, pal, hx, hy, lift, flags);
    this.compositor.run(
      frame,
      this.map,
      this.sky.mood,
      cam.u0,
      cam.v0,
      this.time,
      tmp,
      this.lights.needed,
      x0,
      y0,
      x1,
      y1,
    );
    for (let j = 0, o = 0; j < h; j++) {
      const row = (y0 + j) * out.w + x0;
      for (let i = 0; i < w; i++, o++) hero.px[o] = tmp[row + i] !== out.px[row + i] ? tmp[row + i] : 0;
    }
    this.through(sprite, hx, hy, lift, x0, y0);
    for (let j = 0; j < h; j++) {
      const row = origin + (y0 + j) * stride + x0;
      C.set(this.saveC.subarray(j * w, j * w + w), row);
      Z.set(this.saveZ.subarray(j * w, j * w + w), row);
    }
    hero.x = x0 + (ex - hx) - cam.fracX;
    hero.y = y0 + (ey - hy) - cam.fracY;
    const [left, top] = [hx + sprite.ox, hy + sprite.oy - lift];
    hero.body = car ? null : [left, top, left + sprite.w, top + sprite.h];
    hero.shown = true;
  }

  /** Behind a wall or a tree the player stays visible as a faint shape. */
  private through(sprite: Sprite, hx: number, hy: number, lift: number, x0: number, y0: number): void {
    const { hero, frame, out } = this;
    const { C, Z, stride, origin } = frame;
    for (let j = 0; j < sprite.h; j++)
      for (let i = sprite.from[j]; i < sprite.to[j]; i++) {
        const c = sprite.idx[j * sprite.w + i];
        if (c === 0) continue;
        const x = hx + sprite.ox + i;
        const y = hy + sprite.oy - lift + j;
        if (x < x0 || y < y0 || x >= x0 + hero.w || y >= y0 + hero.h) continue;
        const o = origin + y * stride + x;
        if (sprite.z[j * sprite.w + i] + lift >= Z[o]) continue;
        // Behind a body only his outline shows, or the crowd in front would turn into a net.
        const body = (C[o] >>> 24) & FLAG.SHADE && !((C[o] >>> 24) & FLAG.GROUND);
        if (c !== 1 && (body || ((x + y) & 1) === 1)) continue;
        hero.px[(y - y0) * hero.w + x - x0] = blend(out.px[y * out.w + x], c === 1 ? GHOST : INK.gold, 96);
      }
  }
}

const GHOST = paint(0xf4ead0);
/** How much the four steps of the setting brighten the night. */
const NIGHT_LIFT = [0, 0.12, 0.25, 0.4] as const;

function load(v: Vehicle): number {
  let used = 0;
  for (const q of v.store) if (q) used++;
  return used === 0 ? 0 : used > v.store.length * 0.6 ? 2 : 1;
}
