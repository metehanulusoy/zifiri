import { Cause, CAUSE_KIND } from '../bus.ts';
import type { Sim } from '../sim.ts';
import type { Action } from '../state.ts';
import { DT } from '../time.ts';

/** Starts work that keeps both hands busy for a while. Returns false when they already are. */
export function begin(sim: Sim, kind: string, id: number, total: number, slot = -1): boolean {
  const { player: p } = sim.s;
  if (p.mode !== 'free' || p.action || p.vehicle >= 0) return false;
  p.action = { kind, id, t: 0, total, slot };
  p.mode = 'act';
  p.reload = 0;
  return true;
}

/** The running action of this kind, or null. */
export function acting(sim: Sim, kind: string): Action | null {
  const { player: p } = sim.s;
  return p.mode === 'act' && p.action?.kind === kind ? p.action : null;
}

/** Lets an action go on for a tick. Returns it on the tick it is finished; the hands are free again then. */
export function advance(sim: Sim, kind: string): Action | null {
  const a = acting(sim, kind);
  if (!a) return null;
  a.t += DT;
  if (a.t < a.total) return null;
  sim.s.player.action = null;
  sim.s.player.mode = 'free';
  return a;
}

export function cancel(sim: Sim): void {
  const { player: p } = sim.s;
  last = null;
  if (p.mode !== 'act') return;
  p.action = null;
  p.mode = 'free';
}

/** Hunger or a bleeding wound hurts once a second. That must not keep anybody from putting on a bandage. */
const CREEPING = new Set<number>([Cause.Hunger, Cause.Thirst, Cause.Infection, Cause.Bleeding, Cause.Cold]);

let last: Action | null = null;

export function rememberAct(sim: Sim): void {
  last = sim.s.player.mode === 'act' ? sim.s.player.action : null;
}

/** Any wound stops the hands; this lets them go on when the pain only came from within. */
export function carryOn(sim: Sim, cause: number): void {
  const { player: p } = sim.s;
  if (!CREEPING.has(cause % CAUSE_KIND) || p.mode !== 'free' || p.action) return;
  if (!last || last.t >= last.total) return;
  p.action = last;
  p.mode = 'act';
}
