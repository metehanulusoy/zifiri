/** What a fight sounds like: the player's moves, guns, blows, and what the dead answer. */
import { WEAPON_IDS } from '../data/weapons.ts';
import { ZOMBIE_KINDS } from '../data/zombies.ts';
import { Cause, CAUSE_KIND, Ev, HitKind } from '../sim/bus.ts';
import { midX, midY } from '../sim/economy/places.ts';
import { isIndoors } from '../sim/light.ts';
import { snowAmount } from '../sim/sky.ts';
import { Ground, MAP, TILE } from '../world/grid.ts';
import type { SoundId } from './bank.ts';
import type { Reactions } from './events.ts';
import { GUNS, stepOn, THROATS, weaponAt } from './materials.ts';
import { Once, type Stage } from './stage.ts';
import type { Cue } from './voices.ts';

const SWINGS: Partial<Record<string, SoundId>> = {
  crowbar: 'swing',
  spiked: 'swingHeavy',
  axe: 'swingHeavy',
  spear: 'swingBlade',
  machete: 'swingBlade',
};
const BLADES = new Set(['spear', 'machete', 'axe']);
/** The blows on the wall already say it in words. */
const WORDLESS: Cue = { mute: true, db: -2 };

const own = (st: Stage, x: number, y: number): boolean => {
  const { player: p } = st.sim.s;
  return (p.x - x) ** 2 + (p.y - y) ** 2 < 26 * 26;
};

function shot(st: Stage, e: number): void {
  const { sim, voices, rng } = st;
  const { bus } = sim;
  const x = bus.x(e);
  const y = bus.y(e);
  const weapon = weaponAt(bus.a(e));
  if (weapon === 'flamer') {
    st.machines.spray(st, x, y);
    return;
  }
  const g = weapon && GUNS[weapon];
  if (!g) return;
  const mine = own(st, x, y);
  const rank = mine ? undefined : 66;
  st.memory.shot = st.clock;
  if (bus.c(e) === 1) {
    voices.play('muffled', x, y, { mute: mine, rank });
    voices.play('casing', x, y, { late: rng.range(0.28, 0.42), mute: true });
    return;
  }
  voices.play(g.shot, x, y, { mute: mine, rank });
  if (g.far) {
    voices.press('shot');
    const tail = isIndoors(sim, x, y) ? 'roomShot' : g.far;
    if (weapon === 'smg') st.memory.burst(st.clock, x, y, tail);
    else voices.play(tail, x, y, { late: 0.03, mute: true });
  }
  if (g.after) voices.play(g.after, x, y, { late: g.wait, mute: true, db: mine ? 0 : -8 });
  if (g.casing) voices.play('casing', x, y, { late: g.wait + rng.range(0.24, 0.4), mute: true });
}

/** What the weapon does to the body; null when the weapon itself is all there is to hear. */
function impact(st: Stage, how: number, armor: boolean, x: number, y: number): SoundId | null {
  const { player: p } = st.sim.s;
  switch (how) {
    case HitKind.Blow:
      return armor ? 'hitArmor' : BLADES.has(p.slots[p.hot]?.id ?? '') ? 'hitBlade' : 'hitFlesh';
    case HitKind.Bullet:
    case HitKind.Nail:
      return armor ? 'hitArmor' : 'hitBullet';
    case HitKind.Arrow:
      return armor ? 'hitArmor' : 'hitArrow';
    case HitKind.Car:
      return 'hitCar';
    case HitKind.Trap:
      return trapAt(st, x, y);
    default:
      return null;
  }
}

