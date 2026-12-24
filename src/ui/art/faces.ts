import type { Role } from '../../data/people.ts';
import { WHO, type WhoLook } from '../../data/who.ts';
import { ink, type Paint } from './paint.ts';
import type { Painter } from './panel.ts';

export const FACE_W = 28;
export const FACE_H = 32;

/** The six survivors with a name, in the clothes their models wear in the game. */
const KNOWN: Partial<Record<Role, WhoLook>> = {
  cook: { skin: 'skin1', hair: 'soot', hairStyle: 'bun', shirt: 'brick', apron: 'bone', pants: 'navy' },
  farmer: {
    skin: 'skin2',
    hair: 'ash',
    hairStyle: 'cap',
    hat: 'olive',
    shirt: 'moss',
    pants: 'bark',
    beard: 'ash',
  },
  mechanic: { skin: 'skin2', hair: 'hair1', hairStyle: 'short', shirt: 'blue', pants: 'navy' },
  doctor: { skin: 'skin1', hair: 'hair2', hairStyle: 'long', shirt: 'snow', pants: 'jean', coat: true },
  marksman: { skin: 'skin3', hair: 'hair1', hairStyle: 'beanie', hat: 'olive', shirt: 'signblue', pants: 'soot' },
  radio: { skin: 'skin1', hair: 'tile', hairStyle: 'messy', shirt: 'mustard', pants: 'jean' },
};

const FALLBACK: WhoLook = { skin: 'skin1', hair: 'hair2', hairStyle: 'long', shirt: 'rose', pants: 'navy' };
export const TRADER_LOOK: WhoLook = {
  skin: 'skin2',
  hair: 'hair1',
  hairStyle: 'cap',
  hat: 'bark',
  shirt: 'plum',
  pants: 'umber',
  beard: 'hair1',
};

export const lookOf = (who: number): WhoLook => WHO[who]?.look ?? KNOWN[WHO[who]?.role] ?? FALLBACK;

/** Passport photograph: head and shoulders from the front, light from the upper left. */
export function face(look: WhoLook, seed: number): Painter {
  return p => {
    const c = 14;
    p.rect(0, 0, FACE_W, FACE_H, ink('ink'));
    p.rect(1, 1, FACE_W - 2, FACE_H - 2, ink('bone'));
    p.rect(2, 2, FACE_W - 4, FACE_H - 6, ink(['sky', 'mint', 'sand', 'rose'][seed % 4] as 'sky', 0.92));
    p.rect(2, 2, FACE_W - 4, 1, ink('bone', 0.9));
    body(p, look, c);
    head(p, look, c);
    hair(p, look, c);
    if (look.beard) {
      p.rect(c - 5, 15, 10, 3, ink(look.beard));
      p.rect(c - 4, 18, 8, 1, ink(look.beard, 0.8));
      p.rect(c - 2, 16, 4, 1, ink(look.skin, 0.62));
    }
    p.rect(1, FACE_H - 4, FACE_W - 2, 3, ink('bone'));
    p.rect(1, FACE_H - 5, FACE_W - 2, 1, ink('ash'));
  };
}

function body(p: Paint, look: WhoLook, c: number): void {
  const shirt = look.shirt;
  for (let y = 21; y < FACE_H - 5; y++) {
    const w = Math.min(11, 7 + (y - 21) * 2);
    p.rect(c - w, y, w * 2, 1, ink(shirt, y === 21 ? 1.12 : 1));
    p.rect(c + w - 2, y, 2, 1, ink(shirt, 0.76));
  }
  p.rect(c - 2, 18, 4, 5, ink(look.skin, 0.84));
  if (look.coat) {
    // White coat: open collar and the tube of a stethoscope.
    p.rect(c - 2, 22, 4, 5, ink('teal'));
    p.line(c - 4, 21, c - 2, 26, ink('ash'));
    p.line(c + 3, 21, c + 1, 26, ink('ash'));
    p.line(c + 4, 21, c + 5, 26, ink('iron'));
  }
  if (look.apron) {
    p.rect(c - 5, 24, 10, 3, ink(look.apron));
    p.rect(c - 5, 21, 1, 3, ink(look.apron));
    p.rect(c + 4, 21, 1, 3, ink(look.apron));
  }
}

