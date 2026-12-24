import { drawText } from '../render/font.ts';
import { INK } from '../render/hud/ink.ts';
import type { Stage } from '../render/stage.ts';
import type { Sim } from '../sim/sim.ts';
import { clockText } from '../sim/time.ts';
import { source } from '../sim/zombie/steer.ts';
import { MAP, TILE } from '../world/grid.ts';

interface Numbers {
  readonly stats: { draw: number; step: number };
}

const PHASES = ['rise', 'peak', 'fade', 'rest'] as const;

/** Developer view: times, counts, heat, tension and the way the dead would take. */
export class DebugView {
  private readonly box = document.createElement('canvas');
  private readonly ctx = this.box.getContext('2d');
  private readonly s = { w: 200, h: 92, px: new Uint32Array(200 * 92) };
  private mean = 16;
  private wait = 0;
  private image: ImageData | null = null;

  constructor() {
    this.box.width = this.s.w;
    this.box.height = this.s.h;
    this.box.id = 'debug';
    this.box.style.cssText =
      'position:fixed;right:8px;top:8px;width:400px;height:184px;image-rendering:pixelated;pointer-events:none;z-index:99';
    document.body.append(this.box);
  }

  draw(app: Numbers, sim: Sim, stage: Stage, dt: number): void {
    if (dt > 0) this.mean += (dt * 1000 - this.mean) * 0.05;
    this.wait -= dt;
    if (this.wait > 0 || !this.ctx) return;
    this.wait = 0.25;
    const { s } = sim;
    const { zombies: z, director: d } = s;
    let awake = 0;
    for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && z.state[i] !== 0) awake++;
    const heat = s.heat[(Math.floor(s.player.y / 256) << 4) + Math.floor(s.player.x / 256)] ?? 0;
    const lines = [
      `${(1000 / this.mean).toFixed(0)} fps  frame ${this.mean.toFixed(1)}  draw ${app.stats.draw.toFixed(2)}  step ${app.stats.step.toFixed(2)}`,
      `zombies ${z.n}  awake ${awake}  shown ${stage.horde.shown}`,
      `day ${s.day} ${clockText(s)}  tick ${s.tick}  seed ${s.seed}`,
      `heat ${heat.toFixed(0)}  tension ${d.tension.toFixed(0)}  ${PHASES[d.phase] ?? d.phase} ${d.t.toFixed(0)}`,
      `at ${(s.player.x / TILE).toFixed(1)} ${(s.player.y / TILE).toFixed(1)}  hp ${s.player.hp.toFixed(0)}  dark ${s.player.dark.toFixed(1)}`,
      `waves ${s.night.waves.filter(w => w.state === 2).length}/${s.night.waves.length}  waiting ${s.night.queue.length}`,
    ];
    this.s.px.fill(0xb0201410);
    lines.forEach((text, i) => drawText(this.s, text, 5, 5 + i * 13, INK.text));
    this.image ??= new ImageData(new Uint8ClampedArray(this.s.px.buffer), this.s.w, this.s.h);
    this.ctx.putImageData(this.image, 0, 0);
  }

  /** Small ticks on the ground: where a zombie on that tile would go next. */
  arrows(stage: Stage): void {
    const { cam, out, sim } = stage;
    const { player: p } = sim.s;
    const field = sim.flow.player;
    const src = source(sim);
    const cx = Math.floor(p.x / TILE);
    const cy = Math.floor(p.y / TILE);
    for (let y = cy - 14; y <= cy + 14; y++)
      for (let x = cx - 18; x <= cx + 18; x++) {
        const to = x < 0 || y < 0 || x >= MAP || y >= MAP ? -1 : field.next(src, x, y);
        if (to < 0) continue;
        const dx = (to % MAP) - x;
        const dy = Math.floor(to / MAP) - y;
        for (let k = 0; k < 7; k++) {
          const wx = x * TILE + 8 + dx * k;
          const wy = y * TILE + 8 + dy * k;
          const sx = Math.floor(cam.sx(wx, wy));
          const sy = Math.floor(cam.sy(wx, wy));
          if (sx >= 0 && sy >= 0 && sx < out.w && sy < out.h) out.px[sy * out.w + sx] = k > 4 ? INK.gold : INK.yes;
        }
      }
  }
}
