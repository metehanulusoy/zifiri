import { describe, expect, it } from 'vitest';
import { bakeOrder, bakeTake } from '../../src/audio/bake.ts';
import { def, SOUND_IDS } from '../../src/audio/bank.ts';
import { Composer, type Layer } from '../../src/audio/compose.ts';
import { db } from '../../src/audio/dsp.ts';
import { loudness } from '../../src/audio/loud.ts';
import { MoodKeeper, type Signals } from '../../src/audio/mood.ts';
import { perform } from '../../src/audio/perform.ts';
import { SONG } from '../../src/audio/scene.ts';
import type { Section } from '../../src/audio/score.ts';
import { ending, sting, STINGS } from '../../src/audio/stings.ts';
import { BAR } from '../../src/audio/tunes.ts';
import { Work } from '../../src/audio/work.ts';

describe('mood', () => {
  const calm: Signals = { tension: 0, phase: 0, night: false, warned: false, running: false, calm: false };
  const run = (m: MoodKeeper, s: Partial<Signals>, seconds: number): string => {
    for (let t = 0; t < seconds; t += 0.25) m.step({ ...calm, ...s }, 0.25);
    return m.now;
  };

  it('follows the tension, and does not flutter', () => {
    const m = new MoodKeeper();
    expect(run(m, {}, 5)).toBe('calm');
    expect(run(m, { tension: 40 }, 1)).toBe('tense');
    expect(run(m, { tension: 25 }, 60)).toBe('tense');
    expect(run(m, { tension: 10 }, 5)).toBe('tense');
    expect(run(m, { tension: 10 }, 6)).toBe('calm');
    expect(run(m, { tension: 75 }, 0.25)).toBe('peak');
    expect(run(m, { tension: 10 }, 4)).toBe('peak');
    expect(run(m, { tension: 10 }, 5)).toBe('calm');
  });

  it('knows the night, its waves and the morning', () => {
    const m = new MoodKeeper();
    expect(run(m, { night: true }, 1)).toBe('tense');
    expect(run(m, { night: true, warned: true, running: true }, 1)).toBe('peak');
    expect(run(m, { night: true, warned: true }, 9)).toBe('tense');
    expect(run(m, { night: true, calm: true }, 11)).toBe('calm');
    m.dawn(10);
    expect(run(m, {}, 9)).toBe('dawn');
    expect(run(m, {}, 2)).toBe('calm');
  });
});

