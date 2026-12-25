import { ITEMS } from '../../data/items.ts';
import { AIM } from '../../data/weapons.ts';
import { t } from '../../i18n/index.ts';
import type { Place } from '../../sim/input.ts';
import type { Slots, Stack } from '../../sim/state.ts';
import { h, setAttr } from '../dom.ts';
import { percent } from '../format.ts';
import { iconUrl } from '../icons/index.ts';
import { sign } from './bits.ts';

export interface SlotRef {
  place: Place;
  i: number;
}

/** What a grid tells the screen it belongs to. */
export interface SlotHost {
  pick(at: SlotRef): void;
  quick(at: SlotRef): void;
  move(from: SlotRef, to: SlotRef): void;
  /** Dragged out of everything. */
  throwOut(at: SlotRef): void;
}

const same = (a: SlotRef | null, place: Place, i: number): boolean => a !== null && a.place === place && a.i === i;

/** Everything a slot shows, in one string: only slots whose string changed are touched. */
function signature(s: Stack | null): string {
  if (!s) return '';
  return [s.id, s.n, s.q === undefined ? '' : Math.ceil(s.q * 16), s.mag ?? '', s.mods?.length ?? 0].join();
}

/** Name of a stack as a screen reader should say it. */
export function describe(s: Stack): string {
  const name = t('item.' + s.id);
  const parts = [ITEMS[s.id].stack > 1 ? t('ui.bag.count', { name, n: s.n }) : name];
  if (s.q !== undefined) parts.push(t('ui.bag.condition', { n: percent(s.q) }));
  return parts.join(', ');
}

/** A field of slots over a part of a slot list. The buttons stay the same, only their content changes. */
export class SlotGrid {
  readonly el: HTMLElement;
  private readonly buttons: HTMLButtonElement[] = [];
  private readonly signs: string[] = [];
  private readonly place: Place;
  private readonly from: number;
  private readonly host: SlotHost;

  constructor(place: Place, from: number, label: string, host: SlotHost, keys: readonly string[] = []) {
    this.place = place;
    this.from = from;
    this.host = host;
    this.keys = keys;
    this.el = h('div', { class: 'slots', at: { role: 'group', 'aria-label': label } });
  }

  private readonly keys: readonly string[];

  update(slots: Slots, count: number, chosen: SlotRef | null, moving: boolean): void {
    while (this.buttons.length > count) {
      this.buttons.pop()!.remove();
      this.signs.pop();
    }
    while (this.buttons.length < count) this.add();
    for (let k = 0; k < count; k++) {
      const i = this.from + k;
      const b = this.buttons[k];
      const sig = signature(slots[i] ?? null);
      if (sig !== this.signs[k]) {
        this.signs[k] = sig;
        this.paint(b, slots[i] ?? null, i);
      }
      setAttr(b, 'aria-pressed', same(chosen, this.place, i) ? 'true' : 'false');
      b.classList.toggle('target', moving && !same(chosen, this.place, i));
    }
  }

  private add(): void {
    const i = this.from + this.buttons.length;
    const at: SlotRef = { place: this.place, i };
    const b = h('button', {
      class: 'slot',
      at: { type: 'button' },
      data: { key: `${this.place}-${i}`, place: this.place, i },
      click: e => (e.shiftKey ? this.host.quick(at) : this.host.pick(at)),
    });
    b.addEventListener('dblclick', () => this.host.quick(at));
    this.buttons.push(b);
    this.signs.push('?');
    this.el.append(b);
  }

  private paint(b: HTMLButtonElement, s: Stack | null, i: number): void {
    const key = this.keys[i];
    const cap = key ? h('span', { class: 'slot-key', at: { 'aria-hidden': 'true' } }, key) : null;
    b.replaceChildren();
    if (cap) b.append(cap);
    b.classList.toggle('full', s !== null);
    if (!s) {
      b.setAttribute('aria-label', t('ui.bag.empty', { n: i - this.from + 1 }));
      return;
    }
    b.setAttribute('aria-label', describe(s));
    b.append(h('img', { class: 'ic', at: { src: iconUrl(s.id), alt: '', draggable: 'false' } }));
    if (ITEMS[s.id].stack > 1) b.append(h('span', { class: 'slot-n', at: { 'aria-hidden': 'true' } }, s.n));
    if (s.q !== undefined) {
      b.append(h('span', { class: 'slot-q', css: { '--q': String(Math.max(0.06, s.q)) } }));
      if (s.q < AIM.worn) b.append(h('span', 'slot-worn', sign('bang')));
    }
  }
}