function hitZombie(st: Stage, e: number): void {
  const { sim, voices, memory, clock, rng } = st;
  const { bus, s } = sim;
  const i = bus.a(e);
  const x = bus.x(e);
  const y = bus.y(e);
  const how = bus.d(e);
  const kind = ZOMBIE_KINDS[s.zombies.kind[i]] ?? 'walker';
  const blow = how === HitKind.Blow;
  const id = impact(st, how, kind === 'armored', x, y);
  // A load of shot lands as one thud, not as eight.
  if (id && (blow || memory.once(clock, Once.Impact, 0.05)))
    voices.play(id, x, y, how === HitKind.Nail ? { db: -6, rate: 1.2, rank: 40 } : undefined);
  const strong = how !== HitKind.Fire && how !== HitKind.Trap;
  if (s.zombies.alive[i] === 0 || !memory.once(clock, i, strong ? 0.35 : 1.6)) return;
  // The one the player strikes always answers; of a crowd under fire only some are heard.
  if (!blow && (!rng.chance(strong ? 0.85 : 0.4) || !memory.once(clock, Once.Cry, 0.1 + 0.25 * st.crowd))) return;
  const t = THROATS[kind];
  st.horde.speak(st, i, t.hit, t.shift);
  st.horde.spoke(st, i, 1.4);
}

/** Spikes, wire and the fence hurt in their own way. */
function trapAt(st: Stage, x: number, y: number): SoundId {
  let best: SoundId = 'hitWire';
  let near = 26 * 26;
  for (const q of st.sim.s.structures) {
    if (!q || (q.kind !== 'spikes' && q.kind !== 'barbed' && q.kind !== 'electricFence')) continue;
    const d = (midX(q) - x) ** 2 + (midY(q) - y) ** 2;
    if (d >= near) continue;
    near = d;
    best = q.kind === 'spikes' ? 'hitSpike' : q.kind === 'barbed' ? 'hitWire' : 'zap';
  }
  return best;
}

function killed(st: Stage, e: number): void {
  const { bus } = st.sim;
  const i = bus.a(e);
  const x = bus.x(e);
  const y = bus.y(e);
  const t = THROATS[ZOMBIE_KINDS[bus.b(e)] ?? 'walker'];
  if (t.die) st.horde.speak(st, i, t.die, t.shift);
  st.voices.play('fall', x, y, { late: st.rng.range(0.22, 0.38), mute: true });
}

/** Whoever goes for the player is always heard. Of those who beat on a wall it is one now and then. */
function lunge(st: Stage, e: number): void {
  const { sim, memory, clock } = st;
  const { bus } = sim;
  const { player: p } = sim.s;
  const i = bus.a(e);
  const t = THROATS[ZOMBIE_KINDS[bus.b(e)] ?? 'walker'];
  if (!t.lunge) return;
  const close = (bus.x(e) - p.x) ** 2 + (bus.y(e) - p.y) ** 2 < 44 * 44;
  if (!close && t.lunge === 'lunge') {
    if (!memory.once(clock, Once.Biter + i, 3) || !memory.once(clock, Once.Snarl, 0.4 + 0.5 * st.crowd)) return;
    st.horde.speak(st, i, 'lunge', t.shift, WORDLESS);
  } else st.horde.speak(st, i, t.lunge, t.shift);
  st.horde.spoke(st, i, 1.2);
}

/** Sounds the director puts somewhere out there, so that the dark is never empty. */
function distant(st: Stage, x: number, y: number, which: number): void {
  const { voices } = st;
  if (which === 0) voices.play('walkerIdle', x, y, { far: 1000, db: -2, rate: 0.82, rank: 34 });
  else if (which === 1) voices.play('dog', x, y);
  else voices.play('hitMetal', x, y, { far: 1100, db: -3, rate: 0.7, rank: 34 });
}

