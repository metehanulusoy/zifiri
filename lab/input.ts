/**
 * The controls over a drawn field: a dot that walks, rolls and strikes in the real simulation, seen from
 * above. ?size=1.5&left=1&lang=en&text=2&night=1&mode=place|drive&hold=1 show the other faces of it. The thin
 * lines mark what the display of the game needs for itself; &dot=2.333 is its scale with large letters.
 */
import type { AimContext } from '../src/app/contracts.ts';
import { defaultSettings, type ActionId } from '../src/app/settings.ts';
import { DAY } from '../src/data/game.ts';
import { setLang } from '../src/i18n/index.ts';
import { displayOf, type Display } from '../src/input/display.ts';
import { createInput, onAway, onMenu, onTap, watchGame } from '../src/input/index.ts';
import { TILT } from '../src/input/math.ts';
import { step, SYSTEMS } from '../src/sim/index.ts';
import { Btn, type Command } from '../src/sim/input.ts';
import { spawnZombie } from '../src/sim/spawn.ts';
import { ZState } from '../src/sim/state.ts';
import { addVehicle } from '../src/sim/vehicle.ts';
import { mindOf } from '../src/sim/vehicle/mind.ts';
import { enter } from '../src/sim/vehicle/seat.ts';
import { TILE } from '../src/world/grid.ts';
import { HOUSE, testSim } from '../tests/helpers.ts';

const q = new URLSearchParams(location.search);
const field = document.querySelector<HTMLCanvasElement>('#field')!;
const g = field.getContext('2d')!;
const hud = document.querySelector<HTMLCanvasElement>('#hud')!;
const SCALE = 2;
const DOT = Number(q.get('dot') ?? Math.ceil(1.4 * devicePixelRatio) / devicePixelRatio);
const BITS = Object.entries(Btn);

const settings = defaultSettings(q.get('lang') === 'en' ? 'en' : 'tr');
settings.touchSize = Number(q.get('size') ?? 1);
settings.leftHanded = q.has('left');
settings.toggleHold = q.has('hold');
settings.textSize = Number(q.get('text') ?? 0) as 0 | 1 | 2;
setLang(settings.lang);

const sim = testSim();
const { s } = sim;
s.t = q.has('night') ? DAY.dawn + DAY.day + DAY.dusk + 600 : DAY.dawn + 1000;
s.player.light.owned = true;
s.player.slots[0] = { id: 'pistol', n: 1, mag: 12 };
s.player.slots[1] = { id: 'crowbar', n: 1, q: 1 };
s.player.slots[2] = { id: 'molotov', n: 3 };
s.player.slots[3] = { id: 'bandage', n: 2 };
for (const [x, y] of [
  [112, 104],
  [96, 112],
  [110, 113],
])
  spawnZombie(sim, x * TILE, y * TILE, 'walker', ZState.Sleep);

const input = createInput(hud, document.querySelector<HTMLElement>('#touch')!, settings);
const ctx: AimContext = { angle: 0, px: 0, py: 0, scale: SCALE, inVehicle: false };
let turn = 0;
let menu = false;
const placing = q.get('mode') === 'place';
const heard: string[] = [];
const orders: Command[] = [];
const say = (text: string): void => {
  heard.unshift(text);
  heard.length = Math.min(heard.length, 4);
};
onMenu((dx, dy, ok, back) => say(`menu ${dx} ${dy} ${ok ? 'ok' : ''}${back ? 'back' : ''}`));
onAway(why => say(`away: ${why}`));

const band = (): number => parseFloat(getComputedStyle(field).getPropertyValue('--band')) || 0;
const tall = (): number => innerHeight - (input.device === 'touch' ? band() : 0);
const inset = { top: 0, right: 0, bottom: 0, left: 0 };
const shown = (): Display =>
  displayOf({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, dot: DOT, inset }, innerHeight - tall());

onTap((x, y) => {
  const { slots } = shown();
  const i = Math.floor(((x - slots.x) / slots.w) * 6);
  if (y < slots.y || y > tall() || i < 0 || i > 5) return false;
  orders.push({ type: 'slot', i });
  say(`slot ${i + 1}`);
  return true;
});

/** Ground to page. */
function at(x: number, y: number, z = 0): [number, number] {
  const [c, n] = [Math.cos(ctx.angle), Math.sin(ctx.angle)];
  const [dx, dy] = [x - s.player.x, y - s.player.y];
  return [ctx.px + (dx * c - dy * n) * SCALE, ctx.py + ((dx * n + dy * c) * TILT - z) * SCALE];
}

function line(color: string, width: number, ...points: [number, number][]): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.stroke();
}

function dot(color: string, x: number, y: number, r: number): void {
  const [u, v] = at(x, y);
  g.fillStyle = color;
  g.fillRect(Math.round(u - r), Math.round(v - r * 1.4), r * 2, r * 2);
}

