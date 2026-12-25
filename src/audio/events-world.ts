/** The rest of the world: doors, work, electricity, sky, people, cars and the story. */
import { STRUCTURES, type StructureKind } from '../data/structures.ts';
import { Ev } from '../sim/bus.ts';
import { midX, midY } from '../sim/economy/places.ts';
import { Part } from '../sim/time.ts';
import type { SoundId } from './bank.ts';
import type { Reactions } from './events.ts';
import { isWooden, itemAt, pickOf } from './materials.ts';
import { Once, type Stage } from './stage.ts';

const KINDS = Object.keys(STRUCTURES) as StructureKind[];

const kindOf = (st: Stage, id: number, index = -1): StructureKind | null =>
  KINDS[index] ?? st.sim.s.structures[id]?.kind ?? null;

/** Plays one sound where the event happened. */
const at =
  (id: SoundId, db = 0): Reactions[number] =>
  (st, e) =>
    void st.voices.play(id, st.sim.bus.x(e), st.sim.bus.y(e), { db });

function door(st: Stage, e: number): void {
  const { bus } = st.sim;
  const x = bus.x(e);
  const y = bus.y(e);
  const what = bus.a(e);
  const { player: p } = st.sim.s;
  const mine = (p.x - x) ** 2 + (p.y - y) ** 2 < 30 * 30;
  if (bus.b(e) === 1) {
    st.voices.play('garage', x, y, { rate: what === 0 ? 0.92 : 1, mute: mine });
    return;
  }
  const id: SoundId =
    what === 0
      ? 'doorClose'
      : what === 1
        ? 'doorOpen'
        : what === 2
          ? 'doorBreak'
          : what === 3
            ? 'doorLocked'
            : 'doorForced';
  st.voices.play(id, x, y, { mute: mine && what !== 2 && what !== 3 });
}

/** A switch is heard where it is: a match for a flame, a click for a lamp, a thud for the big ones. */
function lightSwitch(st: Stage, e: number): void {
  const { bus, s } = st.sim;
  const x = bus.x(e);
  const y = bus.y(e);
  const on = bus.a(e) === 1;
  if (bus.b(e) === 1) {
    st.voices.play('lampOff', x, y);
    return;
  }
  const { player: p } = s;
  const inHand = p.x === x && p.y === y;
  let flame = inHand && p.torch > 0;
  if (!inHand) {
    flame = s.patches.some(q => q.kind === 'candle' && q.x === x && q.y === y);
    for (const q of s.structures) {
      if (!q || (midX(q) - x) ** 2 + (midY(q) - y) ** 2 > 14 * 14) continue;
      if (q.kind === 'campfire' || q.kind === 'torchStand') flame = true;
    }
  }
  if (flame) st.voices.play(on ? 'match' : 'sizzle', x, y, { db: on ? 0 : -8, mute: true });
  else st.voices.play('switchClick', x, y, { rate: on ? 1 : 0.88, db: inHand ? 0 : 5 });
}

function built(st: Stage, e: number): void {
  const { bus } = st.sim;
  const kind = kindOf(st, bus.a(e), bus.b(e));
  const x = bus.x(e);
  const y = bus.y(e);
  st.voices.play('place', x, y);
  if (kind && !isWooden(kind)) st.voices.play('hitMetal', x, y, { db: -7, rate: 1.15, late: 0.05, mute: true });
}

function broken(st: Stage, e: number): void {
  const { bus } = st.sim;
  const kind = kindOf(st, bus.a(e), bus.b(e));
  const wood = !kind || isWooden(kind);
  st.voices.play(wood ? 'breakWood' : 'breakMetal', bus.x(e), bus.y(e));
  if (kind === 'electricFence' || kind === 'generator' || kind === 'projector')
    st.voices.play('zap', bus.x(e), bus.y(e), { late: 0.06, mute: true });
}

/** Twenty fists on a wall are a rhythm, not twenty sounds. */
function structureHit(st: Stage, e: number): void {
  const { bus } = st.sim;
  const { memory, clock } = st;
  if (!memory.once(clock, Once.Bang, 0.16) || !memory.once(clock, Once.Structure + bus.a(e), 0.45)) return;
  const kind = kindOf(st, bus.a(e));
  const hard = Math.min(3, bus.b(e) * 0.12) - 1 - 3 * st.crowd;
  st.voices.play(kind && !isWooden(kind) ? 'hitMetal' : 'hitWood', bus.x(e), bus.y(e), { db: hard });
}

/** One blow of the player's work, or the next piece that goes in. Null is heard as it runs. */
const BLOWS: Record<string, SoundId | null> = {
  build: 'hammer',
  upgrade: 'hammer',
  dismantle: 'hammer',
  'deed:structure': 'hammer',
  'deed:tower': 'hammer',
  'deed:stoke': 'pickWood',
  'deed:torchUp': 'pickWood',
  'deed:lab': 'pickGlass',
  'deed:refuel': null,
};

