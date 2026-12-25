import { MAX_ZOMBIES } from '../state.ts';
import type { Sim } from '../sim.ts';

export type Work = 'battery' | 'tyre' | 'fuel' | 'weld';

export interface Pose {
  x: number;
  y: number;
  angle: number;
}

/** How long and how the driver has been trying to get out of a place that holds the truck, see wedge.ts. */
export interface Wedge {
  /** Where it was when he began, and seconds of pushing since then. */
  x: number;
  y: number;
  t: number;
  /** The first way he tried, and whether he has tried another one. */
  way: number;
  turned: boolean;
  /** Where it came free the last time, how often in a row near there, and the place it slides to now. */
  lastX: number;
  lastY: number;
  times: number;
  out: Pose | null;
}

/**
 * Small things about driving that are not worth saving: they settle within a second, so a loaded
 * game simply starts with the wheels straight.
 */
export interface Mind {
  /** Turning speed of every vehicle, radians per second. */
  yaw: number[];
  /** Seconds the handbrake still holds, and until the next squeal, engine pulse, horn and crash. */
  brake: number;
  skid: number;
  hum: number;
  horn: number;
  crash: number;
  /** Seconds it still backs off from a wall, or pulls ahead because its tail is against one. */
  stuck: number;
  ahead: number;
  /** Seconds it has been going backwards, and which way the nose swings round, 0 for not at all. */
  back: number;
  swing: number;
  /** Which way the last wall pushes, and seconds the driver steers along it instead of into it. */
  wallX: number;
  wallY: number;
  along: number;
  /** That wall was built by the player, and seconds he has been pushing against it. */
  own: boolean;
  held: number;
  /** The driver wants to get out as soon as it is slow enough. */
  leaving: boolean;
  /** Tick of the last getting in or out, so that one key press never does both. */
  changed: number;
  warnedFuel: boolean;
  warnedBattery: boolean;
  /** What the hands are doing on the truck, and seconds per piece. */
  work: Work | null;
  unit: number;
  /** Tick at which each zombie was last run over. */
  hitAt: Int32Array;
  wedge: Wedge;
}

const minds = new WeakMap<Sim, Mind>();

export function mindOf(sim: Sim): Mind {
  let m = minds.get(sim);
  if (!m) {
    m = {
      yaw: sim.s.vehicles.map(() => 0),
      brake: 0,
      skid: 0,
      hum: 0,
      horn: 0,
      crash: 0,
      stuck: 0,
      ahead: 0,
      back: 0,
      swing: 0,
      wallX: 0,
      wallY: 0,
      along: 0,
      own: false,
      held: 0,
      leaving: false,
      changed: -1,
      warnedFuel: false,
      warnedBattery: false,
      work: null,
      unit: 1,
      hitAt: new Int32Array(MAX_ZOMBIES).fill(-1000),
      wedge: { x: 0, y: 0, t: 0, way: 0, turned: false, lastX: -999, lastY: -999, times: 0, out: null },
    };
    minds.set(sim, m);
  }
  return m;
}
