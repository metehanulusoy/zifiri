import { getLang, t } from '../i18n/index.ts';

const locale = (): string => (getLang() === 'tr' ? 'tr-TR' : 'en-GB');

/** 1,5 in Turkish, 1.5 in English. */
export function num(v: number, digits = 0): string {
  return v.toLocaleString(locale(), { minimumFractionDigits: 0, maximumFractionDigits: digits });
}

/** Turkish writes the sign in front of the number. */
export function percent(share: number): string {
  const n = Math.round(share * 100);
  return getLang() === 'tr' ? `%${n}` : `${n}%`;
}

export function playTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return m < 60 ? t('ui.time.m', { m }) : t('ui.time.hm', { h: Math.floor(m / 60), m: m % 60 });
}

/** Day and hour a game was saved, as somebody would write it on the back of a photo. */
export function savedAt(ms: number): string {
  return new Date(ms).toLocaleString(locale(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** The seed as players pass it on: up to eight letters and digits. */
export function seedText(seed: number): string {
  return (seed >>> 0).toString(36).toUpperCase();
}

/** Takes a typed seed. Words are welcome, so anything that is not a seed number becomes one. */
export function parseSeed(text: string): number | null {
  const s = text.trim();
  if (s === '') return null;
  if (/^[0-9a-z]{1,7}$/i.test(s)) {
    const n = Number.parseInt(s, 36);
    if (n <= 0xffffffff) return n >>> 0;
  }
  let h = 0x811c9dc5;
  for (const ch of s.toLocaleLowerCase('tr')) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193);
  return h >>> 0;
}

/** Digits, or the gaps where one is still missing, stay on one line. */
export const together = (text: string): string => text.replace(/([\d_]) (?=[\d_])/g, '$1\u00a0');
