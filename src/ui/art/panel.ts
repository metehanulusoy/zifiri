import { h } from '../dom.ts';
import { Paint } from './paint.ts';

/** Paints a background for a box of w x h interface pixels. */
export type Painter = (p: Paint, w: number, h: number) => void;

const LIMIT = 24;
const done = new Map<string, HTMLCanvasElement>();

/** The painted canvas for this size, kept for the next time the same screen opens. */
function painted(name: string, painter: Painter, w: number, ht: number): HTMLCanvasElement {
  const key = `${name} ${w} ${ht}`;
  let c = done.get(key);
  if (!c) {
    const p = new Paint(w, ht);
    painter(p, w, ht);
    c = document.createElement('canvas');
    p.show(c);
    if (done.size >= LIMIT) done.delete(done.keys().next().value!);
    done.set(key, c);
  }
  return c;
}

/**
 * Puts a painted canvas behind the content of `el` and paints it again whenever the box changes size.
 * `name` must differ for painters that draw differently.
 */
export function panel(el: HTMLElement, name: string, painter: Painter, px: () => number): HTMLElement {
  const canvas = h('canvas', { class: 'art', at: { 'aria-hidden': 'true' } });
  el.classList.add('has-art');
  el.prepend(canvas);
  let last = '';
  const draw = (): void => {
    if (!el.isConnected) return;
    const k = px();
    const w = Math.round(el.offsetWidth / k);
    const ht = Math.round(el.offsetHeight / k);
    if (w < 2 || ht < 2 || last === `${w} ${ht} ${k}`) return;
    last = `${w} ${ht} ${k}`;
    const src = painted(name, painter, w, ht);
    canvas.width = w;
    canvas.height = ht;
    canvas.style.width = `${w * k}px`;
    canvas.style.height = `${ht * k}px`;
    canvas.getContext('2d')?.drawImage(src, 0, 0);
  };
  new ResizeObserver(draw).observe(el);
  return el;
}

/** A picture of its own size, for logos, dials and drawings inside a page. */
export function picture(w: number, ht: number, painter: Painter, cls = ''): HTMLCanvasElement {
  const c = h('canvas', { class: `pic ${cls}`.trim(), at: { 'aria-hidden': 'true' } });
  const p = new Paint(w, ht);
  painter(p, w, ht);
  p.show(c);
  c.style.setProperty('--w', String(w));
  c.style.setProperty('--h', String(ht));
  return c;
}

const tiles = new Map<string, string>();

/** A small repeating pattern as a data address for style sheets. */
export function tile(name: string, w: number, ht: number, painter: Painter): string {
  let url = tiles.get(name);
  if (url) return url;
  const c = document.createElement('canvas');
  const p = new Paint(w, ht);
  painter(p, w, ht);
  p.show(c);
  url = `url(${c.toDataURL()})`;
  tiles.set(name, url);
  return url;
}
