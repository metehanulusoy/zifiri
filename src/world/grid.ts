import type { ItemId } from '../data/items.ts';
import type { Color } from '../data/palette.ts';
import type { RegionKey } from '../data/regions.ts';

/** World units are pixels. x runs east, y south, z up. */
export const TILE = 16;
export const MAP = 256;
export const SIZE = TILE * MAP;
/** Solidity is stored on a finer grid than tiles. */
export const SUB = 8;
export const SUBS = SIZE / SUB;
export const WALL_H = 30;
export const WALL_T = 6;

export const Ground = {
  Grass: 0,
  Forest: 1,
  Dirt: 2,
  Mud: 3,
  Asphalt: 4,
  Sidewalk: 5,
  Yard: 6,
  Gravel: 7,
  Sand: 8,
  Water: 9,
  Tea: 10,
  Concrete: 11,
  Wood: 12,
  Tiles: 13,
  Carpet: 14,
  Field: 15,
  Rock: 16,
  Lino: 17,
  Metal: 18,
  Plank: 19,
} as const;
export type GroundId = (typeof Ground)[keyof typeof Ground];

/** Things that stand on the line between two tiles. */
export const Edge = {
  None: 0,
  Wall: 1,
  Window: 2,
  WindowBroken: 3,
  Door: 4,
  DoorOpen: 5,
  DoorLocked: 6,
  DoorBroken: 7,
  Garage: 8,
  GarageOpen: 9,
  Shop: 10,
  ShopBroken: 11,
  Fence: 12,
  Chain: 13,
  StoneWall: 14,
  Gate: 15,
  GateOpen: 16,
  Hedge: 17,
  Bars: 18,
  Partition: 19,
  Boarded: 20,
} as const;
export type EdgeId = (typeof Edge)[keyof typeof Edge];

function flags(on: readonly number[]): Uint8Array {
  const out = new Uint8Array(32);
  for (const k of on) out[k] = 1;
  return out;
}

/** Stops walking. */
export const EDGE_BLOCKS = flags([
  Edge.Wall,
  Edge.Window,
  Edge.Door,
  Edge.DoorLocked,
  Edge.Garage,
  Edge.Shop,
  Edge.Fence,
  Edge.Chain,
  Edge.StoneWall,
  Edge.Gate,
  Edge.Hedge,
  Edge.Bars,
  Edge.Partition,
  Edge.Boarded,
  Edge.WindowBroken,
  Edge.ShopBroken,
]);
/** Can be climbed through or over by the player, slowly. */
export const EDGE_VAULT = flags([Edge.WindowBroken, Edge.ShopBroken, Edge.Fence, Edge.StoneWall]);
/** Stops sight and light. */
export const EDGE_OPAQUE = flags([
  Edge.Wall,
  Edge.Door,
  Edge.DoorLocked,
  Edge.Garage,
  Edge.Partition,
  Edge.Boarded,
  Edge.Hedge,
]);
/** Stops bullets. */
export const EDGE_BULLET = flags([Edge.Wall, Edge.Door, Edge.DoorLocked, Edge.Garage, Edge.Partition]);
export const EDGE_IS_DOOR = flags([
  Edge.Door,
  Edge.DoorOpen,
  Edge.DoorLocked,
  Edge.DoorBroken,
  Edge.Garage,
  Edge.GarageOpen,
  Edge.Gate,
  Edge.GateOpen,
]);
export const EDGE_IS_GLASS = flags([Edge.Window, Edge.Shop]);
/** Part of a building shell or room wall; others are fences. */
export const EDGE_IS_WALL = flags([
  Edge.Wall,
  Edge.Window,
  Edge.WindowBroken,
  Edge.Door,
  Edge.DoorOpen,
  Edge.DoorLocked,
  Edge.DoorBroken,
  Edge.Garage,
  Edge.GarageOpen,
  Edge.Shop,
  Edge.ShopBroken,
  Edge.Bars,
  Edge.Partition,
  Edge.Boarded,
]);

/** Blows it takes to get through, in hit points; 0 cannot be broken. */
export const EDGE_HP = new Uint16Array(32);
EDGE_HP[Edge.Window] = 12;
EDGE_HP[Edge.Shop] = 16;
EDGE_HP[Edge.Door] = 110;
EDGE_HP[Edge.DoorLocked] = 150;
EDGE_HP[Edge.Garage] = 420;
EDGE_HP[Edge.Boarded] = 90;
EDGE_HP[Edge.Fence] = 60;
EDGE_HP[Edge.Chain] = 130;
EDGE_HP[Edge.Gate] = 200;
EDGE_HP[Edge.Hedge] = 90;
/** What is left when it breaks. */
export const EDGE_AFTER = new Uint8Array(32);
EDGE_AFTER[Edge.Window] = Edge.WindowBroken;
EDGE_AFTER[Edge.Shop] = Edge.ShopBroken;
EDGE_AFTER[Edge.Door] = Edge.DoorBroken;
EDGE_AFTER[Edge.DoorLocked] = Edge.DoorBroken;
EDGE_AFTER[Edge.Garage] = Edge.GarageOpen;
EDGE_AFTER[Edge.Boarded] = Edge.WindowBroken;

export const Side = { N: 0, E: 1, S: 2, W: 3 } as const;
export type SideId = 0 | 1 | 2 | 3;

export type WallPattern = 'brick' | 'plaster' | 'plank' | 'panel' | 'stone' | 'concrete' | 'tiles';

