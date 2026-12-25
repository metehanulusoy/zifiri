import type { App } from '../app/contracts.ts';
import { GAME } from '../data/game.ts';
import { t, upper } from '../i18n/index.ts';
import { textWidth, type Surface } from '../render/font.ts';
import { deathKeys } from '../sim/quest/death.ts';
import type { GameState } from '../sim/state.ts';
import { notice, noticeBoard } from './art/board.ts';
import { logo } from './art/logo.ts';
import { enamel, pin, screw } from './art/materials.ts';
import { ink, Paint } from './art/paint.ts';
import { calendarLeaf } from './art/papers.ts';
import { num, seedText } from './format.ts';
import { causeOf } from './screens/death.ts';

/** The card in its own dots, and the pixels each of them becomes: 1200 x 630, what link previews expect. */
export const CARD = { w: 400, h: 210, scale: 3 } as const;
/** The photograph without its white rim. A second line below it takes away from its height. */
const PHOTO = { w: 232, h: 130 } as const;
const LINE = 11;
const ROWS = ['kills', 'built', 'people', 'searched'] as const;

export interface Facts {
  won: boolean;
  day: number;
  /** The ending, or that this was it. */
  title: string;
  mode: string;
  /** Written below the photograph. */
  line: string;
  rows: (readonly [label: string, value: string])[];
  code: string;
}

/** Everything the card says, in the language of the game. */
export function factsOf(s: GameState): Facts {
  const { stats } = s.player;
  const home = s.people.filter(p => p.state === 'base' || p.state === 'away').length;
  // The totals of the player, because the report does not know the last night yet.
  const count = { kills: stats.kills, built: stats.built, people: home, searched: stats.searched };
  const won = s.over === 'won';
  const nights = s.report.length;
  const mode = [t('ui.mode.' + s.mode), t('ui.diff.' + s.difficulty)];
  if (s.oneLife && s.mode !== 'daily') mode.push(t('ui.oneLife'));
  return {
    won,
    // A story won ends with the day it finished, not with the dawn after it.
    day: (won ? s.report.at(-1)?.day : undefined) ?? s.day,
    title: won ? t('ending.' + s.ending) : t('ui.result.lost'),
    mode: mode.join(', '),
    line: won ? t('ui.result.lost.d', { n: nights }) : t(deathKeys(causeOf(s)).text),
    rows: ROWS.map(k => [t('ui.result.' + k), num(count[k] ?? 0)] as const),
    code: t('ui.result.seed', { n: seedText(s.seed) }),
  };
}

/** Breaks a text at its spaces, or at whatever joins its parts. A part that is wider than the line stays whole. */
export function wrap(text: string, width: number, joint = ' '): string[] {
  const lines: string[] = [];
  let line = '';
  for (const part of text.split(joint)) {
    const longer = line === '' ? part : line + joint + part;
    if (line === '' || textWidth(longer) <= width) line = longer;
    else {
      lines.push(line);
      line = part;
    }
  }
  return [...lines, line];
}

/** Paints with a painter that expects the upper left corner at 0, 0. */
function place(p: Paint, x: number, y: number, w: number, h: number, by: (q: Paint, w: number, h: number) => void) {
  const q = new Paint(w, h);
  by(q, w, h);
  p.stamp(q, x, y);
}

function middle(p: Paint, text: string, x: number, w: number, y: number, c: number, scale = 1): void {
  p.write(text, x + Math.round((w - textWidth(text, scale)) / 2), y, c, scale);
}

/** The last picture of the run, printed and pinned to the board, with a line underneath. */
function photograph(p: Paint, shot: Surface, text: string, x: number, y: number): void {
  const lines = wrap(text, PHOTO.w - 8);
  const w = PHOTO.w + 8;
  const h = PHOTO.h + LINE + 9;
  const high = h - 9 - lines.length * LINE;
  place(p, x, y, w + 2, h + 2, q => {
    q.rect(0, 0, w, h, ink('bone'));
    q.rect(0, 0, w, 1, ink('snow'));
    q.rect(0, h - 1, w, 1, ink('ash'));
    q.rect(3, 3, PHOTO.w + 2, high + 2, ink('ink'));
    // The middle of the picture: that is where the player stands.
    const x0 = Math.round((shot.w - PHOTO.w) / 2);
    const y0 = Math.round((shot.h - high) / 2);
    for (let j = 0; j < high; j++)
      for (let i = 0; i < PHOTO.w; i++) {
        const [a, b] = [x0 + i, y0 + j];
        if (a >= 0 && b >= 0 && a < shot.w && b < shot.h) q.dot(4 + i, 4 + j, shot.px[b * shot.w + a]);
      }
    lines.forEach((l, i) => middle(q, l, 0, w, high + 9 + i * LINE, ink('ink')));
    q.cast(2, 2, ink('ink'));
  });
  pin(p, x + 9, y + 3, 'red');
  pin(p, x + w - 10, y + 3, 'signblue');
}

