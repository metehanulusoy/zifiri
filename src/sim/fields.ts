import { Ev } from './bus.ts';
import { From } from './noise.ts';
import type { System } from './sim.ts';
import { source } from './zombie/steer.ts';

/** Tiles worked on per tick: a new map of ways is spread over some frames. */
const PER_TICK = { player: 2400, base: 5000, lure: 2400, trail: 2400 } as const;

let lureAt = -999;

/**
 * Maps of ways that every zombie reads: to the player, to the base and to the last loud noise. The fourth leads to the
 * trail of the player and is only aimed when somebody hunts him, see zombie/horde.ts.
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
      sim.flow.lure.aim(source(sim), bus.x(e), bus.y(e));
    },
  },
};
