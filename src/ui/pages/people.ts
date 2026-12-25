import { JOBS, MORALE, PEOPLE, type Job } from '../../data/people.ts';
import { POPULATION, REGION_KEYS, REGIONS } from '../../data/regions.ts';
import { LABOUR, WHO } from '../../data/who.ts';
import { hasText, t } from '../../i18n/index.ts';
import { fact as known } from '../../sim/people/roster.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GameState, Person } from '../../sim/state.ts';
import { button, h, type Child } from '../dom.ts';
import type { IconId } from '../icons/index.ts';
import { icon, sign } from '../parts/bits.ts';
import { fullName, photo, whoText } from '../parts/people.ts';
import type { Ui } from '../types.ts';
import type { Page } from './page.ts';

const JOB_SIGN: Record<Job, IconId> = {
  guard: 'shield',
  repair: 'repair',
  craft: 'gear',
  scavenge: 'scavenge',
  rest: 'rest',
};
const HERE = new Set<Person['state']>(['base', 'away', 'follow', 'carried']);

/** 0 about to leave … 3 in good spirits; the words are people.mood.0 to .3. */
export function moodOf(p: Person): number {
  const low = MORALE.leaveBelow;
  return p.morale < low ? 0 : p.morale < low * 2 ? 1 : p.morale < low * 3 ? 2 : 3;
}

/** Where somebody may be sent: the station is home and the laboratory opens late. */
function targets(s: GameState): number[] {
  return REGION_KEYS.flatMap((k, i) =>
    REGIONS[k].danger > 0 && (k !== 'lab' || s.day >= POPULATION.labOpens) ? [i + 1] : [],
  );
}

/** The line in the notebook about a wish that came true, with its day. Empty as long as it has not. */
export function wishLine(s: GameState, p: Person): string {
  const n = known(s, p, 'wish');
  const line = t(`people.wish.${WHO[p.who].wish}`, { name: whoText(p.who, 'name') });
  return n > 0 ? t('ui.book.wishCame', { n, line }) : '';
}

let chosen = 0;
let sending = false;
let asking = false;