export const FIGHT: Reactions = {
  [Ev.Step](st, e) {
    const { bus, s, world } = st.sim;
    const { player: p } = s;
    const ground = bus.b(e);
    const tile = Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE);
    const id = stepOn(ground, snowAmount(s) > 0.6 && world.building[tile] === 0);
    st.voices.play(id, bus.x(e), bus.y(e), { db: p.crouch ? -12 : p.running ? 5 : 0, mute: true });
    if (bus.c(e) === 1 && ground !== Ground.Water && id !== 'stepSnow')
      st.voices.play('stepSplash', bus.x(e), bus.y(e), { db: p.crouch ? -14 : p.running ? 0 : -5, mute: true });
  },
  [Ev.Swing](st, e) {
    const { bus } = st.sim;
    const a = bus.a(e);
    const x = bus.x(e);
    const y = bus.y(e);
    if (a === WEAPON_IDS.length) st.voices.play('throwing', x, y);
    else if (a < 0) st.voices.play('swing', x, y, bus.b(e) === 1 ? { db: 1, rate: 0.8 } : { db: -4, rate: 1.15 });
    else st.voices.play(SWINGS[weaponAt(a) ?? ''] ?? 'swing', x, y);
  },
  [Ev.Shot]: shot,
  [Ev.DryFire]: (st, e) => void st.voices.play('dryFire', st.sim.bus.x(e), st.sim.bus.y(e)),
  [Ev.ReloadStart]: (st, e) => st.self.reload(weaponAt(st.sim.bus.a(e)), st.sim.bus.b(e)),
  [Ev.ReloadDone]: st => st.self.reloaded(st),
  [Ev.Roll]: (st, e) => void st.voices.play('roll', st.sim.bus.x(e), st.sim.bus.y(e)),
  [Ev.Vault]: (st, e) => void st.voices.play('vault', st.sim.bus.x(e), st.sim.bus.y(e)),
  [Ev.Hurt](st, e) {
    const { bus } = st.sim;
    const cause = bus.c(e) % CAUSE_KIND;
    // Hunger and fever gnaw, they do not strike.
    const within =
      cause !== Cause.Zombie &&
      cause !== Cause.Fire &&
      cause !== Cause.Blast &&
      cause !== Cause.Acid &&
      cause !== Cause.Crash &&
      cause !== Cause.Trap;
    if (!st.memory.once(st.clock, Once.Self, within ? 5 : 0.28)) return;
    st.voices.play('hurt', bus.x(e), bus.y(e), { db: within ? -9 : Math.min(2, -3 + bus.a(e) * 0.2) });
  },
  [Ev.Bitten]: (st, e) => void st.voices.play('bite', st.sim.bus.x(e), st.sim.bus.y(e)),
  [Ev.Died](st, e) {
    st.voices.play('lastWord', st.sim.bus.x(e), st.sim.bus.y(e));
    st.voices.play('fall', st.sim.bus.x(e), st.sim.bus.y(e), { late: 0.5, mute: true });
    st.music.sting('death');
  },
  [Ev.NoStamina](st, e) {
    if (st.memory.once(st.clock, Once.Gasp, 4)) st.voices.play('gasp', st.sim.bus.x(e), st.sim.bus.y(e));
  },
  /** Bullets of the player and the guards were heard as a shot; a turret has nothing but this. */
  [Ev.Tracer](st, e) {
    const { bus } = st.sim;
    if (bus.c(e) === -2) st.voices.play('nailgun', bus.x(e), bus.y(e), { db: -3, rate: 0.9, rank: 58 });
  },
  [Ev.HitZombie]: hitZombie,
  [Ev.HitWall](st, e) {
    const { bus } = st.sim;
    const x = bus.x(e);
    const y = bus.y(e);
    const what = bus.b(e);
    const id: SoundId = what === 1 ? 'hitWood' : what === 2 ? 'hitMetal' : what === 3 ? 'glassCrack' : 'hitStone';
    const bullet = st.memory.shot === st.clock;
    st.voices.play(id, x, y, { db: bullet ? -5 : 0, rate: bullet ? 1.25 : 1, mute: own(st, x, y) || bullet });
    if (bullet && (what === 0 || what === 2) && st.rng.chance(0.35))
      st.voices.play('ricochet', x, y, { late: 0.02, mute: true });
  },
  [Ev.Killed]: killed,
  [Ev.Explosion](st, e) {
    const { bus } = st.sim;
    const x = bus.x(e);
    const y = bus.y(e);
    if (bus.b(e) === 2) {
      st.voices.play('ignite', x, y);
      return;
    }
    st.voices.play(bus.b(e) === 1 ? 'boomerBurst' : 'explosion', x, y);
    st.voices.press('blast');
    if (bus.b(e) === 0)
      st.voices.play(isIndoors(st.sim, x, y) ? 'roomShot' : 'valleyLong', x, y, { late: 0.05, db: 3, mute: true });
  },
  [Ev.Landed](st, e) {
    const { bus } = st.sim;
    const x = bus.x(e);
    const y = bus.y(e);
    const what = bus.a(e);
    if (what === 0) st.voices.play('glassBreak', x, y, { db: -4, mute: true });
    else if (what === 1) st.voices.play('pickMetal', x, y, { db: 5, rate: 0.8, far: 260 });
    else if (what === 2) st.voices.play('switchClick', x, y, { db: 4 });
    else if (what === 3) st.voices.play('flareStart', x, y);
    else if (what === 4) st.voices.play('sizzle', x, y);
    else st.voices.play('hitWood', x, y, { db: -10, rate: 1.3, mute: true });
  },
  /** The voices are planned from the zombies themselves; one who has something to say comes sooner. */
  [Ev.Groan](st, e) {
    const { bus } = st.sim;
    if (bus.a(e) < 0) distant(st, bus.x(e), bus.y(e), bus.b(e));
    else st.horde.nudge(st, bus.a(e));
  },
  [Ev.Noticed](st, e) {
    const { bus } = st.sim;
    const i = bus.a(e);
    const kind = ZOMBIE_KINDS[bus.b(e)] ?? 'walker';
    if (
      kind === 'screamer' ||
      kind === 'boomer' ||
      !st.memory.once(st.clock, bus.c(e) === 1 ? Once.Saw : Once.Heard, 0.3)
    )
      return;
    const t = THROATS[kind];
    const deep = kind === 'giant' || kind === 'shepherd' || kind === 'shade';
    st.horde.speak(st, i, deep ? t.idle : bus.c(e) === 1 ? 'spotted' : 'wonder', deep ? 1.05 : t.shift);
    st.horde.spoke(st, i, 1.6);
  },
  [Ev.Lunge]: lunge,
  [Ev.Windup](st, e) {
    const { bus } = st.sim;
    const t = THROATS[ZOMBIE_KINDS[bus.b(e)] ?? 'walker'];
    if (t.draw) st.horde.speak(st, bus.a(e), t.draw);
    st.horde.spoke(st, bus.a(e), 3);
  },
  [Ev.Scream](st, e) {
    const { bus } = st.sim;
    const x = bus.x(e);
    const y = bus.y(e);
    const r = bus.a(e);
    if (r === 0) {
      // Far away: it lasts, it does not hurt, and it means that somebody is coming.
      st.voices.play('scream', x, y, { far: 1500, db: -7, rate: 0.9 });
      return;
    }
    st.voices.press('scream');
    st.voices.play(r > 800 ? 'shepherdRoar' : 'scream', x, y);
  },
  [Ev.Spit]: (st, e) => st.horde.speak(st, st.sim.bus.a(e), 'spit'),
  [Ev.Charge]: (st, e) => st.horde.speak(st, st.sim.bus.a(e), 'giantCharge'),
  [Ev.Stunned](st, e) {
    const { bus, s } = st.sim;
    const i = bus.a(e);
    const kind = ZOMBIE_KINDS[s.zombies.kind[i]] ?? 'walker';
    if (kind === 'giant') st.voices.play('breakWood', bus.x(e), bus.y(e), { rate: 0.72, mute: true });
    st.horde.speak(st, i, kind === 'giant' ? 'giantHit' : kind === 'shepherd' ? 'shepherdHit' : 'dazed');
    st.horde.spoke(st, i, 2.5);
  },
};
