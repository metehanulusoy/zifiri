/**
 * Puts the written lines together, section by section, from a seed. Chance decides order, ornaments and
 * who plays, never a pitch, and nothing is played twice in a row.
 */
import { Rng } from '../core/rng.ts';
import {
  drumBar,
  FOURTH,
  lay,
  LEVEL,
  picking,
  type Hit,
  type Note,
  type Phrase,
  type Section,
  type Tool,
} from './score.ts';
import {
  BAR,
  CLOSERS,
  CRIES,
  DAWN_A,
  DAWN_B,
  DAWN_C,
  DRUM_FILL,
  DRUM_PEAK,
  DRUM_TENSE,
  HEADS,
  HICAZ,
  HOME,
  MOVERS,
  MUTTER,
  OPENERS,
  pitch,
  read,
  TAILS,
  THEME,
  THEME_B,
  USSAK,
  type Beat,
} from './tunes.ts';

export type Layer = 'calm' | 'tense' | 'peak' | 'dawn' | 'menu';

export class Composer {
  private readonly r: Record<Layer, Rng>;
  private readonly last = new Map<string, number>();

  constructor(seed: number) {
    const of = (k: Layer): Rng => new Rng(seed, `music:${k}`);
    this.r = { calm: of('calm'), tense: of('tense'), peak: of('peak'), dawn: of('dawn'), menu: of('menu') };
  }

  /** One of the list, but not the one from last time. */
  private other<T>(rng: Rng, key: string, list: readonly T[]): T {
    const was = this.last.get(key) ?? -1;
    let k = rng.int(was < 0 ? list.length : list.length - 1);
    if (was >= 0 && k >= was) k++;
    this.last.set(key, k);
    return list[k];
  }

  /** Free time: a question, a breath, an answer, then a long silence. */
  calm(dark: boolean): Section {
    const rng = this.r.calm;
    const head = this.other(rng, 'head', HEADS);
    const line: Beat[] = [...head, [null, rng.range(0.9, 1.5)], ...this.other(rng, 'tail', TAILS)];
    const roll = rng.float();
    const tool: Tool = dark || roll < 0.3 ? 'lute' : roll < 0.42 ? 'reed' : 'fiddle';
    const notes: Note[] = [];
    let t = 0.05;
    let from: number | undefined;
    for (const [step, len] of line) {
      const dur = len * rng.range(0.95, 1.05);
      if (step === null) from = undefined;
      else {
        const hz = pitch(USSAK, step);
        const long = len > 0.8;
        notes.push({
          t,
          dur,
          hz,
          amp: 0.5 + 0.024 * step,
          from: from ?? hz * 0.94,
          second: len > 1.2 ? FOURTH : undefined,
          grace: long && from ? pitch(USSAK, step + 1) : undefined,
          attack: 0.07,
        });
        // The lute cannot hold a note, so the low home string answers under it.
        if (tool === 'lute' && long) notes.push({ t: t + 0.42, dur: 2, hz: HOME, amp: 0.3 });
        from = hz;
      }
      t += dur;
    }
    const loud = LEVEL.calm - (tool === 'reed' ? 3 : 0);
    return { len: t, phrases: [{ tool, len: t, loud, notes }], hits: [], rest: rng.range(16, 40) };
  }

  /** Four bars of waiting. Often there is only the drum, sometimes not even that. */
  tense(round: number): Section {
    const rng = this.r.tense;
    const phrases: Phrase[] = [];
    if (round % 4 !== 3) phrases.push(this.mutter('tense', rng.chance(0.5) ? [0, 2] : [1, 2]));
    if (round > 0 && rng.chance(0.34)) {
      const cry: Note[] = [];
      lay(cry, read(this.other(rng, 'cry', CRIES)), 2 * BAR, BAR / 7, HICAZ, HOME * 2, {
        amp: 0.45,
        hold: 0.98,
        attack: 0.22,
        slide: true,
      });
      phrases.push({ tool: 'fiddle', len: 4 * BAR, loud: LEVEL.cry, notes: cry });
    }
    const hits: Hit[] = [];
    if (round % 6 !== 5) for (let bar = 0; bar < 4; bar++) drumBar(hits, rng, rng.pick(DRUM_TENSE), bar, 0.75);
    return { len: 4 * BAR, phrases, hits, rest: 0 };
  }

  /** A low string that says the same thing over and over, like a thought. */
  private mutter(layer: 'tense' | 'peak', bars: readonly number[]): Phrase {
    const notes: Note[] = [];
    for (const bar of bars) {
      const line = read(this.other(this.r[layer], `mutter:${layer}`, MUTTER));
      lay(notes, line, bar * BAR, BAR / 7, HICAZ, HOME, { amp: 0.6, hold: 0.8, second: 2, attack: 0.03 });
    }
    return { tool: 'fiddle', len: 4 * BAR, loud: LEVEL.low + (layer === 'peak' ? 4 : 0), notes };
  }

