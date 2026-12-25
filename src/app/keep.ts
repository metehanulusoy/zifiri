import { ACTIONS, defaultSettings, type ActionId, type Settings } from './settings.ts';

const KEY = 'zifiri:settings';

const inside = (v: unknown, lo: number, hi: number, or: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;
const oneOf = <T>(v: unknown, list: readonly T[], or: T): T => (list.includes(v as T) ? (v as T) : or);

/** Takes what is usable from stored settings and fills the rest with defaults. Never trusts the text. */
export function readSettings(text: string | null, base: Settings): Settings {
  let raw: Record<string, unknown> = {};
  try {
    const v: unknown = JSON.parse(text ?? '{}');
    if (typeof v === 'object' && v !== null) raw = v as Record<string, unknown>;
  } catch {
    // Damaged text counts as none.
  }
  const out = { ...base };
  out.lang = oneOf(raw.lang, ['tr', 'en'] as const, base.lang);
  out.textSize = oneOf(raw.textSize, [0, 1, 2] as const, base.textSize);
  out.aimAssist = oneOf(raw.aimAssist, [0, 1, 2] as const, base.aimAssist);
  out.quality = oneOf(raw.quality, ['auto', 'high', 'medium', 'low'] as const, base.quality);
  // The first version only knew yes and no.
  out.subtitles =
    raw.subtitles === false ? 'off' : oneOf(raw.subtitles, ['off', 'danger', 'all'] as const, base.subtitles);
  out.autoSwitch = oneOf(raw.autoSwitch, ['easy', 'on', 'off'] as const, base.autoSwitch);
  out.nightLight = oneOf(raw.nightLight, [0, 1, 2, 3] as const, base.nightLight);
  out.speed = inside(raw.speed, 0.7, 1, base.speed);
  out.touchSize = inside(raw.touchSize, 0.8, 1.5, base.touchSize);
  const vol = (typeof raw.volume === 'object' && raw.volume !== null ? raw.volume : {}) as Record<string, unknown>;
  out.volume = {
    master: inside(vol.master, 0, 1, base.volume.master),
    effects: inside(vol.effects, 0, 1, base.volume.effects),
    music: inside(vol.music, 0, 1, base.volume.music),
    ui: inside(vol.ui, 0, 1, base.volume.ui),
  };
  for (const k of Object.keys(base) as (keyof Settings)[])
    if (typeof base[k] === 'boolean' && typeof raw[k] === 'boolean') Object.assign(out, { [k]: raw[k] });
  out.keys = lists(raw.keys, base.keys, v => typeof v === 'string' && v.length < 32);
  out.pad = lists(raw.pad, base.pad, v => typeof v === 'number' && v >= 0 && v < 32);
  return out;
}

function lists<T extends Partial<Record<ActionId, unknown[]>>>(
  raw: unknown,
  base: T,
  ok: (v: unknown) => boolean,
): T {
  const out = structuredClone(base);
  if (typeof raw !== 'object' || raw === null) return out;
  for (const a of ACTIONS) {
    const v = (raw as Record<string, unknown>)[a];
    if (Array.isArray(v) && v.length <= 4 && v.every(ok)) Object.assign(out, { [a]: v });
  }
  // An action that is younger than the stored text takes its key. Whoever had it keeps his other keys, or gets those
  // of his default that nobody uses: no key does two things that the player has not asked for.
  const free = (k: unknown): boolean => ACTIONS.every(a => !out[a]?.includes(k));
  for (const a of ACTIONS) {
    const young = a in raw ? undefined : out[a];
    if (!young) continue;
    // The button for the bandage was free before: whoever has something there has chosen it himself.
    if (a === 'bandage' && ACTIONS.some(b => b in raw && out[b]?.some(k => young.includes(k)))) {
      Object.assign(out, { [a]: [] });
      continue;
    }
    for (const b of ACTIONS) {
      const had = b in raw ? out[b] : undefined;
      if (!had?.some(k => young.includes(k))) continue;
      const left = had.filter(k => !young.includes(k));
      Object.assign(out, { [b]: left.length > 0 ? left : (base[b] ?? []).filter(free) });
    }
  }
  return out;
}

export function loadSettings(): Settings {
  const lang = navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(pointer: coarse)').matches;
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    // Storage is closed: play with the defaults.
  }
  return readSettings(text, defaultSettings(lang, calm, small));
}

export function keepSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Without storage the settings last as long as the page.
  }
}
