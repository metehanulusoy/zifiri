import type { AchievementId } from '../../data/achievements.ts';
import { dogPhoto, hook, TAG_H, TAG_W } from '../art/board.ts';
import { FACE_H, FACE_W } from '../art/faces.ts';
import { picture } from '../art/panel.ts';
import { h } from '../dom.ts';

const made = new Map<string, HTMLCanvasElement>();

/** The hook of one achievement, with or without its tag. */
export function tagPicture(id: AchievementId, earned: boolean): HTMLCanvasElement {
  const key = `${id} ${earned ? 1 : 0}`;
  let c = made.get(key);
  if (!c) {
    c = picture(TAG_W, TAG_H, hook(id, earned), 'tag-pic');
    made.set(key, c);
  }
  const copy = c.cloneNode() as HTMLCanvasElement;
  copy.getContext('2d')?.drawImage(c, 0, 0);
  return copy;
}

export const dogPicture = (): HTMLElement => h('span', 'face-box', picture(FACE_W, FACE_H, dogPhoto, 'face'));
