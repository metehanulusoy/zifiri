import { ACTIONS, defaultSettings, type ActionId } from '../../app/settings.ts';
import { t } from '../../i18n/index.ts';
import { button, fill, h, type Child } from '../dom.ts';
import { conflicts, keyName, padName, refuseKey } from '../keys.ts';
import { sign } from '../parts/bits.ts';
import { tape } from '../parts/controls.ts';
import type { Ui } from '../types.ts';

/** The order in which somebody looks for a key. */
export const KEY_GROUPS: readonly { id: string; list: readonly ActionId[] }[] = [
  { id: 'move', list: ['up', 'down', 'left', 'right', 'run', 'crouch', 'roll'] },
  {
    id: 'fight',
    list: [
      'fire',
      'alt',
      'reload',
      'bandage',
      'next',
      'prev',
      'slot1',
      'slot2',
      'slot3',
      'slot4',
      'slot5',
      'slot6',
    ],
  },
  { id: 'hand', list: ['interact', 'light', 'master', 'horn', 'turnLeft', 'turnRight'] },
  { id: 'panel', list: ['bag', 'build', 'switches', 'map', 'notebook', 'pause'] },
];

/** Moving belongs to the stick, and six numbers do not fit on a pad. */
const NOT_ON_PAD = /^(up|down|left|right|slot\d)$/;
const KEYS_EACH = 2;

interface Wait {
  action: ActionId;
  slot: number;
  pad: boolean;
}
type Note = { kind: 'both'; code: string; pad: boolean; list: ActionId[] } | { kind: 'refuse'; why: string };

export interface KeysPage {
  el: HTMLElement;
  live(): void;
  key(e: KeyboardEvent): boolean;
  back(): boolean;
  busy(): boolean;
  stop(): void;
}

const pads = (): Gamepad[] => (navigator.getGamepads?.() ?? []).filter(g => g !== null);
const anyDown = (): boolean => pads().some(g => g.buttons.some(b => b.pressed));

