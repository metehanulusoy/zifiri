import { datan2 } from '../../core/dmath.ts';
import { BIRDS, DOG } from '../../data/happenings.ts';
import { MAP, TILE } from '../../world/grid.ts';
import { countIn, takeFrom } from '../bag.ts';
import { Ev } from '../bus.ts';
import { withinReach } from '../interact.ts';
import { say, tally } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import { ZState } from '../state.ts';
import { DT } from '../time.ts';
import { source } from '../zombie/steer.ts';
import type { Kind } from './kinds.ts';
import { acting, Stage, type Entry } from './plan.ts';
import { dangerOf, near, openPlace, regionName, sendGroup } from './place.ts';

export const birds: Kind = {
  warn(sim) {
    const { player: p } = sim.s;
    sim.bus.emit(Ev.Birds, p.x, p.y);
    sim.bus.emit(Ev.Hush, p.x, p.y);
    say(sim, 'event.birds.warn');
    return true;
  },
  begin(sim, e) {
    const { player: p } = sim.s;
    e.state = Stage.Over;
    if (sendGroup(sim, p, BIRDS.from, BIRDS.group) > 0) say(sim, 'event.birds.now');
  },
};

/** Fed, and on its way to the base or already there. */
export const isTame = (e: Entry): boolean => e.state === Stage.Stays;

const body = { angle: 0, moving: false, bark: 0, seen: -1 };

/** Where the dog looks and whether it runs, for the picture; its place is in the entry. */
export const dogPose = body;

function go(e: Entry, x: number, y: number): void {
  const dx = x - e.x;
  const dy = y - e.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  body.moving = d > 3;
  if (!body.moving) return;
  body.angle = datan2(dy, dx);
  const step = Math.min(d, DOG.run * DT);
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
}

/** A tame dog goes home by the way everybody takes, and waits at the bed. */
function goHome(sim: Sim, e: Entry): void {
  const { base } = sim.s;
  if (near(base, e.x, e.y, 44)) {
    body.moving = false;
    return;
  }
  const next = sim.flow.base.next(source(sim), Math.floor(e.x / TILE), Math.floor(e.y / TILE));
  if (next < 0) go(e, base.x, base.y);
  else go(e, (next % MAP) * TILE + TILE / 2, Math.floor(next / MAP) * TILE + TILE / 2);
}

/** Ten times a second it pricks up its ears. The nearest one that is up and about is worth a bark. */
function listen(sim: Sim, e: Entry): void {
  const { zombies: z } = sim.s;
  let best = -1;
  let score = DOG.hears * DOG.hears;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] === ZState.Sleep) continue;
    const d2 = (z.x[i] - e.x) ** 2 + (z.y[i] - e.y) ** 2;
    if (d2 >= score) continue;
    score = d2;
    best = i;
  }
  body.seen = best;
  if (best < 0 || body.bark > 0) return;
  body.bark = DOG.every;
  sim.bus.emit(Ev.Bark, e.x, e.y, datan2(z.y[best] - e.y, z.x[best] - e.x));
}

export const dog: Kind = {
  place(sim, e) {
    const { s, world } = sim;
    const { base } = s;
    const calm = (x: number, y: number): boolean => dangerOf(world, x, y) <= 1;
    const at =
      openPlace(sim, base.x, base.y, 420, 800, s.day * 8 + 5, calm) ??
      openPlace(sim, base.x, base.y, 300, 1000, s.day * 8 + 5);
    if (!at) return false;
    e.x = at.x;
    e.y = at.y;
    return true;
  },
  warn(sim, e) {
    say(sim, 'event.dog.warn', { region: regionName(sim, e.x, e.y) });
    sim.bus.emit(Ev.Bark, e.x, e.y, 0);
    return true;
  },
  begin() {
    body.angle = 0;
  },
  step(sim, e) {
    if (e.state !== Stage.Acting && !isTame(e)) return;
    const { s } = sim;
    const { player: p } = s;
    if (body.bark > 0) body.bark -= DT;
    if (isTame(e)) goHome(sim, e);
    else if (near(e, p.x, p.y, DOG.shy) && p.running) body.angle = datan2(p.y - e.y, p.x - e.x);
    if (s.tick % 6 !== 0) return;
    listen(sim, e);
    const z = s.zombies;
    if (body.seen >= 0) body.angle = datan2(z.y[body.seen] - e.y, z.x[body.seen] - e.x);
    else if (!body.moving && near(e, p.x, p.y, 120)) body.angle = datan2(p.y - e.y, p.x - e.x);
  },
  stays: e => e.state === Stage.Acting || isTame(e),
};

export const dogDeed: Deed = {
  kind: 'feed',
  find(sim, _x, _y, reach) {
    const e = acting(sim.s, 'dog');
    if (!e || !withinReach(sim, e.x, e.y, Math.max(reach, DOG.reach))) return null;
    const has = countIn(sim.s.player.slots, 'food') > 0;
    return {
      kind: 'feed',
      id: 0,
      x: e.x,
      y: e.y,
      label: has ? 'event.do.feed' : 'event.do.feedNeed',
      arg: '',
      hold: has ? 0.8 : 0,
      rank: 1,
    };
  },
  done(sim) {
    const { s } = sim;
    const e = acting(s, 'dog');
    if (!e) return;
    if (takeFrom(s.player.slots, 'food', 1) === 0) {
      say(sim, 'event.do.feedNeed');
      return;
    }
    e.state = Stage.Stays;
    s.story.flags.dog = 1;
    tally(sim, 'dogFed');
    say(sim, 'event.dog.joined');
  },
};
