import { iconUrl } from '../icons/index.ts';
import { arrow, triangle } from './mapmarks.ts';
import { ink } from './paint.ts';
import { tile } from './panel.ts';

/** Height of the strip in which a list fades out; base.css knows it too. */
const FADE = 12;

/** Small repeating pictures the style sheets refer to as variables. */
export function patterns(root: HTMLElement): void {
  const set = (name: string, url: string): void => root.style.setProperty('--' + name, url);
  set(
    'veil',
    tile('veil', 4, 4, p => p.veil(0, 0, 4, 4, ink('ink'), 0.62, true)),
  );
  set(
    'veil-thin',
    tile('veil-thin', 4, 4, p => p.veil(0, 0, 4, 4, ink('ink'), 0.3, true)),
  );
  // Kept where the pattern is, gone beyond: the lower edge of a list that goes on, or the upper one.
  set(
    'fade',
    tile('fade', 4, FADE, p => {
      for (let y = 0; y < FADE; y++) p.veil(0, y, 4, 1, ink('ink'), 1 - (y + 0.5) / FADE, true);
    }),
  );
  set(
    'fade-up',
    tile('fade-up', 4, FADE, p => {
      for (let y = 0; y < FADE; y++) p.veil(0, y, 4, 1, ink('ink'), (y + 0.5) / FADE, true);
    }),
  );
  set(
    'stripes',
    tile('stripes', 4, 4, p => {
      p.rect(0, 0, 4, 4, ink('red'));
      for (let i = 0; i < 4; i++) {
        p.dot(i, 3 - i, ink('snow'));
        p.dot((i + 1) % 4, 3 - i, ink('snow'));
      }
    }),
  );
  // One line of school paper; its height follows the line of text in the style sheet.
  set(
    'ruled',
    tile('ruled', 4, 14, p => p.rect(0, 13, 4, 1, ink('sky', 1.18))),
  );
  // The key of the map shows exactly what is drawn on it.
  set(
    'mark-you',
    tile('mark-you', 15, 15, p => arrow(p, 6, 7, 0)),
  );
  set(
    'mark-danger',
    tile('mark-danger', 5, 4, p => triangle(p, 0, 0)),
  );
  for (const [name, id] of [
    ['cross', 'cross'],
    ['tick', 'check'],
    ['cap-arrow', 'up'],
    ['cap-slant', 'slant'],
  ] as const)
    set(name, `url(${iconUrl(id, 1, true)})`);
}
