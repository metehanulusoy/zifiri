import { en } from './en.ts';
import { tr, type TextKey } from './tr.ts';

export type Lang = 'tr' | 'en';
export type TextArgs = Record<string, string | number>;

const LANGS: Record<Lang, Record<string, string>> = { tr, en };
let lang: Lang = 'tr';

export function setLang(l: Lang): void {
  lang = l;
  if (typeof document !== 'undefined') document.documentElement.lang = l;
}

export function getLang(): Lang {
  return lang;
}

/**
 * Text for a key. `{name}` is replaced by args.name; a value that is itself a key, written as
 * "@item.wood", is translated first. An unknown key comes back as it is, so it is easy to spot.
 */
export function t(key: TextKey | (string & {}), args?: TextArgs): string {
  const raw = LANGS[lang][key] ?? LANGS.en[key] ?? key;
  if (!args) return raw;
  return raw.replace(/\{(\w+)\}/g, (all, name: string) => {
    const v = args[name];
    if (v === undefined) return all;
    return typeof v === 'string' && v.startsWith('@') ? t(v.slice(1)) : String(v);
  });
}

export function hasText(key: string): boolean {
  return key in LANGS[lang];
}

/** The hint as it is true for these hands: under thumbs, or for somebody who keeps the key down while working. */
export function hintKey(tip: string, touch: boolean, holds: boolean): string {
  const own = [holds && tip + '.hold', touch && tip + '.touch'];
  return own.find(key => key && hasText(key)) || tip;
}

/** Capitals that respect the Turkish dotted and dotless i. */
export function upper(text: string): string {
  return text.toLocaleUpperCase(lang);
}