const FAR = 6;
const HOLD_MS = 190;

/**
 * Dragging with mouse, pen and finger over all grids inside `root`. A finger has to rest for a moment
 * first, so that the page can still be scrolled. The thing under the mouse, or reached with keys, says its name.
 * Call what comes back whenever the slots may hold something else.
 */
export function dragSlots(root: HTMLElement, host: SlotHost): () => void {
  let from: SlotRef | null = null;
  let ghost: HTMLElement | null = null;
  let start = { x: 0, y: 0, at: 0, touch: false };
  let over: HTMLElement | null = null;

  const plate = h('div', { class: 'slot-name', at: { 'aria-hidden': 'true' } });
  plate.hidden = true;
  root.append(plate);
  let named: HTMLElement | null = null;
  const name = (slot: HTMLElement | null): void => {
    named = slot;
    // The label beside the bag has the name in large letters already.
    const text =
      slot?.classList.contains('full') && slot.getAttribute('aria-pressed') !== 'true' && !ghost
        ? slot.getAttribute('aria-label')
        : null;
    if (plate.hidden !== !text) plate.hidden = !text;
    if (!slot || !text) return;
    if (plate.textContent !== text) plate.textContent = text;
    const at = slot.getBoundingClientRect();
    const wide = plate.offsetWidth;
    const x = Math.max(4, Math.min(innerWidth - wide - 4, at.left + (at.width - wide) / 2));
    const move = `translate(${Math.round(x)}px, ${Math.round(at.top - plate.offsetHeight)}px)`;
    if (plate.style.transform !== move) plate.style.transform = move;
  };
  const slotOf = (e: Event): HTMLElement | null => (e.target as HTMLElement).closest<HTMLElement>('.slot');
  root.addEventListener('pointerover', e => e.pointerType === 'mouse' && name(slotOf(e)));
  root.addEventListener('pointerleave', () => name(null));
  root.addEventListener('focusin', e => root.closest('.by-keys') && name(slotOf(e)));

  const slotAt = (x: number, y: number): HTMLElement | null =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>('.slot') ?? null;
  const refOf = (e: HTMLElement): SlotRef => ({ place: e.dataset.place as Place, i: Number(e.dataset.i) });
  const mark = (e: HTMLElement | null): void => {
    if (over === e) return;
    over?.classList.remove('over');
    over = e;
    over?.classList.add('over');
  };
  const end = (): void => {
    ghost?.remove();
    ghost = null;
    from = null;
    mark(null);
    root.classList.remove('dragging');
  };

  root.addEventListener('pointerdown', e => {
    const slot = (e.target as HTMLElement).closest<HTMLElement>('.slot.full');
    if (!slot || e.button !== 0) return;
    from = refOf(slot);
    start = { x: e.clientX, y: e.clientY, at: e.timeStamp, touch: e.pointerType === 'touch' };
  });
  root.addEventListener('pointermove', e => {
    if (!from) return;
    const far = Math.hypot(e.clientX - start.x, e.clientY - start.y) > FAR;
    if (!ghost) {
      if (!far) return;
      if (start.touch && e.timeStamp - start.at < HOLD_MS) {
        // Moved too soon: this is scrolling.
        from = null;
        return;
      }
      const img = root.querySelector<HTMLImageElement>(`.slot[data-place="${from.place}"][data-i="${from.i}"] .ic`);
      if (!img) return;
      ghost = h('div', 'ghost', img.cloneNode() as HTMLElement);
      root.append(ghost);
      root.classList.add('dragging');
      name(null);
      root.setPointerCapture(e.pointerId);
    }
    ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    mark(slotAt(e.clientX, e.clientY));
  });
  // Once something is in the hand the page must not scroll away under it.
  root.addEventListener('touchmove', e => ghost && e.preventDefault(), { passive: false });
  root.addEventListener('pointerup', e => {
    if (from && ghost) {
      const slot = slotAt(e.clientX, e.clientY);
      const inside = document.elementFromPoint(e.clientX, e.clientY)?.closest('.has-art');
      if (slot) {
        const to = refOf(slot);
        if (!same(from, to.place, to.i)) host.move(from, to);
      } else if (!inside) host.throwOut(from);
      // The click that follows a drag is not a click.
      root.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => root.removeEventListener('click', stop, true), 0);
    }
    end();
  });
  root.addEventListener('pointercancel', end);
  return () => named && name(named);
}

function stop(e: Event): void {
  e.stopPropagation();
  e.preventDefault();
}