/** The leaf of the calendar on which it ended. */
function leaf(p: Paint, f: Facts, x: number, y: number, w: number, h: number): void {
  place(p, x, y, w, h, calendarLeaf);
  middle(p, upper(t('ui.result.day')), x, w, y + 17, ink('cream'), 2);
  const day = String(f.day);
  middle(p, day, x, w, y + 46, ink('ink'), 6);
  middle(p, f.title, x, w, y + 93, ink('brick'));
  wrap(f.mode, w - 14, ', ')
    .slice(0, 2)
    .forEach((l, i) => middle(p, l, x, w, y + 104 + i * LINE, ink('bark')));
}

function tally(p: Paint, f: Facts, x: number, y: number, w: number, h: number): void {
  place(p, x, y, w, h, notice('cream', 201, 'tape'));
  f.rows.forEach(([label, value], i) => {
    const line = y + 11 + i * LINE;
    p.write(label, x + 8, line, ink('bark'));
    p.write(value, x + w - 10 - textWidth(value), line, ink('ink'));
    const from = x + 11 + textWidth(label);
    const to = x + w - 13 - textWidth(value);
    for (let k = from + ((from + 1) & 1); k < to; k += 3) p.dot(k, line + 6, ink('oak'));
  });
}

/** Where to find the game, and the code that builds the same town again. */
function address(p: Paint, f: Facts, x: number, y: number, w: number, h: number): void {
  place(p, x, y, w + 2, h + 2, q => {
    enamel(q, 0, 0, w, h, 'signblue', 202);
    q.frame(3, 3, w - 6, h - 6, ink('snow', 0.94));
    q.steps(0, 0, w, h, 2);
    q.cast(2, 2, ink('ink'));
  });
  for (const cx of [x + 6, x + w - 7]) screw(p, cx, y + Math.round(h / 2), cx);
  middle(p, addressOf(GAME.repo), x, w, y + 7, ink('snow'));
  middle(p, f.code, x, w, y + 7 + LINE, ink('cream'));
}

/** The page of a repository on GitHub, without the protocol nobody types. */
export function addressOf(repo: string): string {
  const [, user, name] = new URL(repo).pathname.split('/');
  return `${user}.github.io/${name}`;
}

/** The town's notice board with what is left of one run. */
export function drawCard(f: Facts, shot: Surface): Paint {
  const p = new Paint(CARD.w, CARD.h);
  noticeBoard(p, p.w, p.h);
  photograph(p, shot, f.line, 15, 13);
  p.stamp(logo(GAME.title, 1, 9, f.won ? [true, true, true] : [false, true, false]), 14, 164);
  address(p, f, 91, 167, 164, 33);
  leaf(p, f, 264, 10, 120, 136);
  tally(p, f, 264, 144, 120, 57);
  return p;
}

function pixelsOf(c: HTMLCanvasElement): Surface {
  const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
  return { w: c.width, h: c.height, px: new Uint32Array(data.buffer) };
}

/** Asks for the picture in the size it is drawn in, so that its pixels stay whole. */
function lastPicture(app: App): Surface {
  const world = document.querySelector<HTMLCanvasElement>('canvas#game');
  const fits = world !== null && world.width > PHOTO.w && world.height > PHOTO.h;
  return pixelsOf(fits ? app.snapshot(world.width - 1, world.height - 1) : app.snapshot(PHOTO.w, PHOTO.h));
}

/** A picture of the run for friends: a PNG of 1200 x 630 pixels. */
export async function shareCard(app: App): Promise<Blob> {
  if (!app.sim) throw new Error('no game');
  const small = document.createElement('canvas');
  drawCard(factsOf(app.sim.s), lastPicture(app)).show(small);
  const large = document.createElement('canvas');
  large.width = CARD.w * CARD.scale;
  large.height = CARD.h * CARD.scale;
  const ctx = large.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, large.width, large.height);
  return new Promise((done, fail) => {
    large.toBlob(b => (b ? done(b) : fail(new Error('no picture'))), 'image/png');
  });
}
