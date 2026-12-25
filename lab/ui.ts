/**
 * Every screen of the interface without the game around it: open lab/ui.html#bag, #map, #menu and so on.
 * Query: lang=en, size=0..2, plain, calm, left, empty (no saves), scene=picture address, live (the game runs),
 * hud (the real display instead of the picture).
 */
import type { App, Input, SaveInfo, SaveStore } from '../src/app/contracts.ts';
import { defaultSettings, type ActionId } from '../src/app/settings.ts';
import { step, SYSTEMS } from '../src/sim/index.ts';
import type { Command } from '../src/sim/input.ts';
import type { Sim } from '../src/sim/sim.ts';
import { Interface } from '../src/ui/index.ts';
import { keyName } from '../src/ui/keys.ts';
import type { ScreenId } from '../src/ui/types.ts';
import { fillTexts } from './ui-texts.ts';
import { labSim, ready } from './ui-state.ts';

const q = new URLSearchParams(location.search);
fillTexts();
await ready;

const settings = defaultSettings(q.get('lang') === 'en' ? 'en' : 'tr', q.has('calm'));
settings.textSize = Number(q.get('size') ?? 0) as 0 | 1 | 2;
settings.plainFont = q.has('plain');
settings.leftHanded = q.has('left');

const scene = document.querySelector<HTMLImageElement>('#scene')!;
if (q.get('scene')) scene.src = q.get('scene')!;

const info = (slot: number, day: number, mode: string, hours: number, more: Partial<SaveInfo> = {}): SaveInfo => ({
  slot,
  mode,
  place: 'station',
  difficulty: 'normal',
  oneLife: false,
  day,
  at: Date.now() - hours * 3600_000,
  playSeconds: day * 1140,
  seed: 48151623 * (slot + 1),
  picture: scene.src,
  ...more,
});
const saved: (SaveInfo | null)[] = q.has('empty')
  ? [null, null, null]
  : [info(0, 4, 'story', 2), info(1, 17, 'endless', 90, { oneLife: true, difficulty: 'hard' }), null];

const saves: SaveStore = {
  available: !q.has('nostore'),
  list: () => Promise.resolve([...saved]),
  write: () => Promise.resolve(true),
  read: () => Promise.resolve(null),
  remove: slot => Promise.resolve(void (saved[slot] = null)),
  exportFile: () => Promise.resolve(new Blob(['{}'], { type: 'application/json' })),
  importFile: () => Promise.resolve('damaged'),
};

const log: Command[] = [];
let sim: Sim | null = null;
let paused = false;
let placing: App['placing'] = null;

const app: App = {
  settings,
  saves,
  get sim() {
    return sim;
  },
  slot: 0,
  get paused() {
    return paused;
  },
  get placing() {
    return placing;
  },
  send(cmd) {
    log.push(cmd);
    console.log('send', JSON.stringify(cmd));
    if (sim) sim.input.cmds.push(cmd);
  },
  start: () => Promise.resolve(void (sim = labSim('bag'))),
  resume: () => Promise.resolve(true),
  goOn: () => Promise.resolve(),
  saveNow: () => Promise.resolve(true),
  toMenu() {
    sim = null;
  },
  setPaused(on) {
    paused = on;
  },
  startPlacing(kind) {
    placing = kind && { kind, rot: 0 };
  },
  settingsChanged() {
    ui.settingsChanged();
  },
  snapshot(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    if (scene.naturalWidth > 0) ctx.drawImage(scene, 0, 0, w, h);
    return c;
  },
};

const input: Input = {
  sample() {},
  takeUiActions: () => [],
  device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard',
  setMenuMode() {},
  settingsChanged() {},
  labelOf: (a: ActionId) => keyName(settings.keys[a][0] ?? ''),
  dispose() {},
};

const ui = new Interface(document.querySelector<HTMLElement>('#ui')!, app, input);
Object.assign(window, { ui, app, log, state: () => sim?.s });

const MENUS: ScreenId[] = ['menu', 'slots', 'newgame', 'achievements', 'credits'];

/** The hash is a screen, with a variant behind a slash: #dialog/trade. */
async function show(): Promise<void> {
  const [name, variant = ''] = location.hash.slice(1).split('/');
  const id = (name || 'menu') as ScreenId;
  ui.closeAll();
  sim = MENUS.includes(id) ? null : labSim(id, variant, live ? SYSTEMS : []);
  ui.frame(0);
  if (ui.current !== id) ui.open(id, variant || undefined);
  document.documentElement.dataset.ready = '1';
}

const live = q.has('live');
const hud = q.has('hud') ? await import('./ui-hud.ts') : null;
scene.hidden = hud !== null;
let last = performance.now();
let due = 0;
function loop(now: number): void {
  if (live && sim && !paused) {
    due = Math.min(5, due + (now - last) * 0.06);
    for (; due >= 1; due--) {
      step(sim);
      // A press lasts for one step, or the same thing would be thrown away again and again.
      sim.input.cmds.length = 0;
    }
  }
  if (sim && hud) hud.drawHud(sim, settings.textSize);
  ui.frame(Math.min(0.1, (now - last) / 1000));
  last = now;
  requestAnimationFrame(loop);
}
addEventListener('hashchange', () => void show());
// The game waits for its typeface too, because the canvas writes with it.
void document.fonts
  .load("10px 'Zifiri'")
  .catch(() => [])
  .then(show)
  .then(() => requestAnimationFrame(loop));
