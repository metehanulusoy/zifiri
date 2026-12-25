import { ACTIONS, defaultSettings, type ActionId } from '../../app/settings.ts';
import { t } from '../../i18n/index.ts';
import { PAD_KEEPS } from '../../input/tuning.ts';
import { button, fill, h, type Child } from '../dom.ts';
import { focusOn } from '../focus.ts';
import { conflicts, keyName, padName, refuseKey } from '../keys.ts';
import { sign } from '../parts/bits.ts';
import { tape } from '../parts/controls.ts';
import { sureButton } from '../parts/sure.ts';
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
/** Whoever has no keyboard, or has laid the pad away, must not be waited for. */
const PATIENCE = 8000;

interface Wait {
  action: ActionId;
  slot: number;
  pad: boolean;
}
const chipKey = (w: Wait): string => `${w.pad ? 'p' : 'k'}-${w.action}-${w.slot}`;
type Note =
  { kind: 'both'; code: string; pad: boolean; list: ActionId[] } | { kind: 'refuse'; why: string; a?: string };

export interface KeysPage {
  el: HTMLElement;
  live(): void;
  key(e: KeyboardEvent): boolean;
  back(): boolean;
  busy(): boolean;
  stop(): void;
}

const pads = (): Gamepad[] => (navigator.getGamepads?.() ?? []).filter(g => g !== null);
/** Is there a pad, and does the browser know which of its buttons is which? */
const look = (): 'none' | 'known' | 'strange' => {
  const all = pads();
  return all.length === 0 ? 'none' : all.some(g => g.mapping === 'standard') ? 'known' : 'strange';
};
/** Whatever is pressed on any pad, as "pad button". */
const pressed = (): string[] =>
  pads().flatMap(g => g.buttons.flatMap((b, i) => (b.pressed ? [`${g.index} ${i}`] : [])));

/** The table of keys: press one, then press the new key, mouse button, wheel or pad button. */
export function keysPage(ui: Ui): KeysPage {
  const { settings: st } = ui.app;
  let wait: Wait | null = null;
  let note: Note | null = null;
  /** The key that the bar is talking about. */
  let about = '';
  let seen = look();
  /** Down since before the page began to listen: not meant for it. */
  let before: string[] = [];
  /** The pad button that was just caught must come up before it means anything else. */
  let caught = '';
  let loop = 0;
  let clock = 0;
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
    const robbed = pad
      ? PAD_KEEPS.find(a => (code === null ? a === action : a !== action && has(a, code)))
      : undefined;
    if (robbed) {
      note = { kind: 'refuse', why: 'last', a: nameOf(robbed) };
      leave();
      return;
    }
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
  /** Is this the only button of the action? */
  const has = (a: ActionId, code: string | number): boolean => st.pad[a]?.length === 1 && st.pad[a][0] === code;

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
  /** Pressing anything else ends the waiting. Pressing the same key again does nothing more than that. */
  const onClick = (e: Event): void => {
    if (!wait || !(e.target instanceof Element) || e.target.closest('.keys-bar')) return;
    if (e.target.closest('.here')) swallow(e);
    leave();
  };
  const poll = (): void => {
    loop = 0;
    const down = pressed();
    before = before.filter(b => down.includes(b));
    if (!down.includes(caught)) caught = '';
    const fresh = wait?.pad && down.find(b => !before.includes(b));
    if (fresh) {
      caught = fresh;
      put(Number(fresh.split(' ')[1]));
    }
    if (caught !== '' || wait?.pad) loop = requestAnimationFrame(poll);
  };

  const begin = (w: Wait): void => {
    end();
    wait = w;
    about = chipKey(w);
    note = null;
    clock = window.setTimeout(leave, PATIENCE);
    if (w.pad) {
      before = pressed();
      if (loop === 0) loop = requestAnimationFrame(poll);
    }
    draw();
  };
  const end = (): void => {
    wait = null;
    clearTimeout(clock);
  };
  const leave = (): void => {
    end();
    draw();
  };

  addEventListener('pointerdown', onMouse, true);
  addEventListener('click', onClick, true);
  addEventListener('wheel', onWheel, { capture: true, passive: false });
  addEventListener('contextmenu', onMenu, true);

  // --- drawing -----------------------------------------------------------------------------------
  const chip = (a: ActionId, slot: number, pad: boolean, clash: Map<string, ActionId[]>): Child => {
    // At the wheel the button for reloading sounds the horn, as long as that has none of its own.
    const own = st.pad[a] ?? (a === 'horn' ? st.pad.reload : undefined);
    const code: string | number | undefined = pad ? own?.[slot] : st.keys[a][slot];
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
        key: chipKey({ action: a, slot, pad }),
        at: { 'aria-label': say },
      },
    );
  };

  const row = (a: ActionId, keys: Map<string, ActionId[]>, padClash: Map<string, ActionId[]>): HTMLElement => {
    const withPad = seen !== 'none';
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
        button(t('ui.no'), leave, { kind: 'tin', key: 'cancel' }),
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
    fill(
      bar,
      note
        ? h('p', 'grow', sign('warn'), ' ', t('set.keys.refuse.' + note.why, { a: note.a ?? '' }))
        : h('p', 'grow', t('set.keys.d')),
      sureButton(
        ui,
        [t('set.keys.reset')],
        { text: t('set.keys.sure'), yes: [t('set.keys.yes')], run: putBack },
        { kind: 'tin', key: 'reset' },
      ),
    );
  };

  const putBack = (): void => {
    const fresh = defaultSettings(st.lang);
    for (const a of ACTIONS) st.keys[a] = fresh.keys[a];
    st.pad = fresh.pad;
    note = null;
    about = '';
    changed();
  };

  function draw(): void {
    const top = table.scrollTop;
    const answered = bar.contains(document.activeElement);
    const keys = conflicts(st.keys);
    const padClash = conflicts(padsOf());
    const withPad = seen !== 'none';
    drawBar();
    fill(
      table,
      seen === 'strange' && h('p', {}, sign('warn'), ' ', t('set.keys.strange')),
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
    if (answered && about) focusOn(table.querySelector<HTMLElement>(`[data-key="${about}"]`));
  }

  const el = h('div', 'keys', bar, table);
  draw();
  return {
    el,
    live() {
      const now = look();
      if (now === seen) return;
      seen = now;
      draw();
    },
    key(e) {
      if (!wait) return false;
      if (e.repeat) return true;
      if (e.code === 'Escape') {
        leave();
        return true;
      }
      if (wait.pad) return false;
      // Enter and the arrows still work on the two buttons of the bar.
      const inBar = document.activeElement?.closest('.keys-bar');
      if (inBar && /^(Enter|Space|Tab)$/.test(e.code)) return false;
      const why = refuseKey(e);
      if (why) {
        note = { kind: 'refuse', why };
        leave();
      } else put(e.code);
      return true;
    },
    back() {
      if (!wait) return false;
      leave();
      return true;
    },
    // While a key of the keyboard is awaited, a pad can still go away from here.
    busy: () => wait?.pad === true || caught !== '',
    stop() {
      end();
      if (loop !== 0) cancelAnimationFrame(loop);
      removeEventListener('pointerdown', onMouse, true);
      removeEventListener('click', onClick, true);
      removeEventListener('wheel', onWheel, true);
      removeEventListener('contextmenu', onMenu, true);
    },
  };
}
