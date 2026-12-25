import { bayer, ink, Paint } from '../ui/art/paint.ts';
import type { ButtonId } from './layout.ts';
import { length } from './math.ts';
import { picture, type PictureId } from './pictures.ts';
import type { Scene } from './scene.ts';
import { STICK } from './tuning.ts';

/** How a button looks at the moment. */
export interface Look {
  down: boolean;
  /** Switched on: the lamp burns, the player sneaks. */
  lit: boolean;
  /** Drawn on the strip and not on the running picture, so nothing has to shine through. */
  solid: boolean;
  /** Words take all the room and leave none for a picture. */
  bare: boolean;
}

const DARK = ink('ink');
const PLATE = [ink('coal'), ink('soot')];
const PRESSED = [ink('iron'), ink('slate')];
const WARM = [ink('umber'), ink('bark')];
/** Darker than the letters it passes behind. */
const FRONT = ink('wood');
const RIM = ink('iron');
const EDGE = ink('steel');
const LIGHT = ink('cream');
const GLOW = ink('gold');
const LOUD = ink('orange');
const BLOW = ink('red');
const PALE = ink('bone');
const FAINT = ink('ash');

/** Every other dot stays open over the picture, the way shadows are drawn in this world. */
function plateDot(p: Paint, x: number, y: number, look: Look): void {
  const [a, b] = look.down ? PRESSED : look.lit ? WARM : PLATE;
  if (look.solid || look.down || look.lit) p.dot(x, y, bayer(x, y) < 0.5 ? a : b);
  else if (bayer(x, y) < 0.72) p.dot(x, y, bayer(x + 1, y) < 0.3 ? b : a);
}

/** Round plate for the buttons of a fight. The size is even, so its middle lies between four dots. */
function disc(size: number, look: Look): Paint {
  const p = new Paint(size, size);
  const c = (size - 1) / 2;
  const r = size / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = length(x - c, y - c);
      if (d > r) continue;
      if (d > r - 1.1) p.dot(x, y, DARK);
      else if (d > r - 2.2) {
        // Light comes from the upper left, as everywhere in the town.
        const bright = x + y < size - 1;
        p.dot(x, y, look.down ? LIGHT : look.lit ? GLOW : bright ? EDGE : RIM);
      } else plateDot(p, x, y, look);
    }
  return p;
}

/** Square plate with stepped corners for the corner of the page and for words. */
function board(w: number, h: number, look: Look): Paint {
  const p = new Paint(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) plateDot(p, x, y, look);
  p.rect(1, 1, w - 2, 1, look.down ? LIGHT : EDGE);
  p.rect(1, 2, 1, h - 3, look.down ? LIGHT : EDGE);
  p.rect(1, h - 2, w - 2, 1, look.down ? LIGHT : RIM);
  p.rect(w - 2, 2, 1, h - 3, look.down ? LIGHT : RIM);
  p.frame(0, 0, w, h, DARK);
  p.steps(0, 0, w, h, 2);
  for (const [x, y] of [
    [1, 1],
    [w - 2, 1],
    [1, h - 2],
    [w - 2, h - 2],
  ])
    p.dot(x, y, DARK);
  return p;
}

const CORNER_PICTURES: Partial<Record<ButtonId, PictureId | { icon: 'bag28' }>> = {
  pause: 'pause',
  map: 'map',
  build: 'hammer',
  bag: { icon: 'bag28' },
  notebook: 'book',
  switches: 'fuse',
  camera: 'camera',
};

/** What a button shows, for its meaning in this scene. */
export function pictureOf(id: ButtonId, s: Scene): Paint | null {
  const corner = CORNER_PICTURES[id];
  if (corner) return picture(corner);
  if (id === 'crouch') return picture('crouch');
  const wheel = s.mode === 'drive';
  if (id === 'light') return picture(wheel ? (s.lampOn ? 'beamOn' : 'beamOff') : s.lampOn ? 'torchOn' : 'torchOff');
  if (id === 'roll') return picture(s.mode === 'place' ? 'cross' : wheel ? 'brake' : 'roll');
  if (id === 'weapon') {
    if (s.mode === 'place') return picture('spin');
    if (wheel) return picture('horn');
    if (s.held && s.gun && !s.push) return picture({ icon: s.held });
    return (s.throws || (s.uses && !s.push)) && s.held ? picture({ icon: s.held }) : picture({ icon: 'shove' });
  }
  if (s.mode === 'place') return picture('tick');
  if (s.mode === 'sleep') return picture({ icon: 'sun' });
  if (wheel) return picture('exit');
  return s.can ? picture({ icon: 'hand' }) : picture({ icon: 'lock' });
}

/** A small sign in the lower right part says that pressing a weapon loads it. */
function reloadSign(p: Paint, look: Look): void {
  const at = p.w - 13;
  const c = look.down ? LIGHT : GLOW;
  const rows = ['.111..1', '1...111', '1..1111', '1......', '1.....1', '.1...1.', '..111..'];
  p.disc(at + 3, at + 3, 5, DARK);
  rows.forEach((row, y) => [...row].forEach((ch, x) => ch === '1' && p.dot(at + x, at + y, c)));
}

