import { WHO } from '../../data/who.ts';
import { hasText, t } from '../../i18n/index.ts';
import type { Person } from '../../sim/state.ts';
import { FACE_H, FACE_W, face, lookOf, TRADER_LOOK } from '../art/faces.ts';
import { picture } from '../art/panel.ts';
import { h } from '../dom.ts';

const cache = new Map<number, HTMLCanvasElement>();

/** A small photograph. `who` is the index into WHO, -1 the trader. */
export function photo(who: number): HTMLElement {
  let c = cache.get(who);
  if (!c) {
    c = picture(FACE_W, FACE_H, face(who < 0 ? TRADER_LOOK : lookOf(who), Math.abs(who)), 'face');
    cache.set(who, c);
  }
  const copy = c.cloneNode() as HTMLCanvasElement;
  copy.getContext('2d')?.drawImage(c, 0, 0);
  return h('span', 'face-box', copy);
}

export const whoText = (who: number, what: 'name' | 'full' | 'past' | 'fear' | 'wish' | 'hi'): string =>
  hasText(`who.${who}.${what}`) ? t(`who.${who}.${what}`) : '';

export function fullName(p: Person): string {
  return whoText(p.who, 'full') || whoText(p.who, 'name') || t('role.' + p.role);
}

export const roleOf = (who: number): string => t('role.' + (WHO[who]?.role ?? 'stranger'));
