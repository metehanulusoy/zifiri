/** Moving the focus with arrow keys or a gamepad: pure geometry first, the page second. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The element somebody would expect when pushing in a direction: in front of the current one, as near
 * and as straight ahead as possible. Without one it wraps to the far end of the same row or column.
 * Returns -1 only for an empty list.
 */
export function nextFocus(rects: readonly Rect[], current: number, dx: number, dy: number): number {
  if (rects.length === 0) return -1;
  if (current < 0 || current >= rects.length) return 0;
  const from = rects[current];
  const across = Math.abs(dx) > Math.abs(dy);
  const sign = across ? Math.sign(dx) : Math.sign(dy);
  if (sign === 0) return current;
  let best = -1;
  let score = Infinity;
  let far = -1;
  let farScore = Infinity;
  for (let i = 0; i < rects.length; i++) {
    if (i === current) continue;
    const r = rects[i];
    const ahead = across ? gap(from.x, from.w, r.x, r.w, sign) : gap(from.y, from.h, r.y, r.h, sign);
    const side = across ? apart(from.y, from.h, r.y, r.h) : apart(from.x, from.w, r.x, r.w);
    const drift = across
      ? Math.abs(from.y + from.h / 2 - r.y - r.h / 2)
      : Math.abs(from.x + from.w / 2 - r.x - r.w / 2);
    if (ahead >= 0) {
      // Something beside the straight way costs much more than something further along it.
      const v = ahead + side * 3 + drift * 0.3;
      if (v < score) {
        score = v;
        best = i;
      }
    } else if (side === 0) {
      const v = ahead + drift * 0.3;
      if (v < farScore) {
        farScore = v;
        far = i;
      }
    }
  }
  return best >= 0 ? best : far >= 0 ? far : current;
}

/** Distance in the pushed direction, negative when the other one lies behind. */
function gap(a: number, aw: number, b: number, bw: number, sign: number): number {
  const d = sign > 0 ? b + bw / 2 - (a + aw / 2) : a + aw / 2 - (b + bw / 2);
  const edge = sign > 0 ? b - (a + aw) : a - (b + bw);
  return d > 2 && edge > -Math.min(aw, bw) * 0.6 ? Math.max(0, edge) : -Math.abs(d) - 1;
}

/** Free space between two spans, 0 when they overlap. */
function apart(a: number, aw: number, b: number, bw: number): number {
  return Math.max(0, Math.max(a, b) - Math.min(a + aw, b + bw));
}

/** The one of `rects` nearest to `from`: beside it before further away, -1 without any. */
export function nearest(rects: readonly Rect[], from: Rect): number {
  let best = -1;
  let score = Infinity;
  rects.forEach((r, i) => {
    const gaps = Math.hypot(apart(from.x, from.w, r.x, r.w), apart(from.y, from.h, r.y, r.h));
    const way = Math.hypot(from.x + from.w / 2 - r.x - r.w / 2, from.y + from.h / 2 - r.y - r.h / 2);
    const v = gaps + way * 0.1;
    if (v >= score) return;
    score = v;
    best = i;
  });
  return best;
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

const seen = (e: HTMLElement): boolean =>
  e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';

/** Everything in `root` that can take the focus and is really on the page. */
export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    e => seen(e) && !e.closest('[inert]') && (e.dataset.pan === undefined || overflows(e)),
  );
}

const overflows = (e: HTMLElement): boolean =>
  e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1;

/** Moves a page or a map under the window it is seen through. False at the edge. */
function pan(e: HTMLElement, dx: number, dy: number): boolean {
  const [x, y] = [e.scrollLeft, e.scrollTop];
  e.scrollBy({ left: dx * e.clientWidth * 0.3, top: dy * e.clientHeight * 0.3, behavior: 'instant' });
  return Math.abs(e.scrollLeft - x) + Math.abs(e.scrollTop - y) > 0.5;
}

/** Pulls along what the focus lies in, or else the first page that is longer than its window. */
export function pullPage(root: HTMLElement, dx: number, dy: number): void {
  const long = [...root.querySelectorAll<HTMLElement>('[data-pan], [data-scroll]')].filter(
    e => seen(e) && overflows(e),
  );
  const here = long.find(e => e.contains(document.activeElement));
  const e = here ?? long[0];
  if (!e) return;
  e.scrollLeft += dx;
  e.scrollTop += dy;
}

