import type { Rng } from '../../core/rng.ts';
import type { Building, SideId, World } from '../grid.ts';
import { floor, hang, litter, onTop } from './arrange.ts';
import { child, tell, type Home } from './home.ts';
import type { Links } from './doors.ts';
import type { Place, Space } from './space.ts';
import { hideout } from './stores.ts';

/**
 * Small scenes that say what happened here without a word: a table laid for four with one chair turned
 * over, a letter that stops in the middle, mattresses pushed together. One building tells one of them.
 */
const LIVED: readonly string[] = [
  'laidTable',
  'together',
  'suitcase',
  'radioNight',
  'drawing',
  'vigil',
  'birthday',
  'letter',
  'crib',
  'waterTub',
  'boards',
  'hideout',
];

const SHOP: readonly string[] = ['ledger', 'boards', 'hideout'];

const BY_KIND: Record<string, readonly string[]> = {
  house: LIVED,
  cabin: ['radioNight', 'vigil', 'suitcase', 'boards', 'hideout'],
  hotel: ['suitcase', 'letter'],
  hospital: ['nightShift'],
  school: ['bags', 'drawing'],
  tailor: ['wedding', ...SHOP],
  cafe: ['lastGame', ...SHOP],
  barber: ['shave', 'boards'],
  grocery: SHOP,
  greengrocer: SHOP,
  butcher: SHOP,
  hardware: SHOP,
  bakery: SHOP,
  stationer: SHOP,
  restaurant: SHOP,
  townhall: ['letter'],
  towerHut: ['letter', 'vigil'],
  station: [],
};
const OTHERS: readonly string[] = ['hideout', 'boards'];
/** About one certain person or evening: told once in a town. The others may come back in a second house. */
const ONCE = new Set([
  'laidTable',
  'together',
  'birthday',
  'crib',
  'waterTub',
  'wedding',
  'lastGame',
  'shave',
  'bags',
  'nightShift',
]);

const stories = new WeakMap<World, Map<number, string>>();

/** Which building tells which scene, by building id. */
export function storyScenes(w: World): ReadonlyMap<number, string> {
  return stories.get(w) ?? new Map<number, string>();
}

/** Picks a scene for a building; those told least often in this town come first. */
export function pickScene(w: World, b: Building, rng: Rng): string {
  const all = BY_KIND[b.kind] ?? OTHERS;
  if (!rng.chance(all === OTHERS ? 0.4 : 0.85)) return '';
  const list = all.filter(name => left(w, name) > 0);
  if (list.length === 0) return '';
  // The larger the share still untold, the likelier; one that may come only once counts as much as the rest.
  return list
    .map(name => ({ name, k: (left(w, name) / quota(name)) * 1.2 + rng.float() }))
    .sort((a, z) => z.k - a.k)[0].name;
}

function quota(name: string): number {
  return ONCE.has(name) ? 1 : 3;
}

/** How often a scene may still be told. */
function left(w: World, name: string): number {
  let n = quota(name);
  for (const told of storyScenes(w).values()) if (told === name) n--;
  return n;
}

export function remember(w: World, b: Building, name: string): void {
  let m = stories.get(w);
  if (!m) stories.set(w, (m = new Map()));
  m.set(b.id, name);
}

/** A packed suitcase by the door, the coat on top, shoes put out. They never got to take it. */
function suitcase(s: Space, h: Home): boolean {
  const door = s.doors.find(d => s.outer(d.side));
  if (!door) return false;
  const px = (s.room.x + door.x) * 16 + 8;
  const py = (s.room.y + door.y) * 16 + 8;
  const close = (x: number, y: number): number => 70 - Math.abs(x - px) - Math.abs(y - py);
  if (litter(s, 'suitcase', 2 * h.wood, 7, close) < 0) return false;
  if (s.area > 14) litter(s, 'suitcase', 2 * ((h.wood + 1) % 3) + 1, 7, close);
  litter(s, 'shoes', 0, 6, close);
  return true;
}

