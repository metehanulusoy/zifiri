import { TICKS } from '../../data/game.ts';
import { WAVES } from '../../data/nights.ts';
import { PACK } from '../../data/pack.ts';
import { LIGHT_RULE } from '../../data/zombies.ts';
import { MAP, TILE } from '../../world/grid.ts';
import type { FlowField } from '../flow.ts';
import { canBeLit, isIndoors, lampLight } from '../light.ts';
import type { Sim } from '../sim.ts';
import { ZFlag, type GameState } from '../state.ts';
import { isFinal } from '../time.ts';
import { carriesLight } from './senses.ts';
import { follow, halt, roam, source } from './steer.ts';

/** So many pixels ahead they look for the edge of the light. */
const AHEAD = [12, 28];
/** After so many ticks behind somebody who stands they stay there too, or they would push him into the light. */
const HELD = 8;

/** Would the next steps lead into the light of the base, now or once its switches are up? */
function lightAhead(sim: Sim, i: number): boolean {
  const { zombies: z } = sim.s;
  const dx = z.gx[i] - z.x[i];
  const dy = z.gy[i] - z.y[i];
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1) return false;
  const middle = (v: number): number => (Math.floor(v / TILE) + 0.5) * TILE;
  const lit = (x: number, y: number): boolean =>
    lampLight(sim, middle(x), middle(y)) >= LIGHT_RULE.dark || canBeLit(sim, middle(x), middle(y));
  return AHEAD.some((r, k) => {
    const x = z.x[i] + (dx / d) * r;
    const y = z.y[i] + (dy / d) * r;
    // On a slant the first steps may cut the corner of the field beside.
    return lit(x, y) || (k === 0 && (lit(x, z.y[i]) || lit(z.x[i], y)));
  });
}

/** The player has given himself away, as a rule where he stands: this is where his hunters will look for him. */
export function leaveTrail(s: GameState, x = s.player.x, y = s.player.y): void {
  s.night.trail.x = x;
  s.night.trail.y = y;
}

/** Does the player carry or drive a light through the open? It can be seen from afar. */
export function shines(sim: Sim): boolean {
  const { player: p, vehicles } = sim.s;
  if (p.mode === 'dead' || isIndoors(sim, p.x, p.y)) return false;
  const car = vehicles[p.vehicle];
  return car?.kind === 'truck' ? car.lights : carriesLight(p);
}

/** What the hunters are after: the last trace of the player, and on the last night himself. */
export const quarry = (s: GameState): { x: number; y: number } => (isFinal(s) ? s.player : s.night.trail);

/** The map of ways to it. Only hunters need the one to the trail, so the first of them has it drawn. */
function wayToQuarry(sim: Sim): FlowField {
  const { s, flow, grid } = sim;
  if (isFinal(s)) return flow.player;
  const { x, y } = s.night.trail;
  const { trail } = flow;
  // Something is built or broken all the time in a fight; once a second is often enough to look again.
  const old = trail.version !== grid.version && s.tick % TICKS < 6;
  if (!trail.working && (old || !trail.leadsTo(x, y, WAVES.search / 2))) trail.aim(source(sim), x, y);
  return trail;
}

/** Is he where the trail ends? When it leads into a room, that is neither the pavement nor the room beside it. */
function atTrail(sim: Sim, i: number, x: number, y: number): boolean {
  const { zombies: z } = sim.s;
  if ((z.x[i] - x) ** 2 + (z.y[i] - y) ** 2 >= WAVES.search * WAVES.search) return false;
  const room = (a: number, b: number): number => sim.world.room[Math.floor(b / TILE) * MAP + Math.floor(a / TILE)];
  const last = room(x, y);
  return last === 0 || room(z.x[i], z.y[i]) === last;
}

/**
 * Leads a hunter to his quarry. Returns true when there is nothing left but to look around: the trail is cold. After
 * a while he gives up and turns to the base like all the others.
 */
export function hunt(sim: Sim, i: number): boolean {
  const { zombies: z } = sim.s;
  const { x, y } = quarry(sim.s);
  if (!isFinal(sim.s) && atTrail(sim, i, x, y)) {
    if (sim.rng.ai.chance(WAVES.giveUp)) z.flags[i] &= ~ZFlag.Hunter;
    return true;
  }
  if (!follow(sim, i, wayToQuarry(sim))) roam(sim, i, x, y);
  z.tx[i] = z.x[i];
  z.ty[i] = z.y[i];
  return false;
}

/**
 * Nobody at the bed and nothing left to break: they pick up the trail of whoever sleeps in it. Returns false when it
 * ends right here. So a second bed in the house next door does not hold them until morning.
 */
export function pickUpTrail(sim: Sim, i: number): boolean {
  const { x, y } = quarry(sim.s);
  // Before the first dusk nobody has left one.
  if (sim.s.night.waves.length === 0 || atTrail(sim, i, x, y)) return false;
  sim.s.zombies.flags[i] |= ZFlag.Hunter;
  return true;
}

/** Does tonight's pack stand around the house by now, waiting for the scream? */
export function packWaits({ day, night }: GameState): boolean {
  const { waves } = night;
  return day === PACK.night && waves[PACK.wave - 1]?.state === 2 && waves[PACK.wave]?.state !== 2;
}

/**
 * Until its time comes a wave stands in the dark around the base, or its hunters around their quarry: everybody as
 * close as the lamps and his own place in the ring allow. Whoever is found there by a light waits no longer.
 */
export function gather(sim: Sim, i: number): void {
  const { s, flow } = sim;
  const { zombies: z } = s;
  if (lampLight(sim, z.x[i], z.y[i]) >= LIGHT_RULE.dark) {
    z.flags[i] &= ~ZFlag.Gathering;
    return;
  }
  // He has his place by now and holds it, however much the others push.
  if (z.t[i] > 0) {
    z.stuck[i] = 0;
    roam(sim, i, z.tx[i], z.ty[i]);
    return;
  }
  const hunter = (z.flags[i] & ZFlag.Hunter) !== 0;
  const { x, y } = hunter ? quarry(s) : s.base;
  if (!follow(sim, i, hunter ? wayToQuarry(sim) : flow.base)) roam(sim, i, x, y);
  const [near, far] = packWaits(s) ? PACK.ring : WAVES.ring;
  const place = far - ((far - near) * z.look[i]) / 255;
  const d2 = (z.x[i] - x) ** 2 + (z.y[i] - y) ** 2;
  const held = z.stuck[i] > HELD && d2 < far * far;
  // Nobody breaks anything either before the others are there.
  if (d2 > place * place && !held && z.goal[i] === 0 && !lightAhead(sim, i)) return;
  z.t[i] = 1;
  z.tx[i] = z.x[i];
  z.ty[i] = z.y[i];
  halt(sim, i);
}
