/**
 * Every sound of the game in one table. Loudness is what reaches the ear right next to the source, in
 * LUFS; the engine measures each take and sets its gain, so changing a recipe never upsets the mix.
 */
import type { Recipe } from './dsp.ts';
import * as beasts from './make-beasts.ts';
import * as body from './make-body.ts';
import * as clicks from './make-clicks.ts';
import * as dead from './make-dead.ts';
import * as ghosts from './make-ghosts.ts';
import * as guns from './make-guns.ts';
import * as hits from './make-hits.ts';
import * as house from './make-house.ts';
import * as motors from './make-motors.ts';
import * as power from './make-power.ts';
import * as screams from './make-screams.ts';
import * as sky from './make-sky.ts';
import * as steps from './make-steps.ts';
import * as wild from './make-wild.ts';

export type BusName = 'player' | 'weapons' | 'horde' | 'alarm' | 'world' | 'air' | 'ui';

export interface SoundDef {
  make: Recipe;
  khz: number;
  takes: number;
  /** LUFS next to the source. */
  loud: number;
  /** Pixels at which it falls silent; 0 plays at the ear, without a place. */
  range: number;
  bus: BusName;
  /** 0..100: who may take whose voice when all are in use. */
  rank: number;
  /** So many at once at most. */
  cap: number;
  /** 0 is made first: what the first minute needs. */
  group: 0 | 1 | 2;
  loop: boolean;
  /** Share that goes to the room or the valley. */
  wet: number;
  /** Random change of speed and pitch per playing. */
  vary: number;
}

const s = (
  make: Recipe,
  khz: number,
  takes: number,
  loud: number,
  range: number,
  bus: BusName,
  rank: number,
  cap: number,
  group: 0 | 1 | 2,
  more: Partial<Pick<SoundDef, 'loop' | 'wet' | 'vary'>> = {},
): SoundDef => ({
  make,
  khz,
  takes,
  loud,
  range,
  bus,
  rank,
  cap,
  group,
  loop: false,
  wet: 0.12,
  vary: 0.06,
  ...more,
});

const loop = { loop: true, vary: 0 } as const;
const bare = { wet: 0, vary: 0.02 } as const;

