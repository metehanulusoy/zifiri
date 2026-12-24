import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en.ts';
import { tr } from '../../src/i18n/tr.ts';

/** Every source file that may name a text, without the texts themselves. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'i18n' ? [] : sources(path);
    return name.endsWith('.ts') ? [path] : [];
  });
}

const FAMILIES = [...new Set(Object.keys(tr).map(k => k.split('.')[0]))].join('|');
const KEY = new RegExp(`['"\`]((?:${FAMILIES})\\.[A-Za-z0-9_]+(?:\\.[A-Za-z0-9_]+)*)['"\`]`, 'g');
const holes = (text: string): string[] => (text.match(/\{(\w+)\}/g) ?? []).sort();

describe('texts', () => {
  it('has every key that the code names', () => {
    const missing: string[] = [];
    for (const path of sources('src'))
      for (const m of readFileSync(path, 'utf8').matchAll(KEY)) if (!(m[1] in tr)) missing.push(`${path}: ${m[1]}`);
    expect(missing).toEqual([]);
  });

  it('has the same keys and the same places to fill in both languages', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(tr).sort());
    const wrong = Object.keys(tr).filter(
      k => holes(tr[k as keyof typeof tr]).join() !== holes(en[k as keyof typeof en]).join(),
    );
    expect(wrong).toEqual([]);
  });

  it('leaves nothing empty', () => {
    for (const table of [tr, en]) for (const [k, v] of Object.entries(table)) expect(v.trim(), k).not.toBe('');
  });
});
