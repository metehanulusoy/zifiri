import { Ev } from './bus.ts';
import { From } from './noise.ts';
import type { Sim, System } from './sim.ts';
import { ZFlag, ZState } from './state.ts';
import { source } from './zombie/steer.ts';

/** Tiles worked on per tick: a new map of ways is spread over some frames. */
const PER_TICK = { player: 2400, base: 5000, lure: 2400, trail: 2400 } as const;

let lureAt = -999;

/** Whoever was on the way to a place that had called him when the game was saved still knows the way there. */
function recall(sim: Sim): void {
  const { flow, s } = sim;
  const { zombies: z } = s;
  let last = -1;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] !== ZState.Investigate || (z.flags[i] & ZFlag.Lured) === 0) continue;
    if (last < 0 || z.t[i] < z.t[last]) last = i;
  }
  if (last < 0) return;
  flow.trail.aim(source(sim), z.tx[last], z.ty[last]);
  flow.trail.run(1e9);
}

/**
 * Maps of ways that every zombie reads: to the player, to the base and to the last loud noise. The fourth is only
 * aimed when somebody needs it: at night by those who hunt the player, to his trail, see zombie/horde.ts, and by day
 * by the director, to the place that has called a group.
 */
export const fields: System = {
  name: 'fields',
  init(sim) {
    const { flow, s } = sim;
    lureAt = -999;
    flow.base.aim(source(sim), s.base.x, s.base.y);
    flow.base.run(1e9);
    flow.player.aim(source(sim), s.player.x, s.player.y);
    flow.player.run(1e9);
    recall(sim);
  },
  step(sim) {
    const { s, flow, grid } = sim;
    const { base, player } = flow;
    // Somebody who stands still in a town that does not change needs no new map four times a second.
    const same = player.version === grid.version && player.leadsTo(s.player.x, s.player.y, 3);
    if (s.tick % (same ? 120 : 15) === 0 && !player.working) player.aim(source(sim), s.player.x, s.player.y);
    player.run(PER_TICK.player);
    const moved = base.goalX !== s.base.x || base.goalY !== s.base.y;
    if (!base.working && s.tick % 30 === 0 && (moved || base.version !== grid.version))
      base.aim(source(sim), s.base.x, s.base.y);
    base.run(PER_TICK.base);
    flow.lure.run(PER_TICK.lure);
    flow.trail.run(PER_TICK.trail);
  },
  on: {
    [Ev.Noise](sim, e) {
      const { bus, s } = sim;
      const from = bus.b(e);
      if (from === From.Zombie || from === From.Generator || from === From.Step) return;
      if (bus.a(e) < 100 || (s.tick - lureAt < 45 && from !== From.Lure)) return;
      // Noise the player makes himself is covered by the field that leads to him.
      if (from !== From.Lure && sim.flow.player.leadsTo(bus.x(e), bus.y(e), 40)) return;
      lureAt = s.tick;
      // No way leads into the lake: whatever rings in there is looked for on the shore.
      const { x, y } = sim.flow.base.nearest(bus.x(e), bus.y(e));
      sim.flow.lure.aim(source(sim), x, y);
    },
  },
};