function repairing(st: Stage, e: number): void {
  const { bus, s } = st.sim;
  const { player: p } = s;
  const x = bus.x(e);
  const y = bus.y(e);
  // Somebody else is mending the wall.
  if ((p.x - x) ** 2 + (p.y - y) ** 2 > 52 * 52) {
    st.voices.play('hammer', x, y, { db: -3 });
    return;
  }
  const kind = p.action?.kind ?? st.self.doing;
  if (kind === 'deed:refit') {
    // Bolts for the wheel and the battery, sparks for the plates. Fuel pours by itself.
    const label = p.focus?.label;
    if (label === 'act.pourFuel') return;
    if (label === 'act.weld') st.voices.play('zap', x, y, { db: -5, mute: true });
    else st.voices.play('craft', x, y, { db: -2 });
    return;
  }
  const id = BLOWS[kind];
  if (id !== null) st.voices.play(id ?? 'craft', x, y);
}

/** A dog that smells one of the dead. The howl at the end is for the dogs far away. */
function bark(st: Stage, e: number): void {
  const { bus, s } = st.sim;
  const x = bus.x(e);
  const y = bus.y(e);
  if (s.people.some(p => p.x === x && p.y === y)) {
    st.voices.play('murmur', x, y);
    return;
  }
  if (!st.voices.play('dog', x, y, { take: st.rng.int(3), rank: 60, mute: true })) return;
  const { u, v, d } = st.look(x, y);
  st.words.point('bark', 62, 4, u, v, d, 900, 0.6, st.clock);
}

function searchDone(st: Stage, e: number): void {
  const { bus } = st.sim;
  if (bus.a(e) > 0) st.voices.play('zip', bus.x(e), bus.y(e), { db: 1 });
  else st.voices.play('place', bus.x(e), bus.y(e), { db: -9, rate: 1.2 });
}

