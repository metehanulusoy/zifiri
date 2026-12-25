import { describe, expect, it } from 'vitest';
import { readSettings } from '../../src/app/keep.ts';
import { ACTIONS, defaultSettings, type ActionId, type Settings } from '../../src/app/settings.ts';

const base = defaultSettings('tr');

/** What the first published version kept: captions were a switch, and Q opened the fuse box. */
function old(keys: Partial<Record<ActionId, string[]>> = {}, more: object = {}): Settings {
  const { master: _, ...known } = base.keys;
  const { master: __, ...pad } = base.pad;
  const kept = {
    ...base,
    subtitles: true,
    keys: { ...known, switches: ['KeyQ'], ...keys },
    pad: { ...pad, switches: [13] },
    ...more,
  };
  return readSettings(JSON.stringify(kept), base);
}

/** Keys that do more than one thing. */
const double = ({ keys }: Settings): string[] => {
  const all = ACTIONS.flatMap(a => keys[a]);
  return all.filter((k, i) => all.indexOf(k) !== i);
};

describe('settings of the first version', () => {
  it('leave captions off for whoever had switched them off', () => {
    expect(old({}, { subtitles: false }).subtitles).toBe('off');
    expect(old().subtitles).toBe(base.subtitles);
  });

  it('give the master switch its key and the fuse box a new one', () => {
    const now = old();
    expect(now.keys).toEqual(base.keys);
    expect(now.pad.master).toEqual(base.pad.master);
    expect(now.pad.switches ?? []).toEqual([]);
  });

  it('leave a key the player has chosen alone, even when the fuse box wants it', () => {
    const now = old({ bandage: ['KeyV'] });
    expect(now.keys.bandage).toEqual(['KeyV']);
    expect(now.keys.master).toEqual(['KeyQ']);
    expect(now.keys.switches).toEqual([]);
    expect(double(now)).toEqual([]);
  });

  it('give the bandage its button on the pad, unless the player has put something else there', () => {
    const { bandage: _, ...pad } = base.pad;
    expect(old({}, { pad }).pad.bandage).toEqual([11]);
    const own = old({}, { pad: { ...pad, build: [11] } });
    expect([own.pad.build, own.pad.bandage]).toEqual([[11], []]);
  });

  it('take away only the key that is needed', () => {
    const now = old({ switches: ['KeyT'], bag: ['KeyQ', 'KeyI'] });
    expect(now.keys.bag).toEqual(['KeyI']);
    expect(now.keys.switches).toEqual(['KeyT']);
    expect(double(now)).toEqual([]);
  });
});
