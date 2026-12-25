/**
 * A button for every sound, layer, sting and scene. Sounds go through the real desk: distance, side, wall
 * and echo are set at the top. `window.audioLab` is what tools/audio-check.ts drives.
 */
import { defaultSettings } from '../src/app/settings.ts';
import { def, SOUND_IDS, type BusName, type SoundId } from '../src/audio/bank.ts';
import { CaptionDesk, type Caption } from '../src/audio/captions.ts';
import type { Layer } from '../src/audio/compose.ts';
import { Conductor } from '../src/audio/conductor.ts';
import { Sound } from '../src/audio/index.ts';
import { loudness } from '../src/audio/loud.ts';
import { Mixer } from '../src/audio/mixer.ts';
import { STINGS } from '../src/audio/stings.ts';
import { Store } from '../src/audio/store.ts';
import { Voices } from '../src/audio/voices.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { DIRECTIONS, directionOf } from '../src/ui/captions.ts';
import { createWorld } from '../src/world/grid.ts';
import { renderLayer, renderScene, renderSound, renderSting } from './audio-render.ts';
import { SCENES, type Play, type SceneName } from './audio-scenes.ts';

const api = { renderScene, renderLayer, renderSound, renderSting, SOUND_IDS, live };
declare global {
  interface Window {
    audioLab: typeof api;
  }
}
window.audioLab = api;

const pick = <T extends HTMLElement>(id: string): T => document.querySelector<T>(`#${id}`)!;
const info = pick<HTMLOutputElement>('info');
const lists = pick('lists');
setLang('en');

const store = new Store();
store.open(99);
const desk = new CaptionDesk();
const voices = new Voices(store, desk, 48);
const music = new Conductor(store);
const world = createWorld(1);
const nowhere = new Float32Array(1);
const told = (c: Caption): string =>
  c.angle === null ? t(c.key) : `${t(c.key)} ${t(DIRECTIONS[directionOf(c.angle)])}`;
const settings = defaultSettings('en');
let ctx: AudioContext | null = null;
let mixer: Mixer | null = null;

function start(): Mixer {
  if (mixer) return mixer;
  ctx = new AudioContext();
  const m = new Mixer(ctx);
  store.onRoom = (room, pair) => m.addRoom(room, pair);
  store.room('house', ctx.sampleRate);
  store.room('valley', ctx.sampleRate);
  voices.attach(m);
  music.attach(m);
  music.set(null);
  m.setVolumes(settings.volume);
  mixer = m;
  return m;
}

// ---- Controls ----------------------------------------------------------------------------------------

function slider(name: string, min: number, max: number, value: number, change?: (v: number) => void): () => number {
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String((max - min) / 100);
  input.value = String(value);
  const label = document.createElement('label');
  label.append(name, input);
  pick('bar').append(label);
  input.oninput = () => change?.(Number(input.value));
  return () => Number(input.value);
}

const distance = slider('Distance', 0, 800, 0);
const side = slider('Side', -90, 90, 0);
const inside = slider('Indoors', 0, 1, 0);
for (const k of ['master', 'effects', 'music', 'ui'] as const)
  slider(k, 0, 1, settings.volume[k], v => {
    settings.volume[k] = v;
    mixer?.setVolumes(settings.volume);
    playing?.sound.setVolumes(settings);
  });

function row(title: string): HTMLElement {
  const h = document.createElement('h2');
  h.textContent = title;
  const box = document.createElement('div');
  box.className = 'row';
  lists.append(h, box);
  return box;
}

function button(box: HTMLElement, name: string, note: string, press: (b: HTMLButtonElement) => void): void {
  const b = document.createElement('button');
  b.type = 'button';
  b.append(name, ' ');
  const small = document.createElement('small');
  small.textContent = note;
  b.append(small);
  b.onclick = () => press(b);
  box.append(b);
}

// ---- Single sounds -----------------------------------------------------------------------------------

const held = new Map<SoundId, HTMLButtonElement>();
const place = (): [number, number] => {
  const a = (side() * Math.PI) / 180;
  return [Math.sin(a) * distance(), -Math.cos(a) * distance()];
};

const BUSES: readonly BusName[] = ['player', 'weapons', 'horde', 'alarm', 'world', 'air', 'ui'];
for (const bus of BUSES) {
  const box = row(bus);
  for (const id of SOUND_IDS) {
    const d = def(id);
    if (d.bus !== bus) continue;
    button(box, id, d.loop ? 'loop' : d.takes > 1 ? `×${d.takes}` : '', b => {
      start();
      if (d.loop) {
        const on = !held.has(id);
        if (on) held.set(id, b);
        else held.delete(id);
        b.setAttribute('aria-pressed', String(on));
      } else voices.play(id, ...place());
      show(id);
    });
  }
}