/** Armchair with a blanket, turned to the door, days counted on the wall. */
function vigil(s: Space, h: Home): boolean {
  const door = s.doors.find(d => s.outer(d.side));
  if (!door || s.area < 9) return false;
  const px = (s.room.x + door.x) * 16 + 8;
  const py = (s.room.y + door.y) * 16 + 8;
  const like = (p: Place): number => {
    const dx = p.x - px;
    const dy = p.y - py;
    return 6 - Math.abs(Math.sqrt(dx * dx + dy * dy) - 52) / 6;
  };
  // The chair looks at the door, so its back is turned to the opposite side.
  const at = s.open('armchair', ((door.side + 3) % 4) as SideId, { variant: h.cover + 4, like });
  if (at < 0) return false;
  const p = s.w.props[at];
  const close = (x: number, y: number): number => 50 - Math.abs(x - p.x) - Math.abs(y - p.y);
  litter(s, 'candles', 0, 5, close);
  litter(s, 'teapot', 1, 6, close);
  hang(s, 'tally', 41, 11, 1);
  return true;
}

/** Boards, nails and a hammer in front of a window: it was too late for the last one. */
function boards(s: Space): boolean {
  const at = litter(s, 'hammer', 0, 7);
  if (at < 0) return false;
  const p = s.w.props[at];
  const close = (x: number, y: number): number => 50 - Math.abs(x - p.x) - Math.abs(y - p.y);
  litter(s, 'papers', 0, 7, close);
  litter(s, 'chairFallen', 0, 7, close);
  return true;
}

/** The credit book of the shop lies open on the counter; one name is crossed out. */
function ledger(s: Space): boolean {
  const at = s.placed.find(i => s.w.props[i].kind === 'counter');
  if (at === undefined) return false;
  const side = s.w.props[at].rot & 1;
  onTop(s, at, 'ledger', s.rng.int(2), side ? 9 : 0, side ? 0 : 9);
  return true;
}

/** Runs the scenes that need the furnished rooms, first the wanted one, then whatever is possible. */
export function finishScene(h: Home, spaces: readonly Space[]): void {
  if (h.scene === '') return;
  const lived = spaces.filter(s =>
    ['living', 'kitchen', 'bedroom', 'shop', 'garage', 'workshop'].includes(s.room.kind),
  );
  const tries: [string, () => boolean][] = [
    ['suitcase', () => spaces.some(s => suitcase(s, h))],
    ['vigil', () => spaces.some(s => vigil(s, h))],
    ['boards', () => lived.some(s => boards(s))],
    ['drawing', () => lived.some(s => child(s, s.cx, s.cy))],
    ['hideout', () => spaces.some(s => s.room.kind === 'storage' && hideout(s, h))],
    ['ledger', () => spaces.some(s => ledger(s))],
  ];
  tries.sort((a, z) => (z[0] === h.scene ? 1 : 0) - (a[0] === h.scene ? 1 : 0));
  for (const [name, run] of tries) {
    if (!(BY_KIND[h.b.kind] ?? OTHERS).includes(name) || left(spaces[0].w, name) <= 0) continue;
    h.scene = name;
    if (!run()) continue;
    if (h.told === '') tell(h);
    return;
  }
  h.scene = '';
}

/** The locked room: a chair pushed under the handle from inside. */
export function behindLock(h: Home, s: Space, links: Links, index: number): void {
  const k = links.list.find(x => x.a === index || x.b === index);
  if (!k) return;
  const d = s.doors[0];
  if (!d) return;
  const inward = ((d.side + 1) % 4) as SideId;
  const x = (s.room.x + d.x) * 16 + 8 + [0, 4, 0, -4][d.side];
  const y = (s.room.y + d.y) * 16 + 8 + [-4, 0, 4, 0][d.side];
  floor(s, 'chair', x, y, inward, h.chair * 2, 3);
  if (h.told === '') {
    h.scene = 'locked';
    tell(h);
  }
  hideout(s, h);
}