function draw(): void {
  const { player: p, zombies: z } = s;
  const dpr = devicePixelRatio || 1;
  const h = tall();
  if (field.width !== Math.round(innerWidth * dpr) || field.height !== Math.round(h * dpr)) {
    field.width = Math.round(innerWidth * dpr);
    field.height = Math.round(h * dpr);
    Object.assign(field.style, { width: `${innerWidth}px`, height: `${h}px` });
    hud.width = Math.floor(innerWidth / DOT);
    hud.height = Math.floor(h / DOT);
    Object.assign(hud.style, { width: `${hud.width * DOT}px`, height: `${hud.height * DOT}px` });
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = q.has('night') ? '#1b2436' : '#4a8a58';
  g.fillRect(0, 0, innerWidth, h);
  const [tx, ty] = [Math.floor(p.x / TILE), Math.floor(p.y / TILE)];
  for (let y = ty - 26; y <= ty + 26; y++)
    for (let x = tx - 26; x <= tx + 26; x++)
      if ((x + y) % 2 === 0) dot(x % 8 === 0 ? '#356d45' : '#3f7a4e', x * TILE, y * TILE, 1.5);
  const [x0, y0, x1, y1] = [HOUSE.x, HOUSE.y, HOUSE.x + HOUSE.w, HOUSE.y + HOUSE.l].map(v => v * TILE);
  line('#ffe79f', 5, at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1), at(x0, y0));
  line('#6b4428', 7, at(x0 + 3 * TILE, y1), at(x0 + 4 * TILE, y1));
  for (let i = 0; i < z.n; i++)
    if (z.alive[i]) dot(z.state[i] === ZState.Sleep ? '#5e7048' : '#b8f03c', z.x[i], z.y[i], 7);
  for (const v of s.vehicles) {
    const [c, n] = [Math.cos(v.angle), Math.sin(v.angle)];
    const corner = (l: number, w: number): [number, number] => at(v.x + l * c - w * n, v.y + l * n + w * c);
    line('#c8503c', 4, corner(24, 11), corner(-24, 11), corner(-24, -11), corner(24, -11), corner(24, 11));
  }
  const f = sim.input;
  if (placing) {
    const far = Math.hypot(f.ax, f.ay) || 1;
    const [x, y] = [p.x + (f.ax * 34) / far, p.y + (f.ay * 34) / far].map(v => Math.floor(v / TILE) * TILE);
    line('#8dbb66', 2, at(x, y), at(x + TILE, y), at(x + TILE, y + TILE), at(x, y + TILE), at(x, y));
  }
  line('#ffd866', 2, at(p.x, p.y), at(p.x + f.ax, p.y + f.ay));
  dot((f.buttons & Btn.Fire) !== 0 ? '#ff6a55' : '#ff8a26', p.x, p.y, p.crouch ? 6 : 8);

  // Stand-ins for what the display shows: gauges, quick slots, rounds and fuel.
  const { gauges, slots, rounds } = shown();
  g.strokeStyle = '#8a83a0';
  g.lineWidth = 1;
  for (const r of [gauges, ...rounds]) g.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  for (let i = 0; i < 6; i++) {
    const wide = slots.w / 6;
    g.fillStyle = '#181622';
    g.fillRect(slots.x + i * wide, slots.y, wide - 2, slots.h);
    g.strokeStyle = i === p.hot ? '#f4ead0' : '#4a4660';
    g.strokeRect(slots.x + i * wide + 0.5, slots.y + 0.5, wide - 3, slots.h - 1);
  }
  const names = BITS.filter(([, b]) => (f.buttons & b) !== 0).map(([n]) => n);
  const speed = Math.sqrt(f.mx * f.mx + f.my * f.my).toFixed(2);
  g.fillStyle = '#f4ead0';
  g.font = '12px ui-monospace, monospace';
  const lines = [input.device, `speed ${speed}`, names.join(' '), ...heard];
  lines.forEach((text, i) => g.fillText(text, 16, 28 + i * 15));
}

let last = performance.now();
let rest = 0;
function frame(now: number): void {
  rest = Math.min(0.08, rest + (now - last) / 1000);
  last = now;
  ctx.px = innerWidth / 2;
  ctx.py = tall() / 2;
  ctx.inVehicle = s.player.vehicle >= 0;
  for (; rest >= 1 / 60; rest -= 1 / 60) {
    input.sample(ctx, sim.input);
    sim.input.cmds.push(...orders.splice(0));
    if (!menu) step(sim, SYSTEMS);
  }
  watchGame(sim, placing);
  for (const a of input.takeUiActions()) act(a);
  sim.bus.clear();
  draw();
  requestAnimationFrame(frame);
}

function act(a: ActionId): void {
  say(a);
  if (a === 'turnLeft' || a === 'turnRight') {
    turn += a === 'turnLeft' ? -1 : 1;
    ctx.angle = (turn * Math.PI) / 4;
  }
  if (a !== 'pause') return;
  menu = !menu;
  input.setMenuMode(menu);
}

if (q.get('mode') === 'drive') {
  const truck = addVehicle(sim, 'truck', s.player.x, s.player.y + 3 * TILE, 0);
  Object.assign(truck, { hasBattery: true, hasTyre: true, fuel: 10, battery: 100 });
  // Nobody gets in and out within one tick, and the first one counts as a change.
  step(sim, SYSTEMS);
  enter(sim, truck, mindOf(sim));
}
Object.assign(window, { lab: { sim, input, settings, ctx } });
requestAnimationFrame(frame);
