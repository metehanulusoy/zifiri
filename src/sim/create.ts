import { Rng } from '../core/rng.ts';
import { BAG } from '../data/items.ts';
import type { Difficulty, Mode } from '../data/game.ts';
import { REGION_KEYS } from '../data/regions.ts';
import { POWER_ORDER } from '../data/structures.ts';
import { TOWN_PLAN, type World } from '../world/grid.ts';
import { Bus } from './bus.ts';
import { fitBag, makeStack } from './bag.ts';
import { FlowField } from './flow.ts';
import { applyEdits, createGrid, rebuildGrid } from './gridmap.ts';
import { idleInput } from './input.ts';
import type { Sim, System } from './sim.ts';
import {
  createNight,
  createZombies,
  SAVE_VERSION,
  type CustomRules,
  type GameState,
  type Player,
  type Slots,
} from './state.ts';

export interface NewGame {
  seed: number;
  mode: Mode;
  difficulty: Difficulty;
  oneLife?: boolean;
  custom?: Partial<CustomRules>;
  cap?: number;
  /** Developer address: start on this day. */
  day?: number;
}

function createPlayer(): Player {
  const slots: Slots = new Array(BAG.hot + BAG.sizes[0]).fill(null);
  slots[0] = makeStack('crowbar');
  return {
    x: 0,
    y: 0,
    px: 0,
    py: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    mode: 'free',
    crouch: false,
    running: false,
    hp: 100,
    stamina: 100,
    staminaWait: 0,
    food: 100,
    water: 100,
    sleep: 100,
    infection: 0,
    wet: 0,
    dark: 0,
    bleed: 0,
    steady: 0,
    aimed: 0,
    want: 0,
    cool: 0,
    reload: 0,
    swing: 1,
    rollT: 0,
    rollX: 0,
    rollY: 0,
    safe: 0,
    vault: null,
    action: null,
    focus: null,
    slots,
    hot: 0,
    gear: null,
    bag: null,
    light: { owned: true, on: false, charge: 240, dim: false, press: 0 },
    torch: 0,
    carrying: -1,
    vehicle: -1,
    box: null,
    xp: 0,
    level: 0,
    skills: [],
    gifts: [0, 0, 0],
    picks: 0,
    offer: [],
    lastBreath: 0,
    stats: {},
  };
}

export function createState(o: NewGame): GameState {
  return {
    version: SAVE_VERSION,
    seed: o.seed >>> 0,
    town: TOWN_PLAN,
    mode: o.mode,
    difficulty: o.difficulty,
    oneLife: o.oneLife ?? false,
    custom: { count: 1, speed: 1, loot: 1, night: 1, ...o.custom },
    harm: 1,
    cap: o.cap ?? 300,
    tick: 0,
    day: o.day ?? 1,
    t: 0,
    over: '',
    ending: '',
    rng: {},
    player: createPlayer(),
    zombies: createZombies(),
    shots: [],
    patches: [],
    drops: [],
    bodies: [],
    relics: [],
    structures: [],
    people: [],
    vehicles: [],
    edits: new Map(),
    edgeHp: new Map(),
    boxes: new Map(),
    heat: new Float32Array(256),
    base: {
      x: 0,
      y: 0,
      bed: -1,
      level: 1,
      moved: 0,
      glow: 0,
      trace: 0,
      traceT: 0,
      order: [...POWER_ORDER],
      street: false,
      fuse: false,
      resting: [],
      wall: [],
    },
    sky: { now: 'clear', next: 'clear', blend: 1, tomorrow: 'clear', thunder: 0, flash: 0, cover: 0, plan: [] },
    director: { tension: 0, phase: 3, t: 40, quiet: 0, call: null },
    night: createNight(),
    regions: [0, ...REGION_KEYS].map(() => ({ asleep: 0, awake: 0, live: false, cleared: 0 })),
    story: { notes: [], flags: {}, events: [], seen: [], quest: 0 },
    dialog: null,
    news: [],
    report: [],
    achievements: [],
  };
}

const STREAMS = ['ai', 'loot', 'wave', 'story'] as const;

/** Wraps a state and its freshly generated world into a running game. `fresh` is false for loaded saves. */
export function openSim(s: GameState, world: World, systems: readonly System[], fresh: boolean): Sim {
  const rng = Object.fromEntries(
    STREAMS.map(name => {
      const r = new Rng(s.seed, name);
      if (s.rng[name]) r.load(s.rng[name]);
      return [name, r];
    }),
  ) as Sim['rng'];
  const sim: Sim = {
    s,
    world,
    bus: new Bus(),
    input: idleInput(),
    held: 0,
    pressed: 0,
    later: [],
    rng,
    grid: createGrid(),
    flow: {
      player: new FlowField(96, 96),
      base: new FlowField(256, 256),
      lure: new FlowField(96, 96),
      trail: new FlowField(96, 96),
    },
    debug: { god: false, noWaves: false, noLoot: false },
  };
  applyEdits(sim);
  rebuildGrid(sim);
  // Older games lost the places of a skill with the first death.
  fitBag(s);
  for (const sys of systems) sys.init?.(sim, fresh);
  return sim;
}

/** Writes the generators back into the state; called before saving. */
export function sealState(sim: Sim): GameState {
  for (const name of STREAMS) sim.s.rng[name] = sim.rng[name].save();
  return sim.s;
}
