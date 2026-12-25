import type { Game } from '../../src/app/app.ts';
import { PLAYER } from '../../src/data/player.ts';
import { countIn } from '../../src/sim/bag.ts';
import { canBuild } from '../../src/sim/build.ts';
import { edgeCentre, edgeKind, edgeStructure, TILES } from '../../src/sim/gridmap.ts';
import { Btn } from '../../src/sim/input.ts';
import { openEdges } from '../../src/sim/kit.ts';
import { questView } from '../../src/sim/quest/view.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZState, type Structure } from '../../src/sim/state.ts';
import { clockText, NIGHT_START, Part, partOf } from '../../src/sim/time.ts';
import type { ScreenId } from '../../src/ui/types.ts';
import { Edge, MAP, TILE, type Building } from '../../src/world/grid.ts';
import { Bot } from '../bot/brain.ts';
import type { Hands } from './hands.ts';
import { Loot } from './loot.ts';
import { cellOf, doorBetween, middleOf, Way } from './way.ts';

const BARRICADE = 6;
/** A stick shows the way only, so a wall is planned this far in front of the player. */
const ARM = 34;
const SECOND = 60;

const far = (x: number, y: number, u: number, v: number): number => Math.sqrt((x - u) ** 2 + (y - v) ** 2);

/**
 * Plays the game from the menu to the second morning. It looks at the state of the game to decide what to do, as
 * eyes would, but it acts through its hands alone.
 */
export class Pilot {
  readonly notes: string[] = [];
  done = '';
  private readonly game: Game;
  private readonly hands: Hands;
  private readonly way = new Way();
  private readonly loot = new Loot();
  private bot: Bot | null = null;
  private route: number[] = [];
  private target = '';
  private plannedAt = -1e9;
  private spot = { x: 0, y: 0, since: 0 };
  private lastNote = '';
  /** Pictures to wait before the next look at a page. */
  private pause = 0;
  private want: { screen: ScreenId; key: string } | null = null;
  private askedAt = -1e9;
  private taken = false;
  private wall = -1;
  private fire = 0;

  constructor(game: Game, hands: Hands) {
    this.game = game;
    this.hands = hands;
  }

  private note(text: string): void {
    if (text === this.lastNote) return;
    this.lastNote = text;
    const s = this.game.sim?.s;
    this.notes.push(`${s ? `${s.day}. gün ${clockText(s)}, can ${Math.round(s.player.hp)}` : 'menü'}: ${text}`);
  }

  // --- pages -----------------------------------------------------------------------------------------

  /** Once per picture: works the page that is open. */
  frame(): void {
    this.hands.frame();
    const { game } = this;
    const id = game.ui.current;
    if (!id || this.done) return;
    this.hands.letGo();
    if (--this.pause > 0) return;
    const root = [...document.querySelectorAll<HTMLElement>('[data-screen]')].filter(e => !e.hidden).at(-1);
    if (!root || root.dataset.wait !== undefined) return;
    const find = (key: string): HTMLElement | null =>
      root.querySelector<HTMLElement>(`[data-key="${key}"]:not([disabled])`);
    if (this.want && this.want.screen !== id && (id === 'bag' || id === 'build' || id === 'switches')) {
      this.hands.open(this.want.screen as 'build');
      this.pause = 14;
      return;
    }
    const el = this.choose(id, find) ?? null;
    if (!el) {
      this.note(`${id} sayfasını kapatıyor`);
      this.hands.leave(find('close'));
      this.pause = 14;
      return;
    }
    this.note(`${id} sayfasında "${el.dataset.key}"`);
    if (!this.hands.work(el)) return;
    this.pause = 24;
    if (el.dataset.key === 'take-all') this.taken = true;
    if (this.want?.screen === id && id !== 'build') this.want = null;
  }

  private choose(id: ScreenId, find: (key: string) => HTMLElement | null): HTMLElement | null {
    switch (id) {
      case 'menu':
        return find('go');
      case 'newgame':
        return find('start');
      case 'skills':
        return find('card-0');
      case 'death':
        return find('wake') ?? find('again');
      case 'pause':
        return find('go');
      case 'dialog':
        return find('o0') ?? find('leave');
      case 'bag':
        return this.game.sim?.s.player.box && !this.taken ? find('take-all') : null;
      default:
        return this.want?.screen === id ? find(this.want.key) : null;
    }
  }

  // --- the game --------------------------------------------------------------------------------------

