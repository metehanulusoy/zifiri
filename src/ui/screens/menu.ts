import type { SaveInfo } from '../../app/contracts.ts';
import type { Color } from '../../data/palette.ts';
import { GAME } from '../../data/game.ts';
import { getLang, hasText, t } from '../../i18n/index.ts';
import { logo, logoLayout } from '../art/logo.ts';
import { panel, picture } from '../art/panel.ts';
import { bigPlate, knifeSwitch, signPlate, signPost } from '../art/plates.ts';
import { button, fill, h, onNewSize, setText } from '../dom.ts';
import { savedAt } from '../format.ts';
import { caps, screen, sign } from '../parts/bits.ts';
import { versionLine, warnOfForgetting } from '../parts/device.ts';
import type { MakeScreen, ScreenId, Ui } from '../types.ts';
import { linkedSeed, newestSave, resume, startNew } from './start.ts';

const SIGNS: { id: ScreenId; key: string; color: Color }[] = [
  { id: 'newgame', key: 'menu.new', color: 'signgreen' },
  { id: 'slots', key: 'menu.saves', color: 'signblue' },
  { id: 'achievements', key: 'menu.achievements', color: 'bark' },
  { id: 'settings', key: 'menu.settings', color: 'signblue' },
  { id: 'credits', key: 'menu.credits', color: 'signblue' },
];

/** The cables of the lamps are never shorter than this. */
const SHORTEST = 6;

interface Lamps {
  el: HTMLElement;
  light: (on: boolean) => void;
  frame: (dt: number) => void;
  /** Pulls the lamps up by as much as is missing below, as far as the cables reach. */
  pull: (missing: number) => void;
}

/** The name of the game with three bulbs. They burn while the big button has the focus. */
function lamps(ui: Ui): Lamps {
  const el = h('div', 'logo');
  const px = ui.scale.px;
  const [w, hgt] = [innerWidth / px, innerHeight / px];
  const k = Math.max(2, Math.min(4, Math.floor(Math.min((w - 12) / 60, hgt / 62))));
  // In a low window the cables get shorter first, so that every sign keeps its place on the post.
  const cable = hgt < 240 ? SHORTEST : w < hgt ? 14 : Math.round(Math.max(8, Math.min(34, hgt - 304)));
  const lay = logoLayout(GAME.title, k, cable);
  const cache = new Map<string, HTMLCanvasElement>();
  let shown = '';
  const show = (lit: boolean[]): void => {
    const key = lit.join();
    if (key === shown) return;
    shown = key;
    let c = cache.get(key);
    if (!c) {
      c = picture(lay.w, lay.h, p => p.stamp(logo(GAME.title, k, cable, lit), 0, 0));
      cache.set(key, c);
    }
    el.replaceChildren(c);
  };
  let on = false;
  let time = 0;
  const calmState = (): void => show(on ? [true, true, true] : [false, true, false]);
  calmState();
  return {
    el,
    pull(missing) {
      const by = Math.min(cable - SHORTEST, Math.ceil(Math.max(0, missing) / px));
      el.style.marginTop = by > 0 ? `${-by * px}px` : '';
    },
    light(v) {
      on = v;
      time = 0;
      if (ui.calm) calmState();
    },
    frame(dt) {
      time += dt;
      // One after the other when somebody reaches for the switch; otherwise a single one that stutters.
      if (on) show([time > 0.05, time > 0.16, time > 0.27]);
      else {
        const s = Math.floor(time * 9);
        const gap = s % 41;
        show([false, !(gap === 7 || gap === 9 || gap === 10), false]);
      }
    },
  };
}

/** Day and place, as somebody would tell where he had got to. In the open country the date has to do. */
const whereabouts = (s: SaveInfo): string =>
  `${t('ui.day', { n: s.day })}, ${hasText('region.' + s.place) ? t('region.' + s.place) : savedAt(s.at)}`;

