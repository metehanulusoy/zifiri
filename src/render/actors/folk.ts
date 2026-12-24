import { WEAPON_IDS } from '../../data/weapons.ts';
import { WHO } from '../../data/who.ts';
import type { PersonView } from '../../sim/people.ts';
import type { Person, Player } from '../../sim/state.ts';
import type { Sprite } from '../bake.ts';
import { tintPalette } from '../color.ts';
import { PLAYER, SURVIVORS } from '../models/looks.ts';
import type { Look } from '../models/person.ts';
import { bodyOf, heldOf, idle, nameOf, tumble, WALK, type Doing } from './figure.ts';
import type { Library } from './library.ts';

export interface Picture {
  sprite: Sprite;
  pal: Uint32Array;
  /** Height above the ground, for vaulting and beds. */
  lift: number;
}

const VIEWS = 16;
/** Pixels of way per picture of the walk: a foot comes down every four pictures. */
const PACE = { walk: 5.25, run: 7.1, crouch: 3.7 } as const;

const WORKING = new Set(['build', 'craft', 'dismantle', 'upgrade', 'truck', 'service']);
const SEARCHING = new Set(['search', 'body', 'drop', 'chest', 'pick', 'note', 'trunk', 'relic']);

/** Swinging arms, one picture after the other, twice a second for work and slower for fiddling. */
const beat = (time: number, perSecond: number): number => Math.floor(time * perSecond) & 1;

/** Draws people. Keeps what the simulation does not know: how far somebody walked, and recent shots. */
export class Folk {
  private readonly lib: Library;
  private readonly d: Doing = idle();
  private walked = 0;
  private lastX = NaN;
  private lastY = NaN;
  private backwards = false;
  /** Seconds the gun is still kicked back, and the hurt flash. */
  kick = 0;
  flash = 0;
  private readonly walks = new Map<number, { x: number; y: number; w: number }>();

  constructor(lib: Library) {
    this.lib = lib;
  }

  private picture(name: string, look: Look, d: Doing, angle: number, tint: '' | 'hurt', lift = 0): Picture {
    const key = `${name}:${nameOf(d)}`;
    const make = (): ReturnType<typeof bodyOf> => bodyOf(look, d);
    const sprite = this.lib.view(key, make, angle, VIEWS);
    let pal = this.lib.palette(key, make);
    if (tint) {
      const plain = pal;
      pal = this.lib.derived(`${key}|hurt`, () => tintPalette(plain, 0xff5a4a, 0.5));
    }
    return { sprite, pal, lift };
  }

  /** The look of the player with what is worn. */
  private lookOf(p: Player): { name: string; look: Look } {
    const pack = p.bag === 'bag36' ? 'moss' : p.bag === 'bag28' ? 'bark' : undefined;
    const coat = p.gear === 'coat';
    const vest = p.gear === 'vest';
    if (!pack && !coat && !vest) return { name: 'me', look: PLAYER };
    return {
      name: `me${pack ?? ''}${p.gear ?? ''}`,
      look: {
        ...PLAYER,
        pack,
        coat,
        shirt: coat ? 'mustard' : PLAYER.shirt,
        // Tyre rubber sewn to the front.
        apron: vest ? 'soot' : undefined,
      },
    };
  }

  step(p: Player, x: number, y: number, dt: number): void {
    const dx = x - this.lastX;
    const dy = y - this.lastY;
    this.lastX = x;
    this.lastY = y;
    const d = Math.hypot(dx, dy);
    if (!(d < 40)) return;
    const v = dt > 0 ? d / dt : 0;
    if (v < 8) {
      if (Math.hypot(p.vx, p.vy) < 5) this.walked = 0;
      return;
    }
    this.backwards = dx * Math.cos(p.angle) + dy * Math.sin(p.angle) < -0.3 * d;
    this.walked += d / (p.running ? PACE.run : p.crouch ? PACE.crouch : PACE.walk);
  }