  /** Once before every step of the game. */
  step(): void {
    const { sim } = this.game;
    if (!sim || this.done || this.game.ui.current) return;
    const { hands } = this;
    const { s } = sim;
    hands.rest();
    if (s.day > 1 && partOf(s.t) === Part.Day) {
      this.done = 'day';
      this.note('ikinci gün başladı');
    } else if (s.over !== '') this.done = s.over;
    else if (s.player.mode !== 'dead') this.act(sim);
    if (this.fire > 0) {
      this.fire--;
      hands.wish.hold.add('fire');
    }
    hands.move();
  }

  private act(sim: Sim): void {
    const { s } = sim;
    if (!s.player.box) this.taken = false;
    if (this.game.placing) this.want = null;
    if (this.want) {
      if (s.tick - this.askedAt > SECOND) {
        this.askedAt = s.tick;
        this.hands.open(this.want.screen as 'build');
      }
      return;
    }
    if (s.t >= NIGHT_START - 25 * SECOND) this.night(sim);
    else if (!this.fight(sim)) this.day(sim);
  }

  private night(sim: Sim): void {
    const { s } = sim;
    const { hands } = this;
    if (this.game.placing) {
      hands.build(false);
      return;
    }
    if (!this.bot) {
      if (far(s.player.x, s.player.y, s.base.x, s.base.y) > 90 && !this.go(sim, s.base.x, s.base.y, 60, true))
        return;
      this.bot = new Bot(sim, 'average', 'timed', 7);
      this.note('gece için yerini aldı');
    }
    const f = this.bot.think();
    const { wish } = hands;
    Object.assign(wish, { mx: f.mx, my: f.my, ax: f.ax, ay: f.ay });
    if (f.buttons & Btn.Fire) this.fire = hands.least;
    if (f.buttons & Btn.Run) wish.hold.add('run');
    if (f.buttons & Btn.Roll) hands.press('roll');
    if (f.buttons & Btn.Alt) hands.press('alt');
    if (f.buttons & Btn.Reload) hands.press('reload');
    if (f.buttons & Btn.Light) hands.press('light');
    for (const c of f.cmds) {
      if (c.type === 'slot') hands.slot(c.i);
      else if (c.type === 'master') hands.press('master');
      else if (c.type === 'use') this.heal(sim, c.i);
    }
  }

  /** A bandage from the bag: with its key, or in the hand. */
  private heal(sim: Sim, i: number): void {
    this.note('yarasını sarıyor');
    if (this.hands.press('bandage')) return;
    if (i < 6 && sim.s.player.hot === i) this.fire = this.hands.least;
    else if (i < 6) this.hands.slot(i);
  }

  /** Whoever comes near by day gets hit; the rest is left alone. */
  private fight(sim: Sim): boolean {
    const { player: p, zombies: z } = sim.s;
    let best = -1;
    let least = 74;
    for (let i = 0; i < z.n; i++) {
      const awake = z.state[i] === ZState.Chase || z.state[i] === ZState.Attack;
      if (z.alive[i] === 0 || !awake) continue;
      const d = far(p.x, p.y, z.x[i], z.y[i]);
      if (d < least) {
        least = d;
        best = i;
      }
    }
    if (best < 0) return false;
    if (this.game.placing) {
      this.hands.build(false);
      return true;
    }
    this.strike(sim, best, least);
    return true;
  }

  private strike(sim: Sim, i: number, d: number): void {
    const { player: p, zombies: z } = sim.s;
    const { wish } = this.hands;
    this.note('dövüşüyor');
    const bar = p.slots.slice(0, 6).findIndex(q => q?.id === 'crowbar');
    if (bar >= 0 && p.hot !== bar) this.hands.slot(bar);
    wish.ax = z.x[i] - p.x;
    wish.ay = z.y[i] - p.y;
    const by = d > 24 ? 1 : d < 15 ? -1 : 0;
    wish.mx = (wish.ax / d) * by;
    wish.my = (wish.ay / d) * by;
    if (d < 32 && p.cool <= 0 && sim.s.tick % 12 === 0) this.fire = Math.max(2, this.hands.least);
  }