/** Who lives in the house: photographs on the left, the open page of one of them beside it. */
export function peoplePage(ui: Ui, sim: Sim, redraw: () => void): Page {
  const { s } = sim;
  const list = (): Person[] => s.people.filter(p => HERE.has(p.state));
  const send = ui.app.send.bind(ui.app);

  const pick = (p: Person): void => {
    chosen = p.id;
    sending = false;
    asking = false;
    redraw();
  };

  const row = (p: Person): HTMLElement =>
    h(
      'button',
      {
        class: 'who-row',
        at: {
          type: 'button',
          'aria-pressed': p.id === chosen ? 'true' : 'false',
          'aria-label': [whoText(p.who, 'name'), t('role.' + p.role), t('job.' + p.job), ...status(p)].join(', '),
        },
        data: { key: 'who-' + p.id },
        click: () => pick(p),
      },
      photo(p.who),
      h(
        'span',
        'who-short',
        h('span', {}, whoText(p.who, 'name') || t('role.' + p.role)),
        h(
          'span',
          'who-signs',
          sign(JOB_SIGN[p.job] as 'gear'),
          p.hurt && sign('heart'),
          moodOf(p) === 0 && sign('warn'),
        ),
      ),
    );

  const fact = (key: string, text: string): Child =>
    text !== '' && h('p', 'who-fact', h('span', 'dim', t(key) + ' '), text);

  const jobs = (p: Person): HTMLElement => {
    const free = p.state === 'base' && !p.hurt && p.bite !== 3;
    const set = (job: Job, region?: number): void => {
      sending = false;
      send({ type: 'job', person: p.id, job, ...(region ? { region } : {}) });
      redraw();
    };
    return h(
      'div',
      { class: 'who-jobs', at: { role: 'radiogroup', 'aria-label': t('ui.book.jobs') } },
      ...JOBS.map(j =>
        button([sign(JOB_SIGN[j] as 'gear'), t('job.' + j)], () => (j === 'scavenge' ? open() : set(j)), {
          kind: 'paper',
          key: 'job-' + j,
          disabled: !free && j !== 'rest',
          at: { role: 'radio', 'aria-checked': p.job === j ? 'true' : 'false' },
        }),
      ),
    );
    function open(): void {
      sending = !sending;
      redraw();
    }
  };

  /** The regions, with what may happen on the way. */
  const where = (p: Person): HTMLElement =>
    h(
      'div',
      { class: 'who-where', at: { role: 'group', 'aria-label': t('ui.book.where') } },
      h('h4', 'cap who-h', t('ui.book.where')),
      ...targets(s).map(id => {
        const key = REGION_KEYS[id - 1];
        const { danger } = REGIONS[key];
        return button(
          [
            icon(key),
            h(
              'span',
              'grow who-region',
              t('region.' + key),
              h('span', 'dim', t('ui.book.risk', { n: Math.round(PEOPLE.hurt[danger] * 100) })),
            ),
          ],
          () => {
            sending = false;
            send({ type: 'job', person: p.id, job: 'scavenge', region: id });
            redraw();
          },
          {
            kind: 'paper',
            key: 'region-' + id,
            at: { 'aria-pressed': p.job === 'scavenge' && p.region === id ? 'true' : 'false' },
          },
        );
      }),
    );

  /** One line on what is going on with somebody right now. */
  const status = (p: Person): string[] => {
    const out = [t('people.state.' + p.state)];
    if (p.bite >= 2) out.push(t(p.bite === 3 ? 'people.backRoom' : 'people.ill'));
    if (p.hurt) out.push(t('people.hurt'));
    if (p.job === 'scavenge' && p.region > 0) out.push(t('region.' + REGION_KEYS[p.region - 1]));
    return out;
  };

  const whyNot = (p: Person): string => {
    if (p.state === 'away') return 'people.why.away';
    if (p.bite === 3) return 'people.why.backRoom';
    if (p.hurt) return 'people.why.hurt';
    return p.state === 'base' && p.job === 'scavenge' && s.t > LABOUR.leaveBefore ? 'people.why.late' : '';
  };

  const sheet = (p: Person): HTMLElement => {
    const why = whyNot(p);
    const mood = moodOf(p);
    const came = wishLine(s, p);
    return h(
      'div',
      'who-sheet',
      h(
        'div',
        'who-top',
        photo(p.who),
        h(
          'div',
          'grow',
          h('h3', 'who-name', fullName(p)),
          h('p', 'who-role', t('role.' + p.role), h('span', 'dim', status(p).join(', '))),
          h(
            'p',
            'who-mood',
            h(
              'span',
              { class: 'mood', css: { '--v': String(p.morale / 100) }, at: { 'aria-hidden': 'true' } },
              h('i', { css: { '--at': String(MORALE.leaveBelow / 100) } }),
            ),
            t('people.mood.' + mood),
          ),
        ),
      ),
      p.state !== 'follow' && p.state !== 'carried' && h('h4', 'cap who-h', t('ui.book.jobs')),
      p.state !== 'follow' && p.state !== 'carried' && jobs(p),
      sending ? where(p) : h('p', 'dim', t(`job.${p.job}.d`)),
      why !== '' && h('p', 'why', sign('warn'), ' ', t(why)),
      h('p', {}, whoText(p.who, 'past')),
      fact('ui.book.fear', whoText(p.who, 'fear')),
      fact('ui.book.wish', whoText(p.who, 'wish')),
      came !== '' && h('p', 'who-fact', sign('check'), ' ', came),
      hasText(`role.${p.role}.d`) && h('p', 'dim', t(`role.${p.role}.d`)),
      p.state === 'base' && farewell(p),
    );
  };

  const farewell = (p: Person): HTMLElement => {
    const name = whoText(p.who, 'name');
    if (!asking)
      return button(
        t('ui.book.send'),
        () => {
          asking = true;
          redraw();
        },
        { kind: 'plain', key: 'send', class: 'book-link' },
      );
    return h(
      'div',
      'who-ask',
      h('p', {}, t('ui.book.sendSure', { name })),
      h(
        'div',
        'row wrap',
        button(
          t('ui.book.sendYes'),
          () => {
            asking = false;
            send({ type: 'dismiss', person: p.id });
            redraw();
          },
          { kind: 'red', key: 'sendYes' },
        ),
        button(
          t('ui.no'),
          () => {
            asking = false;
            redraw();
          },
          { kind: 'paper', key: 'send' },
        ),
      ),
    );
  };

  const draw = (): HTMLElement => {
    const all = list();
    const now = all.find(p => p.id === chosen) ?? all[0];
    if (now) chosen = now.id;
    const { wall } = s.base;
    return h(
      'div',
      'leafs',
      now
        ? h(
            'div',
            'who',
            h(
              'div',
              { class: 'who-list', at: { role: 'group', 'aria-label': t('ui.book.people') } },
              ...all.map(row),
            ),
            sheet(now),
          )
        : h('p', 'book-empty', t('ui.book.alone')),
      wall.length > 0 &&
        h(
          'section',
          'book-part',
          h('h3', 'cap', t('ui.book.wall')),
          ...wall.map(w =>
            h(
              'p',
              'wall-name',
              t('ui.book.wallLine', { name: whoText(w.who, 'name') || t('role.' + w.role), n: w.day }),
            ),
          ),
        ),
    );
  };
  return {
    draw,
    sign: () =>
      [
        s.day,
        s.t > LABOUR.leaveBefore,
        ...list().map(p =>
          [p.id, p.state, p.job, p.region, p.hurt, p.bite, Math.round(p.morale / 4), known(s, p, 'wish')].join('.'),
        ),
        s.base.wall.length,
      ].join(),
  };
}