describe('music', () => {
  const LAYERS: readonly Layer[] = ['calm', 'tense', 'peak', 'dawn', 'menu'];
  const write = (seed: number, layer: Layer, rounds: number): Section[] => {
    const c = new Composer(seed);
    return Array.from({ length: rounds }, (_, k) => {
      if (layer === 'calm') return c.calm(false);
      if (layer === 'peak') return c.peak(k, 2);
      return c[layer](k);
    });
  };
  const tune = (s: Section): string =>
    s.phrases.map(p => p.tool + p.notes.map(n => n.hz.toFixed(1)).join(' ')).join('|');

  it('comes from the seed', () => {
    for (const layer of LAYERS) {
      expect(write(5, layer, 6)).toEqual(write(5, layer, 6));
      expect(write(5, layer, 6)).not.toEqual(write(6, layer, 6));
    }
  });

  it('does not play the same thing twice in a row', () => {
    for (const layer of ['calm', 'peak'] as const) {
      const all = write(3, layer, 24).map(tune);
      for (let i = 1; i < all.length; i++) expect(all[i]).not.toBe(all[i - 1]);
      expect(new Set(all).size).toBeGreaterThan(12);
    }
  });

  it('keeps whole bars where the drum leads, and leaves silence where it is calm', () => {
    for (const s of [...write(1, 'tense', 12), ...write(1, 'peak', 12)]) expect(s.len % BAR).toBe(0);
    for (const s of write(1, 'calm', 20)) expect(s.rest).toBeGreaterThanOrEqual(16);
    for (const s of write(1, 'menu', 6)) expect(s.rest).toBeGreaterThanOrEqual(9);
    // The morning song comes to its end, and does not begin again before the day takes over.
    for (const s of write(1, 'dawn', 3)) {
      expect(s.len).toBeLessThan(SONG - 2);
      expect(s.len + s.rest).toBeGreaterThan(SONG);
    }
  });

  it('always has a tune, except while waiting for the dead', () => {
    for (const l of ['calm', 'peak', 'dawn', 'menu'] as const)
      for (const s of write(4, l, 12)) expect(s.phrases.length, l).toBeGreaterThan(0);
    // The waiting is allowed to be nothing but a drum, and now and then less than that.
    const wait = write(4, 'tense', 24);
    expect(wait.some(s => s.phrases.length === 0 && s.hits.length > 0)).toBe(true);
    expect(wait.filter(s => s.phrases.length > 0).length).toBeGreaterThan(12);
  });

  it('stays in range of the instruments and inside its section', () => {
    const all = [...LAYERS.flatMap(l => write(9, l, 12)), ...STINGS.map(sting), ...[0, 1, 2, 3].map(ending)];
    for (const s of all) {
      for (const h of s.hits) expect(h.t >= 0 && h.t < s.len + 0.02).toBe(true);
      for (const p of s.phrases)
        for (const n of p.notes) {
          expect(n.hz).toBeGreaterThan(50);
          expect(n.hz).toBeLessThan(1800);
          expect(n.t).toBeGreaterThanOrEqual(0);
          expect(n.t).toBeLessThan(p.len);
          expect(n.dur).toBeGreaterThan(0);
        }
    }
  });

  it('is rendered cleanly and as loud as the score says', () => {
    for (const s of [write(2, 'peak', 1)[0], write(2, 'calm', 1)[0], sting('won')])
      for (const p of s.phrases) {
        const { pcm, gain } = perform(p, 1);
        expect(pcm.every(Number.isFinite)).toBe(true);
        expect(loudness(pcm, 24000) + 20 * Math.log10(gain)).toBeCloseTo(p.loud, 1);
      }
  });
});

describe('bank', () => {
  it('bakes every sound clean, and as loud as the table says', () => {
    for (const id of SOUND_IDS) {
      const { pcm, sr, gain } = bakeTake(id, 0);
      const d = def(id);
      let peak = 0;
      let sum = 0;
      for (const v of pcm) {
        peak = Math.max(peak, Math.abs(v));
        sum += v;
      }
      expect(Number.isFinite(sum), id).toBe(true);
      expect(peak, id).toBeLessThanOrEqual(db(-1) + 1e-4);
      expect(Math.abs(sum / pcm.length), id).toBeLessThan(0.004);
      expect(loudness(pcm, sr, d.loop) + 20 * Math.log10(gain), id).toBeCloseTo(d.loud, 1);
      if (!d.loop) expect(Math.abs(pcm[pcm.length - 1]), id).toBeLessThan(0.002);
    }
  });

  it('makes one take of everything before the second ones of a group', () => {
    const order = bakeOrder();
    expect(new Set(order.map(j => j.id)).size).toBe(SOUND_IDS.length);
    const first = order.filter(j => def(j.id).group === 0);
    const second = first.findIndex(j => j.take === 1);
    expect(first.slice(0, second).every(j => j.take === 0)).toBe(true);
    expect(first.slice(second).some(j => j.take === 0)).toBe(false);
  });
});

describe('work', () => {
  it('answers the music before the long list of sounds goes on', () => {
    const w = new Work();
    w.add({ kind: 'bank', most: 1 });
    expect(w.step()?.kind).toBe('take');
    w.add({ kind: 'hits', n: 7, hits: [{ t: 0, heavy: true, amp: 1 }], len: 0.5, seed: 1 });
    const answer = w.step();
    expect(answer).toMatchObject({ kind: 'part', n: 7 });
    expect(w.step()?.kind).toBe('take');
    expect(w.left).toBe(SOUND_IDS.length - 2);
  });
});