  private day(sim: Sim): void {
    const { s } = sim;
    const { player: p } = s;
    const q = questView(sim);
    if (!this.game.placing) this.note(`hedef "${q.id}"`);
    if (this.game.placing) {
      this.raise(sim);
      return;
    }
    const engine = s.structures.find(st => st?.kind === 'generator') ?? null;
    switch (q.id) {
      case 'move':
      case 'light':
      case 'hit':
        this.meet(sim);
        return;
      case 'door':
        // The star hangs over the door itself, the step ends behind it.
        this.go(sim, s.base.x, s.base.y + 200, 30, false);
        return;
      case 'sneak':
        if (!p.crouch) this.hands.press('crouch');
        this.go(sim, q.x, q.y, 20, false);
        return;
      case 'power':
        this.use(sim, engine, 'starter');
        return;
      case 'beam':
        this.use(sim, s.structures.find(st => st?.kind === 'projector') ?? null, 'lamp');
        return;
      case 'board':
        this.board(sim);
        return;
      default:
        if (p.crouch) this.hands.press('crouch');
        else if (q.id === 'grocery') this.go(sim, q.x || s.base.x, q.y || s.base.y + 200, 30, false);
        else this.gather(sim);
    }
  }

  /** The first one, asleep at the dark end of the garage. */
  private meet(sim: Sim): void {
    const { player: p, zombies: z } = sim.s;
    let best = -1;
    let least = Infinity;
    for (let i = 0; i < z.n; i++) {
      const d = z.alive[i] === 1 ? far(p.x, p.y, z.x[i], z.y[i]) : Infinity;
      if (d < least) [best, least] = [i, d];
    }
    if (best < 0) return;
    if (p.light.owned && !p.light.on) this.hands.press('light');
    if (least < 40) this.strike(sim, best, least);
    else this.go(sim, z.x[best], z.y[best], 30, false);
    if (least < 190) {
      this.hands.wish.ax = z.x[best] - p.x;
      this.hands.wish.ay = z.y[best] - p.y;
    }
  }

  /** Searches until there is wood for the walls, then puts them up, and starts again. */
  private gather(sim: Sim): void {
    const { s } = sim;
    const wood = countIn(s.player.slots, 'wood');
    const free = s.player.slots.filter(q => q === null).length;
    const late = s.t > NIGHT_START - 90 * SECOND;
    const open = this.gap(sim) >= 0;
    if (open && (wood >= BARRICADE * 6 || (wood >= BARRICADE && (free < 3 || late)))) {
      this.board(sim);
      return;
    }
    const box = late ? null : this.loot.next(sim);
    if (!box) {
      this.go(sim, s.base.x, s.base.y, 60, false);
      return;
    }
    if (!this.go(sim, box.x, box.y, 20, false, box.id)) return;
    this.hands.wish.ax = box.x - s.player.x;
    this.hands.wish.ay = box.y - s.player.y;
    const f = s.player.focus;
    if (f?.kind === 'search' || f?.kind === 'body') this.hands.wish.hold.add('interact');
    else if (this.waited(sim, 3)) this.loot.skip(box.id);
  }

  private use(sim: Sim, st: Structure | null, deed: string): void {
    if (!st) return;
    const { player: p, tick } = sim.s;
    const [x, y] = [(st.x + 0.5) * TILE, (st.y + 0.5) * TILE];
    if (!this.go(sim, x, y, 22, false)) return;
    // The floodlight turns to where the player looks: aside, or nobody could tell that it was turned.
    const turn = deed === 'lamp' ? 0.6 : 0;
    const a = Math.atan2(y - p.y, x - p.x) + turn;
    this.hands.wish.ax = Math.cos(a) * 40;
    this.hands.wish.ay = Math.sin(a) * 40;
    if (tick % 40 === 0 && p.focus) {
      this.note(`"${p.focus.label}" düğmesi`);
      this.hands.press('interact');
    }
  }

  // --- walls -----------------------------------------------------------------------------------------

  private house(sim: Sim): Building {
    const { base } = sim.s;
    const id = sim.world.building[Math.floor(base.y / TILE) * MAP + Math.floor(base.x / TILE)];
    return sim.world.buildings.find(b => b.id === id)!;
  }

  /** The next hole in the house, broken windows first. -1 when all are closed. */
  private gap(sim: Sim): number {
    const rank = (key: number): number => {
      const k = edgeKind(sim.world, key);
      return k === Edge.WindowBroken || k === Edge.ShopBroken ? 0 : k === Edge.Window ? 1 : k === Edge.Door ? 2 : 3;
    };
    const open = openEdges(sim, this.house(sim)).filter(key => edgeStructure(sim, key) === null);
    return open.sort((a, b) => rank(a) - rank(b))[0] ?? -1;
  }

  /** Inside the house, in front of a hole. */
  private stand(sim: Sim, key: number): [number, number] {
    const b = this.house(sim);
    const [x, y] = edgeCentre(key);
    if (key < TILES) return [x, y + (y > (b.y + b.l / 2) * TILE ? -ARM : ARM)];
    return [x + (x > (b.x + b.w / 2) * TILE ? -ARM : ARM), y];
  }

