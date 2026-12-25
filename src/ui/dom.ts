/** Small helpers around the page. Elements are always built, never parsed from text. */
export type Child = Node | string | number | null | undefined | false;

export interface Props {
  class?: string;
  /** Attributes; `true` writes an empty one, of the aria family the word, `false` leaves it out. */
  at?: Record<string, string | number | boolean | undefined>;
  data?: Record<string, string | number>;
  css?: Record<string, string>;
  click?: (e: MouseEvent) => void;
  input?: (e: Event) => void;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props | string = {},
  ...kids: Child[]
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  const p: Props = typeof props === 'string' ? { class: props } : props;
  if (p.class) e.className = p.class;
  for (const [k, v] of Object.entries(p.at ?? {}))
    if (v !== false && v !== undefined) e.setAttribute(k, v === true && !k.startsWith('aria-') ? '' : String(v));
  for (const [k, v] of Object.entries(p.data ?? {})) e.dataset[k] = String(v);
  for (const [k, v] of Object.entries(p.css ?? {})) e.style.setProperty(k, v);
  if (p.click) e.addEventListener('click', p.click as EventListener);
  if (p.input) e.addEventListener('input', p.input);
  put(e, ...kids);
  return e;
}

export function put(e: HTMLElement, ...kids: Child[]): void {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    e.append(typeof k === 'number' ? String(k) : k);
  }
}

/** Swaps the whole content. */
export function fill(e: HTMLElement, ...kids: Child[]): void {
  e.replaceChildren();
  put(e, ...kids);
}

/** Writes text only when it changed, so live regions and layout stay calm. */
export function setText(e: HTMLElement, text: string): void {
  if (e.textContent !== text) e.textContent = text;
}

export function setAttr(e: HTMLElement, name: string, value: string | null): void {
  if (value === null) {
    if (e.hasAttribute(name)) e.removeAttribute(name);
  } else if (e.getAttribute(name) !== value) e.setAttribute(name, value);
}

export interface ButtonOptions extends Props {
  /** Look of the plate, see ui.css. */
  kind?: 'wood' | 'paper' | 'dark' | 'red' | 'tin' | 'plain';
  /** Keeps the focus on the same button when the screen is drawn again. */
  key?: string;
  first?: boolean;
  disabled?: boolean;
}

export function button(label: Child | Child[], onClick: () => void, o: ButtonOptions = {}): HTMLButtonElement {
  const { kind = 'dark', key, first, disabled, ...rest } = o;
  const e = h(
    'button',
    {
      ...rest,
      class: `btn btn-${kind} ${rest.class ?? ''}`.trim(),
      at: { type: 'button', disabled, ...rest.at },
      data: { ...rest.data, ...(key ? { key } : {}), ...(first ? { first: '' } : {}) },
      click: () => onClick(),
    },
    ...(Array.isArray(label) ? label : [label]),
  );
  return e;
}

export function only(e: HTMLElement, on: boolean): void {
  if (e.hidden === on) e.hidden = !on;
}

/** Runs `lay` at the first call and again whenever the window has another size since. */
export function onNewSize(lay: () => void): () => void {
  let last = '';
  return () => {
    const now = `${innerWidth} ${innerHeight}`;
    if (now === last) return;
    last = now;
    lay();
  };
}