// prettier-ignore
export const SOUNDS = {
  // name            recipe               kHz takes LUFS range bus     rank cap group
  stepHard:      s(steps.stepHard,         24, 6, -26,  260, 'player',  50, 3, 0),
  stepWood:      s(steps.stepWood,         24, 6, -25,  260, 'player',  50, 3, 0, { wet: 0.2 }),
  stepDirt:      s(steps.stepDirt,         24, 6, -28,  240, 'player',  50, 3, 0),
  stepGrass:     s(steps.stepGrass,        24, 6, -28,  240, 'player',  50, 3, 0),
  stepGravel:    s(steps.stepGravel,       24, 6, -25,  260, 'player',  50, 3, 1),
  stepMud:       s(steps.stepMud,          24, 6, -26,  240, 'player',  50, 3, 0),
  stepSnow:      s(steps.stepSnow,         24, 6, -26,  240, 'player',  50, 3, 2),
  stepSoft:      s(steps.stepSoft,         24, 5, -29,  220, 'player',  50, 3, 0),
  stepMetal:     s(steps.stepMetal,        24, 5, -24,  280, 'player',  50, 3, 1, { wet: 0.22 }),
  stepSplash:    s(steps.stepSplash,       24, 5, -30,  240, 'player',  45, 2, 1),
  roll:          s(steps.roll,             24, 2, -25,  260, 'player',  60, 2, 0),
  vault:         s(steps.vault,            24, 2, -23,  260, 'player',  60, 2, 0),
  fall:          s(steps.fall,             24, 4, -25,  320, 'horde',   35, 4, 0),

  swing:         s(hits.swing,             24, 4, -26,  220, 'player',  60, 2, 0),
  swingHeavy:    s(hits.swingHeavy,        24, 3, -24,  220, 'player',  60, 2, 1),
  swingBlade:    s(hits.swingBlade,        24, 3, -26,  220, 'player',  60, 2, 1),
  throwing:      s(hits.throwing,          24, 2, -26,  220, 'player',  60, 2, 1),
  hitFlesh:      s(hits.hitFlesh,          24, 6, -17,  340, 'weapons', 82, 3, 0),
  hitBlade:      s(hits.hitBlade,          24, 4, -18,  340, 'weapons', 82, 3, 1),
  hitBullet:     s(hits.hitBullet,         24, 5, -23,  340, 'weapons', 62, 4, 1),
  hitArrow:      s(hits.hitArrow,          24, 3, -22,  340, 'weapons', 70, 2, 1),
  hitArmor:      s(hits.hitArmor,          24, 4, -20,  380, 'weapons', 72, 3, 2),
  hitSpike:      s(hits.hitSpike,          24, 3, -22,  340, 'world',   45, 3, 2),
  hitWire:       s(hits.hitWire,           24, 3, -25,  300, 'world',   40, 2, 2),
  hitCar:        s(hits.hitCar,            24, 3, -16,  420, 'weapons', 80, 3, 2),
  hitWood:       s(hits.hitWood,           24, 5, -19,  420, 'world',   42, 4, 0, { wet: 0.2 }),
  hitMetal:      s(hits.hitMetal,          24, 4, -20,  420, 'world',   42, 3, 1, { wet: 0.2 }),
  hitStone:      s(hits.hitStone,          24, 4, -24,  320, 'world',   35, 3, 1),
  ricochet:      s(hits.ricochet,          24, 4, -26,  320, 'world',   30, 2, 1, { wet: 0.3 }),
  glassCrack:    s(hits.glassCrack,        32, 3, -21,  420, 'world',   60, 2, 1),
  glassBreak:    s(hits.glassBreak,        32, 3, -16,  500, 'world',   75, 2, 0, { wet: 0.25 }),
  breakWood:     s(hits.breakWood,         24, 3, -16,  450, 'world',   75, 3, 0, { wet: 0.25 }),
  breakMetal:    s(hits.breakMetal,        24, 2, -15,  560, 'world',   76, 2, 2, { wet: 0.25 }),

  pistol:        s(guns.pistol,            32, 4, -14,  700, 'weapons', 85, 3, 0, { wet: 0.2, vary: 0.04 }),
  shotgun:       s(guns.shotgun,           32, 3, -12,  760, 'weapons', 86, 2, 1, { wet: 0.22, vary: 0.04 }),
  rifle:         s(guns.rifle,             32, 3, -12,  860, 'weapons', 86, 2, 1, { wet: 0.22, vary: 0.04 }),
  smg:           s(guns.smg,               32, 6, -18,  720, 'weapons', 84, 4, 1, { wet: 0.16, vary: 0.04 }),
  muffled:       s(guns.muffled,           32, 4, -23,  320, 'weapons', 85, 4, 1),
  nailgun:       s(guns.nailgun,           24, 4, -20,  360, 'weapons', 84, 3, 1),
  bow:           s(guns.bow,               24, 3, -24,  260, 'weapons', 84, 2, 1),
  valleySmall:   s(guns.valleySmall,       16, 3, -27,  900, 'weapons', 66, 3, 0, { wet: 0 }),
  valleyBig:     s(guns.valleyBig,         16, 2, -23,  980, 'weapons', 67, 2, 1, { wet: 0 }),
  valleyLong:    s(guns.valleyLong,        16, 2, -23, 1100, 'weapons', 67, 2, 1, { wet: 0 }),
  roomShot:      s(guns.roomShot,          16, 3, -23,  500, 'weapons', 66, 3, 0, { wet: 0 }),
  casing:        s(clicks.casing,          24, 4, -39,  160, 'world',   12, 2, 1),
  magOut:        s(clicks.magOut,          32, 2, -24,  200, 'player',  70, 2, 0),
  magIn:         s(clicks.magIn,           32, 2, -22,  200, 'player',  70, 2, 0),
  rack:          s(clicks.rack,            32, 2, -21,  220, 'player',  70, 2, 0),
  pump:          s(clicks.pump,            32, 2, -20,  240, 'player',  70, 2, 1),
  shell:         s(clicks.shell,           32, 3, -24,  200, 'player',  70, 2, 1),
  bolt:          s(clicks.bolt,            32, 2, -21,  220, 'player',  70, 2, 1),
  nock:          s(clicks.nock,            24, 2, -28,  180, 'player',  65, 1, 1),
  pour:          s(clicks.pour,            24, 1, -25,  200, 'player',  65, 1, 2),
  dryFire:       s(clicks.dryFire,         32, 2, -25,  180, 'player',  72, 1, 0),

  doorOpen:      s(house.doorOpen,         24, 3, -22,  300, 'world',   58, 2, 0, { wet: 0.25 }),
  doorClose:     s(house.doorClose,        24, 3, -20,  320, 'world',   58, 2, 0, { wet: 0.25 }),
  doorLocked:    s(house.doorLocked,       24, 2, -23,  260, 'world',   62, 1, 0, { wet: 0.2 }),
  doorForced:    s(house.doorForced,       24, 2, -17,  450, 'world',   76, 1, 0, { wet: 0.25 }),
  doorBreak:     s(house.doorBreak,        24, 2, -14,  480, 'world',   78, 2, 1, { wet: 0.3 }),
  garage:        s(clicks.garage,          24, 2, -17,  480, 'world',   66, 1, 1, { wet: 0.25 }),
  hammer:        s(house.hammer,           24, 4, -20,  360, 'world',   52, 2, 1, { wet: 0.2 }),
  place:         s(house.place,            24, 3, -21,  300, 'world',   58, 2, 1, { wet: 0.2 }),
  chop:          s(house.chop,             24, 4, -19,  400, 'world',   58, 2, 1, { wet: 0.25 }),
  treeFall:      s(house.treeFall,         24, 1, -15,  640, 'world',   72, 1, 2, { wet: 0.25 }),
  rummage:       s(house.rummage,          24, 4, -25,  200, 'player',  48, 2, 0),
  zip:           s(house.zip,              24, 3, -28,  180, 'player',  40, 1, 0),
  paper:         s(house.paper,            24, 3, -26,  180, 'player',  55, 1, 0),
  pickSoft:      s(house.pickSoft,         24, 3, -27,  180, 'player',  54, 2, 0),
  pickMetal:     s(house.pickMetal,        24, 3, -27,  180, 'player',  54, 2, 0),
  pickWood:      s(house.pickWood,         24, 3, -26,  180, 'player',  54, 2, 0),
  pickGlass:     s(house.pickGlass,        24, 3, -27,  180, 'player',  54, 2, 0),
  eat:           s(house.eat,              24, 2, -25,  180, 'player',  56, 1, 0),
  drink:         s(house.drink,            24, 2, -24,  180, 'player',  56, 1, 0),
  teaGlass:      s(house.teaGlass,         24, 2, -27,  180, 'player',  56, 1, 1),
  pills:         s(house.pills,            24, 1, -27,  180, 'player',  56, 1, 1),
  bandage:       s(house.bandage,          24, 2, -23,  180, 'player',  60, 1, 0),
  craft:         s(house.craft,            24, 2, -23,  220, 'player',  58, 1, 0),

  switchClick:   s(power.switchClick,      32, 2, -29,  200, 'player',  60, 2, 0),
  match:         s(power.match,            24, 2, -26,  180, 'player',  60, 1, 0),
  lampOn:        s(power.lampOn,           24, 2, -18,  520, 'world',   78, 2, 0, { wet: 0.25 }),
  lampOff:       s(power.lampOff,          24, 2, -22,  420, 'world',   70, 2, 1, { wet: 0.2 }),
  fuseBlow:      s(power.fuseBlow,         24, 1, -14,  800, 'alarm',   88, 1, 1, { wet: 0.25 }),
  powerWeak:     s(power.powerWeak,        24, 1, -20,  600, 'alarm',   80, 1, 1),
  zap:           s(power.zap,              24, 3, -20,  420, 'world',   55, 2, 2),
  radioTune:     s(power.radioTune,        16, 2, -26,  240, 'world',   62, 1, 1),
  flareStart:    s(power.flareStart,       24, 1, -22,  360, 'world',   66, 1, 2),
  generatorStart: s(motors.generatorStart, 24, 1, -20,  360, 'world',   72, 1, 0, { vary: 0.02 }),
  generatorStop: s(motors.generatorStop,   24, 1, -21,  360, 'world',   72, 1, 0, { vary: 0.02 }),
  truckStart:    s(motors.truckStart,      24, 1, -20,  520, 'world',   74, 1, 1, { vary: 0.02 }),
  truckDead:     s(motors.truckDead,       24, 1, -21,  420, 'world',   74, 1, 1, { vary: 0.03 }),
  truckStop:     s(motors.truckStop,       24, 1, -22,  420, 'world',   70, 1, 1, { vary: 0.02 }),
  bikeBell:      s(power.bikeBell,         24, 2, -21,  420, 'world',   64, 1, 1),
  crash:         s(motors.crash,           24, 2, -12,  700, 'alarm',   84, 2, 2, { wet: 0.25 }),
  skid:          s(motors.skid,            24, 2, -21,  420, 'world',   60, 1, 2, { wet: 0.2 }),

  heart:         s(body.heart,             12, 1, -22,    0, 'alarm',  100, 1, 0, bare),
  pant:          s(body.pant,              24, 4, -27,    0, 'player',  80, 1, 0, { wet: 0 }),
  hurt:          s(body.hurt,              24, 6, -20,    0, 'player',  92, 2, 0),
  bite:          s(body.bite,              24, 2, -18,    0, 'player',  93, 1, 0),
  gasp:          s(body.gasp,              24, 1, -24,    0, 'player',  80, 1, 0),
  lastWord:      s(body.lastWord,          24, 2, -20,    0, 'player',  96, 1, 0),
  murmur:        s(body.murmur,            16, 6, -30,  220, 'world',   50, 1, 1),
  ignite:        s(body.ignite,            24, 2, -16,  560, 'weapons', 80, 2, 1, { wet: 0.2 }),
  explosion:     s(body.explosion,         24, 2, -10, 1100, 'weapons', 92, 3, 1, { wet: 0.3 }),
  boomerBurst:   s(beasts.boomerBurst,     24, 2, -13,  700, 'weapons', 90, 3, 2, { wet: 0.25 }),

  thunderNear:   s(sky.thunderNear,        16, 2, -14,    0, 'air',     87, 1, 1, bare),
  thunderFar:    s(sky.thunderFar,         12, 3, -22,    0, 'air',     60, 2, 1, bare),
  thunderDry:    s(sky.thunderDry,         24, 1, -13,    0, 'alarm',   90, 1, 2, bare),
  wings:         s(wild.wings,             24, 2, -21,  900, 'alarm',   90, 3, 0, { wet: 0.25 }),
  crow:          s(wild.crow,              24, 3, -25,  500, 'air',     10, 2, 0, { wet: 0.4 }),
  owl:           s(wild.owl,               12, 3, -26,  620, 'air',     10, 1, 1, { wet: 0.5 }),
  songbird:      s(wild.songbird,          24, 6, -28,  420, 'air',      8, 3, 0, { wet: 0.35 }),
  dog:           s(wild.dog,               24, 4, -20,  900, 'air',     14, 2, 1, { wet: 0.5 }),
  purr:          s(wild.purr,              16, 2, -27,  140, 'world',   46, 1, 2),
  jackals:       s(wild.jackals,           16, 2, -24, 1200, 'air',     12, 1, 2, { wet: 0.6 }),
  rooster:       s(wild.rooster,           16, 1, -24, 1200, 'air',     14, 1, 1, { wet: 0.6 }),
  rustle:        s(wild.rustle,            24, 2, -28,  260, 'world',   14, 1, 1),

  walkerIdle:    s(dead.walkerIdle,        16, 8, -23,  420, 'horde',   40, 4, 0, { wet: 0.2 }),
  walkerHit:     s(dead.walkerHit,         16, 5, -20,  420, 'horde',   80, 3, 0),
  walkerDie:     s(dead.walkerDie,         16, 6, -23,  420, 'horde',   38, 4, 0),
  sleeper:       s(dead.sleeper,           16, 3, -31,  150, 'horde',   30, 2, 0),
  wonder:        s(dead.wonder,            16, 4, -24,  360, 'horde',   56, 2, 0, { wet: 0.2 }),
  spotted:       s(dead.spotted,           16, 4, -20,  460, 'horde',   74, 2, 0, { wet: 0.2 }),
  lunge:         s(dead.lunge,             16, 5, -19,  300, 'horde',   78, 3, 0),
  dazed:         s(dead.dazed,             16, 3, -22,  380, 'horde',   60, 2, 0),
  runnerIdle:    s(dead.runnerIdle,        16, 4, -23,  600, 'horde',   46, 3, 1),
  runnerHit:     s(dead.runnerHit,         16, 3, -19,  600, 'horde',   80, 3, 1),
  runnerDie:     s(dead.runnerDie,         16, 3, -23,  500, 'horde',   38, 2, 1),
  crawlerIdle:   s(dead.crawlerIdle,       16, 4, -24,  380, 'horde',   44, 3, 1),
  crawlerHit:    s(dead.crawlerHit,        16, 2, -20,  380, 'horde',   80, 2, 1),
  crawlerDie:    s(dead.crawlerDie,        16, 2, -24,  380, 'horde',   38, 2, 1),
  screamerIdle:  s(screams.screamerIdle,   16, 3, -24,  460, 'horde',   48, 2, 1, { wet: 0.35 }),
  screamDraw:    s(screams.screamDraw,     16, 1, -19,  700, 'alarm',   95, 2, 1, { vary: 0.02 }),
  scream:        s(screams.scream,         24, 2, -11,  900, 'alarm',   97, 2, 1, { wet: 0.4, vary: 0.03 }),
  screamerDie:   s(screams.screamerDie,    16, 2, -20,  500, 'horde',   60, 1, 1, { wet: 0.3 }),
  spitterIdle:   s(screams.spitterIdle,    16, 4, -23,  440, 'horde',   46, 3, 2),
  spitDraw:      s(screams.spitDraw,       16, 2, -20,  440, 'horde',   76, 2, 2),
  spit:          s(screams.spit,           24, 3, -20,  440, 'horde',   78, 2, 2),
  sizzle:        s(screams.sizzle,         24, 2, -23,  360, 'world',   58, 3, 2),
  spitterHit:    s(screams.spitterHit,     16, 2, -20,  420, 'horde',   78, 2, 2),
  spitterDie:    s(screams.spitterDie,     16, 2, -22,  420, 'horde',   40, 2, 2),
  boomerIdle:    s(beasts.boomerIdle,      16, 3, -22,  400, 'horde',   50, 2, 2),
  boomerSwell:   s(beasts.boomerSwell,     16, 1, -17,  460, 'alarm',   93, 2, 2, { vary: 0.03 }),
  boomerHit:     s(beasts.boomerHit,       16, 2, -20,  420, 'horde',   78, 2, 2),
  armoredIdle:   s(beasts.armoredIdle,     16, 3, -21,  420, 'horde',   50, 2, 2),
  armoredStep:   s(beasts.armoredStep,     24, 4, -25,  380, 'horde',   44, 3, 2),
  armoredHit:    s(beasts.armoredHit,      16, 2, -19,  420, 'horde',   79, 2, 2),
  armoredDie:    s(beasts.armoredDie,      24, 2, -19,  460, 'horde',   50, 1, 2),
  giantIdle:     s(beasts.giantIdle,       16, 3, -20,  520, 'horde',   60, 2, 2, { wet: 0.25 }),
  giantStep:     s(beasts.giantStep,       24, 4, -17,  640, 'horde',   74, 3, 2, { wet: 0.25 }),
  giantDraw:     s(beasts.giantDraw,       16, 1, -16,  600, 'alarm',   94, 1, 2),
  giantCharge:   s(beasts.giantCharge,     16, 2, -14,  700, 'alarm',   94, 2, 2, { wet: 0.3 }),
  giantHit:      s(beasts.giantHit,        16, 2, -16,  520, 'horde',   84, 2, 2),
  giantDie:      s(beasts.giantDie,        16, 1, -15,  640, 'horde',   80, 1, 2, { wet: 0.3 }),
  shadeIdle:     s(ghosts.shadeIdle,       24, 5, -24,  620, 'horde',   62, 3, 2, { wet: 0.45 }),
  shadeHit:      s(ghosts.shadeHit,        24, 2, -18,  520, 'horde',   82, 2, 2, { wet: 0.3 }),
  shadeDie:      s(ghosts.shadeDie,        24, 2, -22,  520, 'horde',   50, 1, 2, { wet: 0.45 }),
  bell:          s(ghosts.bell,            24, 3, -24,  900, 'alarm',   88, 2, 2, { wet: 0.45, vary: 0.02 }),
  staff:         s(ghosts.staff,           24, 3, -20,  760, 'horde',   78, 2, 2, { wet: 0.3 }),
  shepherdIdle:  s(ghosts.shepherdIdle,    16, 2, -20,  760, 'horde',   70, 1, 2, { wet: 0.4 }),
  roarDraw:      s(ghosts.roarDraw,        16, 1, -16, 1000, 'alarm',   96, 1, 2, { vary: 0.02 }),
  shepherdRoar:  s(ghosts.shepherdRoar,    16, 1, -10, 1400, 'alarm',   98, 1, 2, { wet: 0.4, vary: 0.02 }),
  shepherdHit:   s(ghosts.shepherdHit,     16, 2, -15,  700, 'horde',   86, 1, 2),
  shepherdDie:   s(ghosts.shepherdDie,     16, 1, -12, 1200, 'alarm',   95, 1, 2, { wet: 0.4 }),

  uiMove:        s(body.uiMove,            24, 1, -30,    0, 'ui',     100, 2, 0, bare),
  uiOk:          s(body.uiOk,              24, 1, -26,    0, 'ui',     100, 2, 0, bare),
  uiBack:        s(body.uiBack,            24, 1, -27,    0, 'ui',     100, 2, 0, bare),
  uiError:       s(body.uiError,           24, 1, -26,    0, 'ui',     100, 1, 0, bare),
  uiPage:        s(body.uiPage,            24, 2, -28,    0, 'ui',     100, 1, 0, bare),
  uiOpen:        s(body.uiOpen,            24, 1, -28,    0, 'ui',     100, 1, 0, bare),
  uiClose:       s(body.uiClose,           24, 1, -28,    0, 'ui',     100, 1, 0, bare),

  rainLight:     s(sky.rainLight,          24, 1, -32,    0, 'air',     30, 2, 1, loop),
  rainHeavy:     s(sky.rainHeavy,          24, 1, -27,    0, 'air',     30, 2, 1, loop),
  rainRoof:      s(sky.rainRoof,           24, 1, -26,    0, 'air',     30, 2, 1, loop),
  wind:          s(sky.wind,               12, 2, -27,    0, 'air',     30, 2, 0, loop),
  stream:        s(sky.stream,             24, 1, -29,  220, 'air',     20, 1, 1, loop),
  crickets:      s(wild.crickets,          24, 1, -31,    0, 'air',     30, 1, 1, loop),
  hordeMurmur:   s(ghosts.hordeMurmur,     12, 2, -28,    0, 'horde',   65, 2, 1, loop),
  generatorRun:  s(motors.generatorRun,    24, 1, -26,  320, 'world',   68, 1, 0, loop),
  generatorLoad: s(motors.generatorLoad,   24, 1, -24,  360, 'world',   68, 1, 1, loop),
  lampHum:       s(power.lampHum,          12, 1, -32,  170, 'world',   26, 2, 0, loop),
  fenceHum:      s(power.fenceHum,         24, 1, -28,  200, 'world',   28, 1, 2, loop),
  clockRing:     s(power.clockRing,        24, 1, -15,  600, 'alarm',   83, 2, 1, loop),
  radioStatic:   s(power.radioStatic,      16, 1, -30,  240, 'world',   32, 1, 1, loop),
  flareLoop:     s(power.flareLoop,        24, 1, -26,  300, 'world',   40, 1, 2, loop),
  fireLoop:      s(body.fireLoop,          24, 1, -27,  160, 'world',   34, 3, 0, loop),
  flameLoop:     s(body.flameLoop,         24, 1, -18,  420, 'weapons', 85, 1, 2, loop),
  truckIdle:     s(motors.truckIdle,       24, 1, -23,  520, 'world',   76, 1, 1, loop),
  truckHigh:     s(motors.truckHigh,       24, 1, -20,  700, 'world',   76, 1, 1, loop),
  bikeLoop:      s(motors.bikeLoop,        24, 1, -31,  200, 'world',   44, 1, 1, loop),
  horn:          s(motors.horn,            24, 1, -14, 1000, 'alarm',   86, 1, 1, loop),
  helicopter:    s(motors.helicopter,      24, 1, -16, 2400, 'alarm',   89, 1, 2, loop),
} as const satisfies Record<string, SoundDef>;

export type SoundId = keyof typeof SOUNDS;
export const SOUND_IDS = Object.keys(SOUNDS) as SoundId[];
export const def = (id: SoundId): SoundDef => SOUNDS[id];