function head(p: Paint, look: WhoLook, c: number): void {
  const { skin } = look;
  p.rect(c - 5, 8, 10, 10, ink(skin));
  p.rect(c - 4, 18, 8, 1, ink(skin, 0.9));
  p.rect(c + 3, 9, 2, 9, ink(skin, 0.86));
  p.rect(c - 6, 12, 1, 3, ink(skin, 0.95));
  p.rect(c + 5, 12, 1, 3, ink(skin, 0.78));
  for (const x of [c - 3, c + 2]) {
    p.rect(x, 11, 2, 1, ink(look.hair, 0.8));
    p.dot(x, 13, ink('snow'));
    p.dot(x + 1, 13, ink('ink'));
  }
  p.rect(c, 14, 1, 2, ink(skin, 0.8));
  p.rect(c - 1, 17, 3, 1, ink('tile', skin === 'skin3' ? 0.7 : 0.95));
}

function hair(p: Paint, look: WhoLook, c: number): void {
  const h = ink(look.hair);
  const lit = ink(look.hair, 1.3);
  const cap = (): void => {
    p.rect(c - 5, 6, 10, 3, h);
    p.rect(c - 4, 5, 8, 1, h);
    p.rect(c - 6, 8, 1, 4, h);
    p.rect(c + 5, 8, 1, 4, h);
    p.rect(c - 4, 6, 4, 1, lit);
  };
  const hat = look.hat ?? look.hair;
  switch (look.hairStyle) {
    case 'short':
      cap();
      p.rect(c + 1, 9, 4, 1, h);
      break;
    case 'messy':
      cap();
      for (const [x, y] of [
        [-6, 6],
        [-4, 4],
        [-1, 3],
        [2, 4],
        [5, 5],
        [-3, 9],
        [1, 9],
        [3, 10],
      ])
        p.rect(c + x, y, 2, 2, h);
      break;
    case 'long':
      cap();
      p.rect(c - 7, 8, 2, 13, h);
      p.rect(c + 5, 8, 2, 13, ink(look.hair, 0.8));
      p.rect(c - 5, 9, 3, 1, h);
      break;
    case 'bun':
      cap();
      p.disc(c, 4, 2.4, h);
      p.dot(c - 1, 3, lit);
      p.rect(c - 5, 9, 2, 1, h);
      p.rect(c + 3, 9, 2, 1, h);
      break;
    case 'bald':
      p.rect(c - 4, 7, 8, 1, ink(look.skin, 1.06));
      p.rect(c - 6, 10, 1, 4, h);
      p.rect(c + 5, 10, 1, 4, h);
      break;
    case 'cap':
      p.rect(c - 6, 10, 1, 3, h);
      p.rect(c + 5, 10, 1, 3, h);
      p.rect(c - 5, 5, 10, 4, ink(hat));
      p.rect(c - 4, 4, 8, 1, ink(hat, 1.2));
      p.rect(c - 7, 9, 13, 1, ink(hat, 0.62));
      break;
    case 'beanie':
      p.rect(c - 5, 5, 10, 3, ink(hat));
      p.rect(c - 3, 4, 6, 1, ink(hat, 1.2));
      p.rect(c - 6, 8, 12, 2, ink(hat, 0.78));
      for (let x = c - 5; x < c + 6; x += 2) p.dot(x, 9, ink(hat, 1.1));
      break;
    case 'scarf':
      p.rect(c - 6, 5, 12, 4, ink(hat));
      p.rect(c - 4, 4, 8, 1, ink(hat, 1.12));
      p.rect(c - 7, 7, 2, 12, ink(hat));
      p.rect(c + 5, 7, 2, 12, ink(hat, 0.78));
      p.rect(c - 5, 19, 10, 2, ink(hat, 0.9));
      p.dot(c - 3, 6, ink(hat, 1.3));
      p.dot(c + 1, 7, ink(hat, 1.3));
      break;
  }
}