function show(id: SoundId): void {
  const h = store.pick(id);
  if (!h) {
    info.textContent = `${id} is not ready yet`;
    return;
  }
  const x = h.buffer.getChannelData(0);
  const loud = loudness(x, h.buffer.sampleRate, def(id).loop) + 20 * Math.log10(h.gain);
  info.textContent = `${id}: ${h.buffer.duration.toFixed(2)} s, ${h.buffer.sampleRate / 1000} kHz, ${loud.toFixed(1)} LUFS`;
  const canvas = pick<HTMLCanvasElement>('wave');
  const g = canvas.getContext('2d')!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#e8a33d';
  const step = Math.max(1, x.length / canvas.width);
  for (let c = 0; c < canvas.width; c++) {
    let top = 0;
    for (let i = Math.floor(c * step); i < Math.min(x.length, (c + 1) * step); i++)
      top = Math.max(top, Math.abs(x[i]));
    g.fillRect(c, 55 - top * 54, 1, 1 + top * 108);
  }
}

// ---- Music -------------------------------------------------------------------------------------------

const layers = row('music');
let layer: Layer | null = null;
for (const k of ['menu', 'calm', 'tense', 'peak', 'dawn'] as const)
  button(layers, k, 'layer', b => {
    start();
    layer = layer === k ? null : k;
    music.set(layer, 2);
    for (const other of layers.querySelectorAll('button')) other.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-pressed', String(layer === k));
  });
for (const k of STINGS)
  button(layers, k, 'sting', () => {
    start();
    music.sting(k);
    music.wake();
  });
for (const k of [0, 1, 2, 3])
  button(layers, `ending ${k + 1}`, 'once', () => {
    start();
    music.finale(k);
  });

// ---- Whole scenes ------------------------------------------------------------------------------------

let playing: { sound: Sound; play: Play; name: SceneName } | null = null;
const scenes = row('scenes');
for (const name of Object.keys(SCENES) as SceneName[])
  button(scenes, name, 'live', b => {
    const same = playing?.name === name;
    playing?.sound.dispose();
    playing = null;
    for (const other of scenes.querySelectorAll('button')) other.setAttribute('aria-pressed', 'false');
    if (same) return;
    b.setAttribute('aria-pressed', 'true');
    playing = { sound: new Sound(settings), play: SCENES[name](), name };
    void playing.sound.unlock();
  });

/** Runs a scene in real time for the tool and tells how the device behaved. */
async function live(name: SceneName, seconds: number): Promise<Record<string, number | string>> {
  const sound = new Sound(defaultSettings('tr'));
  await sound.unlock();
  const menu = { ...sound.stats() };
  const play = SCENES[name]();
  let last = performance.now();
  let time = 0;
  let cost = 0;
  let worst = 0;
  let frames = 0;
  const words = new Set<Caption>();
  await new Promise<void>(done => {
    const frame = (): void => {
      const at = performance.now();
      const dt = Math.min(0.1, (at - last) / 1000);
      last = at;
      play.step(time, dt);
      time += dt;
      const { player: p } = play.sim.s;
      const from = performance.now();
      sound.update(play.sim, dt, { x: p.x, y: p.y, angle: 0 });
      const spent = performance.now() - from;
      cost += spent;
      if (++frames > 60) worst = Math.max(worst, spent);
      play.sim.bus.clear();
      for (const c of sound.captions()) words.add(c);
      if (time < seconds) requestAnimationFrame(frame);
      else done();
    };
    requestAnimationFrame(frame);
  });
  const { voices: many, started, strips, made, takes, mood } = sound.stats();
  // The game stands still now; then back to the menu.
  await new Promise(done => setTimeout(done, 700));
  sound.scene('menu');
  sound.ui('ok');
  await new Promise(done => setTimeout(done, 500));
  const after = sound.stats();
  sound.suspend();
  sound.resume();
  sound.dispose();
  return {
    frames,
    cost: cost / frames,
    worst,
    voices: many,
    started,
    strips,
    made,
    takes,
    mood,
    words: words.size,
    menu: menu.mood,
    after: after.mood,
  };
}

// ---- Loop --------------------------------------------------------------------------------------------

let last = performance.now();
let clock = 0;
let beat = 0;
function frame(at: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (at - last) / 1000);
  last = at;
  clock += dt;
  if (mixer && ctx) {
    voices.begin(clock, { x: 0, y: 0, angle: 0 }, 0, 0, world, nowhere, nowhere);
    for (const id of held.keys()) voices.hold(id, 0, ...place());
    voices.settle();
    mixer.frame(ctx.currentTime, inside() > 0.5);
    beat += dt;
    if (beat > 0.25) {
      beat = 0;
      music.tick();
    }
    for (const c of desk.standing) info.textContent = told(c);
  }
  if (!playing) return;
  const { sound, play } = playing;
  play.step(clock, dt);
  const { player: p } = play.sim.s;
  sound.update(play.sim, dt, { x: p.x, y: p.y, angle: 0 });
  play.sim.bus.clear();
  const s = sound.stats();
  for (const c of sound.captions()) info.textContent = `${told(c)} · ${s.voices} voices, music: ${s.mood}`;
}
requestAnimationFrame(frame);