/** The table of keys: press one, then press the new key, mouse button, wheel or pad button. */
export function keysPage(ui: Ui): KeysPage {
  const { settings: st } = ui.app;
  let wait: Wait | null = null;
  let note: Note | null = null;
  let asking = false;
  let withPad = pads().length > 0;
  /** A pad button that was just caught must come up before it means anything else. */
  let letGo = false;
  let loop = 0;
  const bar = h('div', { class: 'keys-bar', at: { role: 'status' } });
  const table = h('div', { class: 'keys-table scroll', data: { scroll: '' } });
  const nameOf = (a: ActionId): string => t('set.act.' + a);

  const changed = (): void => {
    ui.app.settingsChanged();
    draw();
  };

  const put = (code: string | number | null): void => {
    if (!wait) return;
    const { action, slot, pad } = wait;
    const old: (string | number)[] = pad ? [...(st.pad[action] ?? [])] : [...st.keys[action]];
    if (code === null) old.splice(slot, 1);
    else {
      old[slot] = code;
      const twin = old.findIndex((c, i) => c === code && i !== slot);
      if (twin >= 0) old.splice(twin, 1);
    }
    if (pad) st.pad[action] = old as number[];
    else st.keys[action] = old as string[];
    const list = code === null ? undefined : conflicts(pad ? padsOf() : st.keys).get(String(code));
    note = list
      ? { kind: 'both', code: String(code), pad, list: [action, ...list.filter(a => a !== action)] }
      : null;
    end();
    changed();
  };

  const padsOf = (): Record<string, number[]> => st.pad as Record<string, number[]>;

  // --- listening ---------------------------------------------------------------------------------
  const onMouse = (e: PointerEvent): void => {
    if (!wait || wait.pad || (e.target instanceof Element && e.target.closest('.keys-bar'))) return;
    if (e.pointerType !== 'mouse') return;
    e.preventDefault();
    e.stopPropagation();
    // The click that follows must not press whatever lies under the pointer.
    addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', swallow, true), 400);
    put('Mouse' + e.button);
  };
  const swallow = (e: Event): void => {
    e.preventDefault();
    e.stopPropagation();
  };
  const onWheel = (e: WheelEvent): void => {
    if (!wait || wait.pad || e.deltaY === 0) return;
    e.preventDefault();
    put(e.deltaY > 0 ? 'WheelDown' : 'WheelUp');
  };
  const onMenu = (e: Event): void => {
    if (wait) e.preventDefault();
  };
  const poll = (): void => {
    loop = 0;
    if (letGo) letGo = anyDown();
    else if (wait?.pad)
      for (const g of pads()) {
        const i = g.buttons.findIndex(b => b.pressed);
        if (i < 0) continue;
        letGo = true;
        put(i);
        break;
      }
    if (letGo || wait?.pad) loop = requestAnimationFrame(poll);
  };

  const begin = (w: Wait): void => {
    wait = w;
    note = null;
    asking = false;
    if (w.pad) {
      letGo = anyDown();
      if (loop === 0) loop = requestAnimationFrame(poll);
    }
    draw();
  };
  const end = (): void => {
    wait = null;
  };

  addEventListener('pointerdown', onMouse, true);
  addEventListener('wheel', onWheel, { capture: true, passive: false });
  addEventListener('contextmenu', onMenu, true);

  // --- drawing -----------------------------------------------------------------------------------
  const chip = (a: ActionId, slot: number, pad: boolean, clash: Map<string, ActionId[]>): Child => {
    const code: string | number | undefined = pad ? st.pad[a]?.[slot] : st.keys[a][slot];
    if (code === 'Escape' && a === 'pause')
      return h('span', { class: 'key fixed', at: { title: t('set.keys.esc') } }, 'Esc');
    const here = wait?.action === a && wait.slot === slot && wait.pad === pad;
    const name = code === undefined ? '' : pad ? padName(code as number) : keyName(code as string);
    const twice = code !== undefined && clash.has(String(code));
    const say = `${nameOf(a)}: ${name === '' ? t('set.keys.add') : name}${twice ? ', ' + t('set.keys.twice') : ''}`;
    return button(
      [twice && sign('warn'), here ? '...' : name === '' ? '+' : name],
      () => begin({ action: a, slot, pad }),
      {
        kind: 'paper',
        class: `key${here ? ' here' : ''}${name === '' ? ' empty' : ''}`,
        key: `${pad ? 'p' : 'k'}-${a}-${slot}`,
        at: { 'aria-label': say },
      },
    );
  };

  const row = (a: ActionId, keys: Map<string, ActionId[]>, padClash: Map<string, ActionId[]>): HTMLElement => {
    const n = Math.min(KEYS_EACH, st.keys[a].length + 1);
    const none = st.keys[a].length === 0;
    return h(
      'div',
      { class: 'key-row', at: { role: 'group', 'aria-label': nameOf(a) } },
      h('span', 'ctl-name grow', nameOf(a), none && h('span', 'ctl-more', sign('warn'), ' ', t('set.keys.none'))),
      ...Array.from({ length: n }, (_, i) => chip(a, i, false, keys)),
      withPad && (NOT_ON_PAD.test(a) ? h('span', 'key blank') : h('span', 'pad-key', chip(a, 0, true, padClash))),
    );
  };

  const drawBar = (): void => {
    if (wait) {
      fill(
        bar,
        h('p', 'grow', h('b', {}, nameOf(wait.action)), ' ', t(wait.pad ? 'set.keys.pressPad' : 'set.keys.press')),
        button(t('set.keys.clear'), () => put(null), { kind: 'tin', key: 'clear' }),
        button(
          t('ui.no'),
          () => {
            end();
            draw();
          },
          { kind: 'tin', key: 'cancel' },
        ),
      );
      return;
    }
    if (note?.kind === 'both') {
      const { list, code, pad } = note;
      const other = list[1];
      fill(
        bar,
        h(
          'p',
          'grow',
          sign('warn'),
          ' ',
          t('set.keys.both', {
            key: pad ? padName(Number(code)) : keyName(code),
            a: nameOf(list[0]),
            b: nameOf(other),
          }),
        ),
        button(
          t('set.keys.free', { a: nameOf(other) }),
          () => {
            note = null;
            if (pad) st.pad[other] = (st.pad[other] ?? []).filter(c => String(c) !== code);
            else st.keys[other] = st.keys[other].filter(c => c !== code);
            changed();
          },
          { kind: 'tin', key: 'free' },
        ),
      );
      return;
    }
    const reset = (): void => {
      if (!asking) {
        asking = true;
        draw();
        return;
      }
      asking = false;
      const fresh = defaultSettings(st.lang);
      for (const a of ACTIONS) st.keys[a] = fresh.keys[a];
      st.pad = fresh.pad;
      note = null;
      changed();
    };
    fill(
      bar,
      h(
        'p',
        'grow',
        note && sign('warn'),
        note ? ' ' + t('set.keys.refuse.' + note.why) : t(asking ? 'set.keys.sure' : 'set.keys.d'),
      ),
      button(t(asking ? 'set.keys.yes' : 'set.keys.reset'), reset, { kind: asking ? 'red' : 'tin', key: 'reset' }),
      asking &&
        button(
          t('ui.no'),
          () => {
            asking = false;
            draw();
          },
          { kind: 'tin', key: 'cancel' },
        ),
    );
  };

  function draw(): void {
    const active = document.activeElement;
    const focus = active instanceof HTMLElement ? active.dataset.key : undefined;
    const top = table.scrollTop;
    const keys = conflicts(st.keys);
    const padClash = conflicts(padsOf());
    drawBar();
    fill(
      table,
      ...KEY_GROUPS.map(g =>
        h(
          'section',
          'keys-group',
          h('div', 'keys-head', tape('set.group.' + g.id), withPad && h('span', 'ctl-more', t('set.keys.pad'))),
          ...g.list.map(a => row(a, keys, padClash)),
        ),
      ),
      !withPad && h('p', 'ctl-more keys-end', t('set.keys.noPad')),
    );
    table.scrollTop = top;
    if (!focus || el.contains(document.activeElement)) return;
    const again = el.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`);
    (again ?? el.querySelector<HTMLElement>('.keys-bar .btn'))?.focus({ preventScroll: true });
  }

  const el = h('div', 'keys', bar, table);
  draw();
  return {
    el,
    live() {
      const now = pads().length > 0;
      if (now === withPad) return;
      withPad = now;
      draw();
    },
    key(e) {
      if (!wait) return false;
      if (e.repeat) return true;
      if (e.code === 'Escape') {
        end();
        draw();
        return true;
      }
      if (wait.pad) return false;
      // Enter and the arrows still work on the two buttons of the bar.
      const inBar = document.activeElement?.closest('.keys-bar');
      if (inBar && /^(Enter|Space|Tab)$/.test(e.code)) return false;
      const why = refuseKey(e);
      if (why) {
        end();
        note = { kind: 'refuse', why };
        draw();
      } else put(e.code);
      return true;
    },
    back() {
      if (!wait && !asking) return false;
      end();
      asking = false;
      draw();
      return true;
    },
    busy: () => wait !== null || letGo,
    stop() {
      end();
      if (loop !== 0) cancelAnimationFrame(loop);
      removeEventListener('pointerdown', onMouse, true);
      removeEventListener('wheel', onWheel, true);
      removeEventListener('contextmenu', onMenu, true);
    },
  };
}