  /** The player as he stands right now; `view` is the camera's angle. */
  player(p: Player, view: number, time: number, dt: number): Picture {
    this.kick = Math.max(0, this.kick - dt);
    this.flash = Math.max(0, this.flash - dt);
    const { d } = this;
    const { name, look } = this.lookOf(p);
    const tint = this.flash > 0 ? 'hurt' : '';
    const angle = p.angle + view;
    if (p.mode === 'roll') {
      const t = 1 - Math.max(0, p.rollT) / 0.32;
      const q = Math.min(3, Math.floor(t * 4));
      const key = `${name}:roll${q}`;
      const make = (): ReturnType<typeof tumble> => tumble(look, q);
      const turn = Math.atan2(p.rollY, p.rollX) + view;
      return {
        sprite: this.lib.view(key, make, turn, VIEWS),
        pal: this.lib.palette(key, make),
        lift: Math.round(Math.sin(t * Math.PI) * 3),
      };
    }
    const moving = Math.hypot(p.vx, p.vy) > 6 && p.mode !== 'sleep' && p.mode !== 'dead';
    const phase = Math.floor(this.walked) % WALK;
    d.step = moving ? (this.backwards ? WALK - 1 - phase : phase) : -1;
    d.run = p.running && moving;
    d.crouch = p.crouch && p.mode === 'free';
    d.blow = -1;
    d.aim = false;
    d.kick = false;
    d.work = 0;
    d.kind = 'free';
    const stack = p.slots[p.hot];
    d.held = heldOf(stack?.id);
    if (d.held === 'none') d.held = p.torch > 0 ? 'torch' : p.light.on ? 'flashlight' : 'none';
    let lift = 0;
    if (p.mode === 'dead' || p.mode === 'sleep') {
      d.kind = 'lie';
      d.held = 'none';
      lift = p.mode === 'sleep' ? 6 : 0;
    } else if (p.mode === 'vault') {
      const t = p.vault ? Math.min(1, p.vault.t) : 0;
      d.crouch = true;
      d.step = 2;
      d.held = 'none';
      lift = Math.round(Math.sin(t * Math.PI) * 11);
    } else if (p.carrying >= 0) {
      d.kind = 'carry';
      d.held = 'box';
    } else if (p.mode === 'act' && p.action) {
      const what = p.action.kind.replace('deed:', '');
      if (what === 'chop') d.blow = p.swing < 0.28 ? 0 : p.swing < 0.62 ? 1 : 2;
      else if (what === 'fish') {
        d.kind = 'use';
        d.held = 'none';
      } else if (WORKING.has(what) || what === 'repair' || what === 'board') {
        d.kind = 'work';
        d.work = beat(time, 4);
      } else if (what === 'use') {
        d.kind = 'use';
        d.held = heldOf(p.slots[p.action.slot]?.id);
        d.work = beat(time, 2.5);
      } else {
        d.kind = SEARCHING.has(what) || what !== '' ? 'search' : 'free';
        d.held = 'none';
        d.work = beat(time, 3.5);
      }
      d.step = -1;
    } else if (p.reload > 0) {
      d.kind = 'reload';
      d.work = beat(time, 3);
    } else {
      if (p.swing < 1) d.blow = p.swing < 0.28 ? 0 : p.swing < 0.62 ? 1 : 2;
      d.aim = !p.running;
      d.kick = this.kick > 0;
    }
    return this.picture(name, look, d, angle, tint, lift);
  }

  /** Somebody else, doing what `v` says. */
  person(o: Person, v: PersonView, view: number, time: number, dt: number): Picture {
    const { x, y } = v;
    // Travellers have clothes of their own, the six from the town are known by their trade.
    const own = o.role === 'stranger' ? WHO[o.who]?.look : undefined;
    const look = own ?? SURVIVORS[o.role] ?? SURVIVORS.stranger;
    let w = this.walks.get(o.id);
    if (!w) this.walks.set(o.id, (w = { x, y, w: 0 }));
    const moved = Math.hypot(x - w.x, y - w.y);
    w.x = x;
    w.y = y;
    const moving = dt > 0 && moved / dt > 8 && moved < 30;
    if (moving) w.w += moved / PACE.walk;
    const d = idle();
    d.step = moving ? Math.floor(w.w) % WALK : -1;
    if (v.doing === 'lie' || v.doing === 'sit') d.kind = v.doing;
    else if (v.gun >= 0) {
      d.held = heldOf(WEAPON_IDS[v.gun]);
      d.aim = true;
      d.kick = v.since < 4;
    } else if (!moving && (v.doing === 'hammer' || v.doing === 'craft')) {
      d.kind = 'work';
      d.work = beat(time + o.id, 2.4);
    }
    return this.picture(own ? `who${o.who}` : o.role, look, d, v.angle + view, '');
  }

  /** The travelling trader; he walks when he moves. */
  trader(moving: boolean, time: number, angle: number): Picture {
    const d = idle();
    d.step = moving ? Math.floor(time * 7) % WALK : -1;
    return this.picture('trader', SURVIVORS.trader, d, angle, '');
  }

  forget(): void {
    this.walks.clear();
    this.lastX = NaN;
  }
}
