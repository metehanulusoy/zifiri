/**
 * Films a real night: the balance bot plays, the game's own renderer draws, ffmpeg packs the frames.
 *   node tools/film.ts docs/oyun.gif "night=6 from=70 to=78 seed=3" [WxH] [scale] [frames per second] [colours]
 * Words of a take: night, seed, from and to (seconds since the horn of dusk), turn 0-7, sky, skill, hud.
 * A take that says "yard" plays in the yard of the cover picture instead, and a small script holds the controls:
 *   "yard to=8 on=1.6 off=7 sky=rain hud" starts in the dark, and those are the seconds of the main switch.
 * Several takes separated by ";" are cut together.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { defaultSettings } from '../src/app/settings.ts';
import { QUEST_IDS } from '../src/data/quests.ts';
import type { WeatherKind } from '../src/data/weather.ts';
import { step } from '../src/sim/index.ts';
import type { InputFrame } from '../src/sim/input.ts';
import type { Sim } from '../src/sim/sim.ts';
import { Hud } from '../src/render/hud/hud.ts';
import { Stage, Stock, type StageView } from '../src/render/stage.ts';
import { NIGHT_SYSTEMS, openNight } from './bot/night.ts';
import type { Level } from './bot/skill.ts';
import { flatten } from './lib/photo.ts';
import { openYard } from './lib/yard.ts';
import { act, arrive } from './lib/scene.ts';

const [
  ,
  ,
  file = 'plans/film.gif',
  takes = 'night=6 from=70 to=78',
  size = '400x225',
  scale = '2',
  rate = '15',
  most = '96',
] = process.argv;
const [W, H] = size.split('x').map(Number);
const FPS = Number(rate);
const EVERY = Math.round(60 / FPS);

const stock = new Stock();
stock.horde.warm(1e9);

const view: StageView = {
  settings: defaultSettings(),
  calm: false,
  leadX: 0,
  leadY: 0,
  quality: 0,
  plan: null,
  key: 'E',
  text: 1,
  menu: null,
  aim: null,
  fire: 0,
};

const zoom = `scale=iw*${scale}:ih*${scale}:flags=neighbor`;
const pack = `split[a][b];[a]palettegen=max_colors=${most}:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`;
const args = [
  '-y',
  '-loglevel',
  'error',
  '-f',
  'rawvideo',
  '-pix_fmt',
  'rgba',
  '-s',
  `${W}x${H}`,
  '-r',
  String(FPS),
  '-i',
  '-',
];
args.push('-vf', file.endsWith('.gif') ? `${zoom},${pack}` : zoom);
if (!file.endsWith('.gif')) args.push('-pix_fmt', 'yuv420p', '-crf', '16');
const film = spawn('ffmpeg', [...args, file], { stdio: ['pipe', 'inherit', 'inherit'] });

type Words = Map<string, string | undefined>;

/** The night of the bot, or the yard with its script: a game, and what the player does in every step. */
function open(q: Words): { sim: Sim; think: (k: number) => InputFrame; lead: [number, number] } {
  if (q.has('yard')) {
    const sim = openYard('night', (q.get('sky') ?? 'rain') as WeatherKind, NIGHT_SYSTEMS);
    arrive(sim);
    const on = Number(q.get('on') ?? 1.6);
    const off = Number(q.get('off') ?? 7);
    return { sim, think: k => act(sim, k, on, off), lead: [28, 32] };
  }
  const day = Number(q.get('night') ?? 6);
  const { sim, bot } = openNight(
    {
      seed: Number(q.get('seed') ?? 1),
      from: day,
      to: day,
      difficulty: 'normal',
      level: (q.get('skill') ?? 'expert') as Level,
      habit: 'timed',
      each: true,
      scale: 1,
    },
    day,
  );
  // The bot tells no story, so the goal in the corner is set by hand.
  sim.s.story.quest = QUEST_IDS.indexOf(day === 1 ? 'night' : day < 10 ? 'people' : 'last');
  return { sim, think: () => bot.think(), lead: [0, 0] };
}

async function take(text: string): Promise<void> {
  const q: Words = new Map(text.split(/\s+/).map(w => w.split('=') as [string, string | undefined]));
  const { sim, think, lead } = open(q);
  const { player: p } = sim.s;
  [view.leadX, view.leadY] = lead;
  const stage = new Stage(sim, stock);
  stage.resize(W, H);
  stage.look(Number(q.get('turn') ?? 0));
  const hud = new Hud();
  hud.resize(W, H);
  const from = Number(q.get('from') ?? (q.has('yard') ? 0 : 60)) * 60;
  const to = Number(q.get('to') ?? 68) * 60;
  const sky = q.get('sky') as WeatherKind | undefined;
  for (let k = 0; k < to; k++) {
    if (sky) sim.s.sky.now = sim.s.sky.next = sky;
    sim.input = think(k);
    step(sim, NIGHT_SYSTEMS);
    // The last seconds before the take are drawn as well, so that smoke and shells are in the air.
    if (k > from - 120) {
      // No signs over things to do: they would hang in the middle of the picture.
      const { focus } = p;
      p.focus = null;
      stage.draw(view, 1, 1 / 60);
      if (k >= from && (k - from) % EVERY === 0) {
        if (q.has('hud'))
          hud.draw({
            sim,
            cam: stage.cam,
            touch: false,
            css: 4,
            corner: { w: 0, h: 0 },
            inset: { top: 0, right: 0, bottom: 0, left: 0 },
            time: k / 60,
            placing: false,
            bright: 0,
            key: a => (a === 'interact' ? 'E' : a === 'reload' ? 'R' : a),
          });
        const px = flatten(stage, q.has('hud') ? hud : null);
        if (!film.stdin.write(new Uint8Array(px.buffer.slice(0)))) await once(film.stdin, 'drain');
      }
      p.focus = focus;
    }
    sim.bus.clear();
  }
}

for (const text of takes.split(';')) await take(text.trim());
film.stdin.end();
await once(film, 'close');
console.log(file);
