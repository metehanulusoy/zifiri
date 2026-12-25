import { describe, expect, it } from 'vitest';
import { readSettings } from '../../src/app/keep.ts';
import { defaultSettings } from '../../src/app/settings.ts';

const base = defaultSettings('tr');
const read = (raw: unknown): ReturnType<typeof readSettings> => readSettings(JSON.stringify(raw), base);

describe('settings', () => {
  it('come back as they were stored', () => {
    const mine = { ...base, lang: 'en' as const, subtitles: 'all' as const, speed: 0.8, blood: !base.blood };
    mine.keys = { ...base.keys, interact: ['KeyF'], light: ['KeyE'] };
    expect(read(mine)).toEqual(mine);
  });

  it('never trust the stored text', () => {
    for (const text of [null, '', '{', '[]', '7', 'null', '{"keys":7,"volume":"loud","speed":"fast"}'])
      expect(readSettings(text, base)).toEqual(base);
    const odd = read({ speed: 99, touchSize: -3, volume: { master: 4 }, subtitles: 'some', keys: { bag: [1, 2] } });
    expect(odd).toEqual({ ...base, speed: 1, touchSize: 0.8, volume: { ...base.volume, master: 1 } });
  });

  it('from an older version leave no key with two meanings', () => {
    // Before there was a master switch, Q opened the fuse box.
    const keys: Partial<typeof base.keys> = { ...base.keys, switches: ['KeyQ'], bag: ['KeyG'] };
    delete keys.master;
    const pad: Partial<typeof base.pad> = { ...base.pad, switches: [13] };
    delete pad.master;
    const now = read({ ...base, keys, pad, subtitles: true });
    expect(now.keys.master).toEqual(base.keys.master);
    expect(now.keys.switches).toEqual(base.keys.switches);
    expect(now.keys.bag).toEqual(['KeyG']);
    expect(now.pad.master).toEqual(base.pad.master);
    expect(now.pad.switches ?? []).toEqual(base.pad.switches ?? []);
    expect(now.subtitles).toBe('danger');
  });

  it('from an older version ask nobody to hold the key while he works', () => {
    // Everybody had the old switch stored, off as it came, and off meant holding.
    const { holdWork: _, ...old } = base;
    expect(read({ ...old, toggleHold: false })).toEqual(base);
    expect(read({ ...base, holdWork: true }).holdWork).toBe(true);
  });
});