  private board(sim: Sim): void {
    const { player: p } = sim.s;
    if (countIn(p.slots, 'wood') < BARRICADE) {
      this.gather(sim);
      return;
    }
    const key = this.gap(sim);
    if (key < 0) return;
    if (!this.go(sim, ...this.stand(sim, key), 9, false)) return;
    this.wall = key;
    this.want = { screen: 'build', key: 'b-barricade' };
    this.note('duvar için yapı sayfasını açıyor');
  }

  /** A wall in the hand: turn to the hole and put it up. */
  private raise(sim: Sim): void {
    const { player: p, tick } = sim.s;
    const [x, y] = edgeCentre(this.wall);
    this.hands.wish.ax = x - p.x;
    this.hands.wish.ay = y - p.y;
    if (p.action?.kind === 'build') return;
    if (edgeStructure(sim, this.wall) || this.waited(sim, 6)) {
      const at = this.wall % TILES;
      const why = canBuild(sim, 'barricade', at % MAP, Math.floor(at / MAP), this.wall < TILES ? 0 : 1);
      this.note(edgeStructure(sim, this.wall) ? 'duvarı kurdu' : `duvarı kuramadı (${why || 'yer uygundu'})`);
      this.hands.build(false);
      return;
    }
    if (tick % 30 === 0) this.hands.build(true);
  }

  // --- feet ------------------------------------------------------------------------------------------

  /** Has the player stood in one place for so many seconds? */
  private waited(sim: Sim, seconds: number): boolean {
    const { player: p, tick } = sim.s;
    const { spot } = this;
    if (far(p.x, p.y, spot.x, spot.y) > 6) Object.assign(spot, { x: p.x, y: p.y, since: tick });
    return tick - spot.since > seconds * SECOND;
  }

  /** Walks there and opens the doors on the way; true as soon as the player has come near enough. */
  private go(sim: Sim, x: number, y: number, near: number, run: boolean, prop = -1): boolean {
    const { player: p, tick } = sim.s;
    const good = (u: number, v: number): boolean =>
      prop >= 0 ? this.loot.reaches(sim, prop, u, v) : far(u, v, x, y) < near;
    if (good(p.x, p.y)) return true;
    const sign = `${Math.round(x / 8)} ${Math.round(y / 8)} ${prop}`;
    const lost = this.waited(sim, 2) && tick - this.plannedAt > SECOND;
    if (sign !== this.target || lost || tick - this.plannedAt > 6 * SECOND) {
      this.target = sign;
      this.plannedAt = tick;
      this.route = this.way.find(sim, p.x, p.y, good);
      if (this.route.length === 0 && prop >= 0) this.loot.skip(prop);
    }
    this.follow(sim, run);
    return false;
  }

  private follow(sim: Sim, run: boolean): void {
    const { player: p, tick } = sim.s;
    const { route, hands } = this;
    const { wish } = hands;
    while (route.length > 1 && far(p.x, p.y, ...middleOf(route[0])) < 7) route.shift();
    if (route.length === 0) return;
    const here = cellOf(p.x, p.y);
    const door =
      doorBetween(sim, here, route[0]) >= 0 ? 0 : route.length > 1 ? doorBetween(sim, route[0], route[1]) : -1;
    const [x, y] = middleOf(route[0]);
    const d = Math.max(1, far(p.x, p.y, x, y));
    wish.ax = ((x - p.x) / d) * 60;
    wish.ay = ((y - p.y) / d) * 60;
    if (door >= 0 && p.focus?.kind === 'door' && p.focus.label !== 'act.close') {
      if (p.focus.hold > 0) wish.hold.add('interact');
      else if (tick % 24 === 0) hands.press('interact');
      return;
    }
    wish.mx = (x - p.x) / d;
    wish.my = (y - p.y) / d;
    if (run && p.stamina > 20) wish.hold.add('run');
    // Caught on a corner: a step aside.
    if (this.waited(sim, 1) && tick % 90 < 20) [wish.mx, wish.my] = [-wish.my, wish.mx];
  }

  /** What there is to know about somebody who did not make it. */
  get place(): string {
    const p = this.game.sim?.s.player;
    return p ? `${(p.x / TILE).toFixed(1)}, ${(p.y / TILE).toFixed(1)} (yürüyüş ${PLAYER.walk})` : '';
  }
}