export function rectOf(e: HTMLElement): Rect {
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

export function focusOn(e: HTMLElement | null | undefined): void {
  if (!e) return;
  e.focus({ preventScroll: true });
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

const alive = (e: HTMLElement): boolean =>
  seen(e) && !(e as HTMLButtonElement).disabled && e.closest('[inert]') === null;
/** On a phone the focus must not raise the keyboard by itself. */
const typing = (e: HTMLElement): boolean => e instanceof HTMLInputElement && e.type !== 'range';

/** What `e` lies in, from the inside out, up to the whole screen. */
function around(e: HTMLElement, root: HTMLElement): HTMLElement[] {
  const list: HTMLElement[] = [];
  for (let box = e.parentElement; box && box !== root; box = box.parentElement) list.push(box);
  return [...list, root];
}

/**
 * Pages are drawn again while somebody stands on one of their buttons, and what he did may take that button away.
 * The focus then goes to the same button of the new page, or to the nearest one in the same row, list or page. A
 * part that closes as a whole can name where it came from: `data-home` is the key of that button.
 */
export class FocusKeeper {
  private root: HTMLElement | null = null;
  private at: HTMLElement | null = null;
  private rect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private boxes: HTMLElement[] = [];

  /** Whenever something takes the focus, and every frame after the screen on top was brought up to date. */
  look(root: HTMLElement): void {
    if (root !== this.root) this.at = null;
    this.root = root;
    const now = document.activeElement as HTMLElement | null;
    if (now === root) this.at = null;
    else if (now && root.contains(now) && alive(now)) {
      this.at = now;
      this.rect = rectOf(now);
      this.boxes = around(now, root);
    } else if (this.at && !alive(this.at)) {
      const heir = this.heir(root, this.at.dataset.key);
      this.at = null;
      focusOn(heir);
    }
  }

  private heir(root: HTMLElement, key?: string): HTMLElement {
    const find = (k?: string): HTMLElement | null =>
      k ? root.querySelector<HTMLElement>(`[data-key="${CSS.escape(k)}"]`) : null;
    const twin = find(key);
    if (twin && alive(twin)) return twin;
    // The same button, but it does nothing any more: its neighbours are those of the place where it is now.
    const [from, boxes] = twin && seen(twin) ? [rectOf(twin), around(twin, root)] : [this.rect, this.boxes];
    for (const box of boxes) {
      const list = focusables(box).filter(e => !typing(e));
      if (list.length > 0) return list[nearest(list.map(rectOf), from)];
      const home = find(box.dataset.home);
      if (home && alive(home)) return home;
    }
    return root;
  }
}

/** Is some of it hidden by the edge of the page it lies on? */
function cutOff(e: HTMLElement, page: HTMLElement): boolean {
  const [a, b] = [e.getBoundingClientRect(), page.getBoundingClientRect()];
  return a.bottom > b.bottom + 2 || a.top < b.top - 2;
}

/**
 * Focus for a screen that has just opened: its main button. When that lies below the edge the page takes the
 * focus instead, so that everything is read from the top and nothing unseen can be pressed.
 */
export function focusStart(root: HTMLElement): void {
  // The main button is still on its way and takes the focus itself when it comes.
  if (root.dataset.wait !== undefined) {
    root.focus({ preventScroll: true });
    return;
  }
  const list = focusables(root);
  const first = list.find(e => e.dataset.first !== undefined) ?? list[0];
  const page = first?.closest<HTMLElement>('[data-pan]') ?? root;
  (first && !cutOff(first, page) ? first : page).focus({ preventScroll: true });
}

/** Moves the focus inside `root`. Sliders keep left and right for themselves, long pages scroll first. */
export function pushFocus(root: HTMLElement, dx: number, dy: number): void {
  const now = document.activeElement as HTMLElement | null;
  if (now instanceof HTMLInputElement && now.type === 'range' && dx !== 0 && root.contains(now)) {
    if (dx > 0) now.stepUp();
    else now.stepDown();
    now.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  if (now?.dataset.pan !== undefined && root.contains(now)) {
    if (pan(now, dx, dy)) return;
    const here = focusables(now).filter(e => !cutOff(e, now));
    if (dx + dy > 0 && here.length > 0) {
      focusOn(here.find(e => e.dataset.first !== undefined) ?? here[0]);
      return;
    }
  }
  const list = focusables(root);
  const at = now ? list.indexOf(now) : -1;
  if (at < 0) {
    focusOn(list.find(e => e.dataset.first !== undefined) ?? list[0]);
    return;
  }
  focusOn(list[nextFocus(list.map(rectOf), at, dx, dy)]);
}

/** Is somebody reading, with the focus on a page and not on a button? */
export const onPage = (): boolean => (document.activeElement as HTMLElement | null)?.dataset?.pan !== undefined;

/** OK. On a page it only leads to the main button: nothing unseen gets pressed. */
export function pressFocus(root: HTMLElement): void {
  const now = document.activeElement;
  if (!(now instanceof HTMLElement) || !root.contains(now)) {
    focusStart(root);
    return;
  }
  if (now.dataset.pan === undefined) {
    now.click();
    return;
  }
  const list = focusables(now);
  focusOn(list.find(e => e.dataset.first !== undefined) ?? list[0]);
}

/** Tab stays inside the open screen. */
export function trapTab(root: HTMLElement, back: boolean): void {
  const list = focusables(root);
  if (list.length === 0) return;
  const at = list.indexOf(document.activeElement as HTMLElement);
  const next = at < 0 ? (back ? list.length - 1 : 0) : (at + (back ? list.length - 1 : 1)) % list.length;
  focusOn(list[next]);
}