/** One whole button in drawing pixels. `share` is how far the work of the hands has come. */
export function button(id: ButtonId, w: number, h: number, scene: Scene, look: Look, share: number): Paint {
  // Words have a long plate. Without them the context button is as round as its neighbours.
  const round = !(id in CORNER_PICTURES) && w === h;
  const p = round ? disc(w, look) : board(w, h, look);
  if (share > 0) fill(p, share);
  const art = pictureOf(id, scene);
  if (!art || look.bare) return p;
  const beside = id === 'context' && !round && scene.words !== '';
  p.stamp(art, beside ? 4 : (w - art.w) >> 1, ((h - art.h) >> 1) + (look.down ? 1 : 0));
  if (id === 'weapon' && scene.mode === 'foot' && scene.gun && scene.held && !scene.push) reloadSign(p, look);
  return p;
}

/** The work of the hands fills the plate from the left, behind the words and not across them. */
function fill(p: Paint, share: number): void {
  const to = Math.max(3, 2 + Math.round((p.w - 4) * share));
  for (let y = 2; y < p.h - 2; y++) for (let x = 2; x < to; x++) p.dot(x, y, bayer(x, y) < 0.5 ? WARM[0] : WARM[1]);
  p.rect(to - 1, 2, 1, p.h - 4, FRONT);
}

export type StickLook = 'rest' | 'held' | 'loud';

/** The ground of a stick: inside the ring everything is quiet, beyond it the feet run or the hand strikes. */
export function ring(radius: number, aims: boolean, look: StickLook, solid: boolean): Paint {
  const n = radius * 2 + 4;
  const p = new Paint(n, n);
  const c = (n - 1) / 2;
  const quiet = radius * STICK.quiet;
  if (look === 'rest') return waiting(p, c, radius, aims, solid);
  const loud = aims ? BLOW : LOUD;
  const burns = look === 'loud';
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = length(x - c, y - c);
      if (d > radius + 1) continue;
      const b = bayer(x, y);
      if (d > radius) p.dot(x, y, DARK);
      else if (d > radius - 1.2) p.dot(x, y, burns ? loud : EDGE);
      else if (Math.abs(d - quiet) < 0.75) p.dot(x, y, burns ? LIGHT : PALE);
      else if (d > quiet) {
        // Beyond the ring lies a pattern that burns when it counts.
        if (b < (burns ? 0.45 : 0.25)) p.dot(x, y, burns ? loud : RIM);
      } else if (!solid && b < 0.4) p.dot(x, y, PLATE[0]);
    }
  return p;
}

/**
 * A stick that waits is only hinted at, because the picture below it belongs to the game. Its rings change
 * between light and dark, so that one of the two can be seen on snow as well as at night.
 */
function waiting(p: Paint, c: number, radius: number, aims: boolean, solid: boolean): Paint {
  const quiet = radius * STICK.quiet;
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = length(dx, dy);
      if (Math.abs(d - radius) < 0.6) p.dot(x, y, notch(dx, dy, 24) ? RIM : DARK);
      else if (Math.abs(d - quiet) < 0.75) p.dot(x, y, notch(dx, dy, 16) ? FAINT : DARK);
      else if (solid && d > quiet && d < radius && bayer(x, y) < 0.12) p.dot(x, y, RIM);
    }
  const signs = new Paint(p.w, p.h);
  hints(signs, c, quiet, aims);
  signs.outline(DARK);
  p.stamp(signs, 0, 0);
  return p;
}

/** Gaps in a circle, so a stick that waits looks lighter than one in use. */
function notch(dx: number, dy: number, n: number): boolean {
  const turn = ((Math.atan2(dy, dx) / (Math.PI * 2) + 1) * n) % 1;
  return turn < 0.5;
}

/** Four arrows for the feet, a cross with an open middle for the eyes. */
function hints(p: Paint, c: number, quiet: number, aims: boolean): void {
  const at = Math.round(quiet * 0.62);
  for (const [ux, uy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    for (let along = 0; along < 4; along++)
      for (let side = -3; side <= 3; side++) {
        const hit = aims ? Math.abs(side) < 1 : Math.abs(side) <= 3 - along;
        if (!hit) continue;
        const d = at + along - (aims ? 3 : 0);
        p.dot(Math.round(c + ux * d - uy * side), Math.round(c + uy * d + ux * side), PALE);
      }
}

/** The part that follows the thumb. */
export function knob(size: number, look: StickLook, aims: boolean): Paint {
  const p = disc(size, { down: look === 'held', lit: look === 'loud', solid: true, bare: false });
  if (look !== 'loud') return p;
  const c = (size - 1) / 2;
  p.ring(Math.floor(c), Math.floor(c), Math.floor(size / 4), aims ? BLOW : LOUD, 1);
  return p;
}

/** The strip below the picture while the phone stands up: worn sheet metal with rivets, all in dark tones. */
export function strip(w: number, h: number): Paint {
  const p = new Paint(w, h);
  const tones = [ink('ink'), ink('ink', 1.12), ink('coal')];
  p.tone(0, 0, w, h, tones, (_x, y) => Math.max(0, 0.75 - (y / h) * 0.9));
  p.rect(0, 0, w, 1, DARK);
  p.rect(0, 1, w, 1, RIM);
  p.rect(0, 2, w, 1, ink('soot'));
  for (let x = 6; x < w - 3; x += 24) {
    p.rect(x, 5, 2, 2, ink('soot'));
    p.dot(x, 5, RIM);
  }
  return p;
}