export const WORLD: Reactions = {
  [Ev.Healed]: at('pickSoft'),
  [Ev.Ate](st, e) {
    const { bus } = st.sim;
    const id: SoundId = (['paper', 'pickGlass', 'teaGlass', 'drink'] as const)[bus.a(e)] ?? 'paper';
    st.voices.play(id, bus.x(e), bus.y(e), { db: -4 });
  },
  /** Out of bed, or back from the dead with a gulp of air. */
  [Ev.Woke](st, e) {
    const back = st.music.asleep;
    st.music.wake();
    st.voices.play(back ? 'gasp' : 'pickSoft', st.sim.bus.x(e), st.sim.bus.y(e), { db: back ? 0 : -2 });
  },
  [Ev.LevelUp]: st => st.music.sting('level'),
  [Ev.LightSwitch]: lightSwitch,

  [Ev.Glass]: at('glassBreak'),
  [Ev.Door]: door,
  [Ev.StructureHit]: structureHit,
  [Ev.StructureBroken]: broken,
  [Ev.Built]: built,
  [Ev.Repaired]: at('place', -5),
  [Ev.Removed]: at('breakWood', -10),
  [Ev.Power](st, e) {
    const { bus } = st.sim;
    const what = bus.a(e);
    const blown = what === 0 && st.sim.s.base.fuse;
    st.voices.play(
      what === 2 ? 'powerWeak' : blown ? 'fuseBlow' : what === 1 ? 'lampOn' : 'lampOff',
      bus.x(e),
      bus.y(e),
    );
  },
  [Ev.Generator]: (st, e) =>
    void st.voices.play(
      st.sim.bus.a(e) === 1 ? 'generatorStart' : 'generatorStop',
      st.sim.bus.x(e),
      st.sim.bus.y(e),
    ),
  [Ev.SearchStart]: at('zip'),
  [Ev.SearchDone]: searchDone,
  [Ev.Pickup](st, e) {
    const { bus } = st.sim;
    st.voices.play(pickOf(itemAt(bus.a(e))), bus.x(e), bus.y(e));
  },
  [Ev.Crafted](st, e) {
    const { bus } = st.sim;
    const made = itemAt(bus.a(e));
    st.voices.play('place', bus.x(e), bus.y(e), { db: made ? -6 : 0 });
    if (made) st.voices.play(pickOf(made), bus.x(e), bus.y(e), { late: 0.12, db: 2 });
  },
  [Ev.Chop]: (st, e) =>
    void st.voices.play(st.sim.bus.a(e) === 1 ? 'treeFall' : 'chop', st.sim.bus.x(e), st.sim.bus.y(e)),
  [Ev.Repairing]: repairing,

  [Ev.Phase](st, e) {
    if (st.sim.bus.a(e) === Part.Dawn) st.air.morning(st);
  },
  [Ev.Thunder](st, e) {
    const { bus } = st.sim;
    const a = bus.a(e);
    // The dry thunder of a red day has its own voice, see RedSign.
    if (st.memory.dry === st.clock) return;
    st.voices.play(a >= 0.5 ? 'thunderNear' : 'thunderFar', bus.x(e), bus.y(e), {
      db: a >= 0.5 ? (a - 1) * 8 : -4,
    });
  },
  [Ev.WaveWarn](st, e) {
    const { bus, s } = st.sim;
    // Two arrows can be read. When they come from everywhere, one line says so.
    if ((s.night.waves[bus.b(e) - 1]?.ways.length ?? 0) > 3) {
      st.words.tell('hordeAll', 90, 4, 0.6, st.clock);
      return;
    }
    const { u, v, d } = st.look(bus.x(e), bus.y(e));
    st.words.point('horde', 90, 4, u, v, d, 1000, 0.6, st.clock);
  },
  [Ev.WaveStart]: st => st.music.sting('wave'),
  [Ev.Hush](st) {
    st.voices.press('hush');
    st.air.silence(st, 5);
  },
  // The Shepherd stands at the edge of the picture and should sound farther away than that.
  [Ev.Bell]: at('bell', -5),
  [Ev.NightWon](st, e) {
    st.music.sting('won');
    st.music.nights = st.sim.bus.a(e);
    st.scene.morning(st.clock);
  },
  [Ev.RedSign](st, e) {
    const step = st.sim.bus.a(e);
    if (step === 2) {
      st.memory.dry = st.clock;
      st.voices.play('thunderDry', st.sim.bus.x(e), st.sim.bus.y(e));
    } else if (step === 3) st.music.sting('red');
  },
  /** A wave from many sides: flock after flock and a moan under each, or the directions would blur. */
  [Ev.Birds](st, e) {
    const { bus, s } = st.sim;
    const x = bus.x(e);
    const y = bus.y(e);
    const late = 0.45 * Math.min(4, st.memory.turn(st.clock));
    const horde = s.night.waves.some(w => w.state === 1);
    st.voices.play('wings', x, y, { late, mute: horde });
    if (horde)
      st.voices.play('walkerIdle', x, y, { far: 1100, rate: 0.8, db: 1, rank: 82, mute: true, late: late + 0.4 });
  },

  [Ev.Joined]: st => st.music.sting('quest'),
  [Ev.Lost](st, e) {
    const { bus } = st.sim;
    if (bus.b(e) === 0) st.voices.play('lastWord', bus.x(e), bus.y(e), { far: 520, db: -2 });
    else st.voices.play('doorClose', bus.x(e), bus.y(e));
  },
  [Ev.Bark]: bark,
  [Ev.Talk]: at('murmur', 2),
  [Ev.Engine](st, e) {
    const { bus } = st.sim;
    const what = bus.a(e);
    st.voices.play(what === 1 ? 'truckStart' : what === 0 ? 'truckStop' : 'truckDead', bus.x(e), bus.y(e));
  },
  [Ev.Crash](st, e) {
    const { bus } = st.sim;
    const hard = bus.a(e);
    if (hard < 0.35) st.voices.play('hitCar', bus.x(e), bus.y(e), { db: -4 + 10 * hard });
    else {
      st.voices.play('crash', bus.x(e), bus.y(e), { db: -7 + 7 * hard });
      if (hard > 0.7) st.voices.press('blast');
    }
  },
  [Ev.Horn](st, e) {
    const { bus } = st.sim;
    if (bus.a(e) === 1) st.voices.play('bikeBell', bus.x(e), bus.y(e));
    else st.machines.honk(st, bus.x(e), bus.y(e));
  },
  [Ev.Skid](st, e) {
    const { bus } = st.sim;
    const strength = Math.min(1, bus.a(e) || 1);
    st.voices.play('skid', bus.x(e), bus.y(e), { db: -9 + 9 * strength });
  },
  [Ev.Radio](st, e) {
    st.voices.play('radioTune', st.sim.bus.x(e), st.sim.bus.y(e));
    st.machines.tune(st, 9);
  },
  [Ev.Note]: at('paper', 2),
  [Ev.Helicopter]: (st, e) => st.machines.helicopter(st, st.sim.bus.a(e), st.sim.bus.x(e), st.sim.bus.y(e)),
  [Ev.Achievement]: st => st.music.sting('award'),
  [Ev.Quest]: st => st.music.sting('quest'),
  [Ev.Ending]: (st, e) => st.music.finale(st.sim.bus.a(e)),
};