export interface Sign {
  text: string;
  side: SideId;
  /** First tile along the side and the width in tiles. */
  from: number;
  width: number;
  back: Color;
  ink: Color;
  lit: boolean;
}

export interface Awning {
  side: SideId;
  from: number;
  width: number;
  color: Color;
}

export interface Building {
  id: number;
  kind: string;
  region: number;
  x: number;
  y: number;
  w: number;
  l: number;
  wall: Color;
  trim: Color;
  inner: Color;
  frame: Color;
  pattern: WallPattern;
  roof: 'flat' | 'gableX' | 'gableY' | 'none';
  roofColor: Color;
  height: number;
  signs: Sign[];
  awnings: Awning[];
  /** Windows glow at night while the building has power or a survivor inside. */
  lit: boolean;
}

export interface Prop {
  kind: string;
  /** Middle of the footprint in pixels. */
  x: number;
  y: number;
  /** Quarter turns: 0 faces east, 1 south, 2 west, 3 north. */
  rot: SideId;
  variant: number;
  /** Extra height, for things on tables and roofs. */
  z: number;
  building: number;
}

/** The twelve furnished room types, plus plain halls and garages. */
export const ROOM_KINDS = [
  'kitchen',
  'living',
  'bedroom',
  'bathroom',
  'shop',
  'storage',
  'pharmacy',
  'classroom',
  'office',
  'workshop',
  'patient',
  'ward',
  'hall',
  'garage',
] as const;
export type RoomKind = (typeof ROOM_KINDS)[number];

export interface Room {
  /** Equals the value in World.room. */
  id: number;
  building: number;
  kind: RoomKind;
  x: number;
  y: number;
  w: number;
  l: number;
}

/** Marked positions the story and the simulation look up by kind; the list is in docs/ARCHITECTURE.md. */
export interface Spot {
  kind: string;
  x: number;
  y: number;
  region: number;
  building: number;
  /** Number of the note, book or lamp, or a tile side. */
  n: number;
  angle: number;
}

export interface RegionArea {
  id: number;
  key: RegionKey;
  /** Tiles. */
  x: number;
  y: number;
  w: number;
  l: number;
}

/**
 * The edition of the town generator. It goes up whenever the same seed would give another town, and everything
 * that differs asks `World.plan`: whoever goes on with an older game must find every wall where it was.
 */
export const TOWN_PLAN = 2;

export interface World {
  seed: number;
  plan: number;
  ground: Uint8Array;
  /** Road paint: 1 dashed line on the north edge, 2 on the west edge, 4 crossing stripes along x, 8 along y. */
  mark: Uint8Array;
  region: Uint8Array;
  building: Uint16Array;
  room: Uint16Array;
  edgeN: Uint8Array;
  edgeW: Uint8Array;
  /** 0 free, 1 low obstacle, 2 tall obstacle, 3 water, 4 low with room for a crawler underneath. */
  solid: Uint8Array;
  buildings: Building[];
  rooms: Room[];
  props: Prop[];
  spots: Spot[];
  areas: RegionArea[];
  /** Items that must be in a certain piece of furniture, by prop index. */
  gifts: Map<number, { id: ItemId; n: number }[]>;
  /** Street lamps: position and the circuit that feeds them. */
  lamps: { x: number; y: number; prop: number }[];
}

export function createWorld(seed: number, plan = TOWN_PLAN): World {
  const n = MAP * MAP;
  return {
    seed,
    plan,
    ground: new Uint8Array(n),
    mark: new Uint8Array(n),
    region: new Uint8Array(n),
    building: new Uint16Array(n),
    room: new Uint16Array(n),
    edgeN: new Uint8Array(n),
    edgeW: new Uint8Array(n),
    solid: new Uint8Array(SUBS * SUBS),
    buildings: [],
    rooms: [],
    props: [],
    spots: [],
    areas: [],
    gifts: new Map(),
    lamps: [],
  };
}

export function tileAt(tx: number, ty: number): number {
  return ty * MAP + tx;
}

/** Is there a tile with these numbers? Half a tile is none. */
export function inMap(tx: number, ty: number): boolean {
  return Number.isInteger(tx) && Number.isInteger(ty) && tx >= 0 && ty >= 0 && tx < MAP && ty < MAP;
}

/** Reads the edge on one side of a tile. */
export function edgeOf(w: World, tx: number, ty: number, side: SideId): number {
  if (side === Side.N) return ty >= 0 && ty < MAP ? w.edgeN[ty * MAP + tx] : 0;
  if (side === Side.W) return tx >= 0 && tx < MAP ? w.edgeW[ty * MAP + tx] : 0;
  if (side === Side.S) return ty + 1 < MAP ? w.edgeN[(ty + 1) * MAP + tx] : 0;
  return tx + 1 < MAP ? w.edgeW[ty * MAP + tx + 1] : 0;
}

export function setEdge(w: World, tx: number, ty: number, side: SideId, kind: number): void {
  if (side === Side.N) w.edgeN[ty * MAP + tx] = kind;
  else if (side === Side.W) w.edgeW[ty * MAP + tx] = kind;
  else if (side === Side.S) {
    if (ty + 1 < MAP) w.edgeN[(ty + 1) * MAP + tx] = kind;
  } else if (tx + 1 < MAP) w.edgeW[ty * MAP + tx + 1] = kind;
}