export const makeMenu: MakeScreen = ui => {
  const lights = lamps(ui);
  const head = h('header', 'menu-head', lights.el);
  const h1 = h('h1', 'sr', GAME.title);
  const sub = h('p', { class: 'menu-sub cap', at: { 'aria-hidden': 'true' } }, GAME.subtitle[getLang()]);
  head.prepend(h1);
  head.append(sub);

  const go = h('div', 'menu-go');
  const lever = h(
    'span',
    'lever',
    picture(26, 34, knifeSwitch(false), 'off'),
    picture(26, 34, knifeSwitch(true), 'on'),
  );
  const label = h('span', 'go-label t1');
  const line = h('span', 'go-line');
  let act = (): void => {};
  const main = button([lever, h('span', 'go-text', label, line)], () => act(), {
    kind: 'plain',
    class: 'go',
    key: 'go',
    first: true,
  });
  main.hidden = true;
  panel(main, 'go', bigPlate('brick', 11), () => ui.scale.px);
  go.append(main);
  for (const [ev, on] of [
    ['focus', true],
    ['pointerenter', true],
    ['blur', false],
    ['pointerleave', false],
  ] as const)
    main.addEventListener(ev, () => {
      const lit = on || document.activeElement === main;
      main.classList.toggle('lit', lit);
      lights.light(lit);
    });

  const note = h('p', 'menu-note', t('menu.age'));
  const post = h('nav', { class: 'signs', at: { 'aria-label': t('menu.more') } });
  const columns = (): number => getComputedStyle(post).gridTemplateColumns.split(' ').length;
  panel(post, 'post', signPost(columns), () => ui.scale.px);
  SIGNS.forEach((s, i) => {
    const b = button(caps(s.key), () => ui.open(s.id), { kind: 'plain', class: 'dirsign cap', key: s.id });
    panel(b, `sign ${s.color} ${i}`, signPlate(s.color, 20 + i), () => ui.scale.px);
    post.append(b);
  });

  const lang = h('div', { class: 'langs row', at: { role: 'group', 'aria-label': t('set.lang') } });
  for (const l of ['tr', 'en'] as const) {
    const on = getLang() === l;
    lang.append(
      button(
        [on && sign('check'), l.toUpperCase()],
        () => {
          ui.app.settings.lang = l;
          ui.app.settingsChanged();
        },
        {
          kind: 'dark',
          class: 'cap',
          key: 'lang-' + l,
          at: { 'aria-pressed': on, 'aria-label': t('set.lang.' + l), lang: l },
        },
      ),
    );
  }
  const foot = versionLine();

  const page = h('div', 'menu', head, go, note, post);
  const el = screen('menu', GAME.title, 'bare', page, lang, foot);
  el.dataset.wait = '';

  /** Signs that would hang below the edge of the window get a second post, and the lamps go up. */
  const fit = onNewSize(() => {
    const missing = (): number => page.scrollHeight - page.clientHeight;
    page.classList.remove('twice');
    lights.pull(0);
    page.classList.toggle('twice', missing() > 2);
    lights.pull(missing());
  });

  /** Fills the big button once it is known whether somebody has played here before. */
  const ready = (save: SaveInfo | null): void => {
    if (save) {
      setText(label, t('menu.continue'));
      setText(line, whereabouts(save));
      act = () => void begin(() => resume(ui, save.slot));
    } else {
      setText(label, t('menu.play'));
      setText(line, t('menu.playLine'));
      act = () =>
        void begin(async () => {
          // Asked only now: another tab may have begun a game since.
          const { free, full } = await newestSave(ui.app.saves);
          // Or three of them. Then this page is out of date, and nothing is replaced without a question.
          if (full) {
            ui.redraw();
            return false;
          }
          await startNew(ui, { mode: 'story', difficulty: 'normal', seed: linkedSeed() }, free);
          return true;
        });
    }
    const waiting = document.activeElement === el || document.activeElement === document.body;
    main.hidden = false;
    delete el.dataset.wait;
    fit();
    if (waiting && el.isConnected && !el.hidden) main.focus({ preventScroll: true });
  };

  const begin = async (start: () => Promise<boolean>): Promise<void> => {
    if (main.getAttribute('aria-busy') === 'true') return;
    main.setAttribute('aria-busy', 'true');
    setText(line, t('menu.loading'));
    const ok = await start().finally(() => main.removeAttribute('aria-busy'));
    if (ok) ui.closeAll();
    else {
      setText(line, t('menu.damaged'));
      line.setAttribute('role', 'alert');
    }
  };

  void newestSave(ui.app.saves).then(({ save, available }) => {
    if (!available) fill(note, sign('warn'), ' ', t('menu.noStorage'));
    else if (save) note.hidden = true;
    if (save && warnOfForgetting()) ui.say('menu.forgets');
    // Nothing to look at yet on a first visit; the fewer doors, the sooner somebody plays. The big button begins
    // a new game as well, so the sign says what else lies behind it.
    if (!save) {
      post.querySelector('[data-key="achievements"]')?.remove();
      // Only the words: the board they stand on is a child of the button too.
      post.querySelector('[data-key="newgame"] .caps')?.replaceWith(caps('menu.choose'));
    }
    ready(save);
  });

  return { el, frame: lights.frame, live: () => void (main.hidden || fit()), back: () => true };
};