  /** Four bars of running: a question, a way, the question with a turn, and home. */
  peak(round: number, heat: number): Section {
    const rng = this.r.peak;
    const hits: Hit[] = [];
    for (let bar = 0; bar < 3; bar++) drumBar(hits, rng, this.other(rng, 'drum', DRUM_PEAK), bar, 0.9);
    drumBar(hits, rng, this.other(rng, 'fill', DRUM_FILL), 3, 0.9);
    // A long night: after six rounds the high string rests for two, and so do the ears.
    if (round % 8 > 5)
      return { len: 4 * BAR, phrases: [this.mutter('peak', [0, 1, 2, 3]), this.strum()], hits, rest: 0 };
    const open = this.other(rng, 'open', OPENERS);
    const bars = [
      open,
      this.other(rng, 'move', MOVERS),
      rng.chance(0.45) ? this.other(rng, 'move', MOVERS) : open,
      this.other(rng, 'close', CLOSERS),
    ];
    // Every fourth section the fiddle takes a breath and leaves two bars to the drums.
    const from = round % 4 === 3 ? 2 : 0;
    const lead: Note[] = [];
    lay(lead, read(bars.slice(from).join(' ')), from * BAR, BAR / 14, HICAZ, HOME * 2, {
      amp: 0.56,
      hold: 0.93,
      second: FOURTH,
      attack: 0.012,
      pulse: true,
      slide: true,
      grace: rng.range(0.2, 0.5),
      rng,
    });
    const phrases: Phrase[] = [{ tool: 'fiddle', len: 4 * BAR, loud: LEVEL.lead, notes: lead }];
    if (heat > 1 || round % 2 === 1) phrases.push(this.strum());
    if (heat > 2 && from === 0) {
      const notes = lead.map(n => ({ t: n.t, dur: n.dur, hz: n.hz, amp: n.amp, grace: n.grace }));
      phrases.push({ tool: 'reed', len: 4 * BAR, loud: LEVEL.lead - 5, notes });
    }
    return { len: 4 * BAR, phrases, hits, rest: 0 };
  }

  /** The pick runs along under the fiddle. */
  private strum(): Phrase {
    const notes: Note[] = [];
    for (let i = 0; i < 4 * 14; i++) {
      const c = '1.8.5.1.8.5.8.'[i % 14];
      if (c !== '.')
        notes.push({ t: (i / 14) * BAR, dur: 0.4, hz: pitch(HICAZ, Number(c), HOME / 2), amp: i % 7 ? 0.5 : 0.8 });
    }
    return { tool: 'lute', len: 4 * BAR, loud: LEVEL.drive, notes };
  }

  /** Half a minute of morning, no two mornings quite the same. */
  dawn(night: number): Section {
    const rng = this.r.dawn;
    const unit = 0.375;
    const bar = 5 * unit;
    const len = 16 * bar;
    const line = read([DAWN_A, DAWN_B[night % DAWN_B.length], DAWN_C].join(' '));
    const tune: Note[] = [{ t: 0, dur: len - 1.2, hz: HOME, amp: 0.34 }];
    lay(tune, line, 0, unit, USSAK, HOME * 2, { amp: 0.6, hold: 1, grace: 0, end: len - 0.9 });
    const under: Note[] = [];
    lay(under, line, 0, unit, USSAK, HOME, {
      amp: 0.5,
      hold: 0.95,
      second: 4 / 3,
      attack: 0.05,
      slide: true,
      end: len - 0.9,
    });
    const answer = under.filter(n => (n.t >= 4 * bar && n.t < 8 * bar) || n.t >= 12 * bar);
    const hits: Hit[] = [];
    for (let b = 0; b < 16; b++) {
      hits.push({ t: b * bar, heavy: true, amp: b < 4 ? 0.55 : 0.85 });
      hits.push({ t: (b + 0.4) * bar + rng.range(0, 0.008), heavy: false, amp: 0.5 });
      if (b % 2 === 1) hits.push({ t: (b + 0.8) * bar, heavy: false, amp: 0.32 });
    }
    return {
      len,
      phrases: [
        { tool: 'reed', len, loud: LEVEL.dawn, notes: tune },
        { tool: 'fiddle', len, loud: LEVEL.dawn - 5, notes: answer },
      ],
      hits,
      // Sung once. After that the birds have the morning.
      rest: 24,
    };
  }

  /** The theme. Each round brings another voice, then the room is quiet for a while. */
  menu(round: number): Section {
    const rng = this.r.menu;
    const bar = 4;
    const from = round === 0 ? 2 : 0;
    const bars = 8 + from;
    const lead: Note[] = [];
    lay(lead, read(round % 3 === 1 ? THEME_B : THEME), from * bar, bar / 7, USSAK, HOME * 2, {
      amp: 0.5,
      hold: 0.98,
      attack: 0.09,
      slide: true,
      grace: 0.5,
      rng,
    });
    const tool: Tool = round % 3 === 2 ? 'reed' : 'fiddle';
    const len = bars * bar;
    const hits = round % 3 === 0 ? [] : [0, 2, 4, 6].map(b => ({ t: b * bar, heavy: true, amp: 0.7 }));
    return {
      len,
      phrases: [
        { tool, len, loud: LEVEL.theme - (tool === 'reed' ? 3 : 0), notes: lead },
        { tool: 'lute', len, loud: LEVEL.pick, notes: picking(rng, bars, bar) },
      ],
      hits,
      rest: rng.range(9, 16),
    };
  }
}
