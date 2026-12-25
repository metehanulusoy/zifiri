import { describe, expect, it } from 'vitest';
import { SPECIAL, ZOMBIES, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { BLOW_TIME, Camera } from '../../src/render/camera.ts';
import type { Surface } from '../../src/render/font.ts';
import { Blows } from '../../src/render/fx/blows.ts';
import { Edges } from '../../src/render/hud/edges.ts';
import type { HudView } from '../../src/render/hud/hud.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { step } from '../../src/sim/index.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { GRAVITY } from '../../src/sim/throw.ts';
import { testSim } from '../helpers.ts';

const SPITTER = ZOMBIE_KINDS.indexOf('spitter');
const FRAME = 1 / 60;

interface Scene {
  sim: Sim;
  cam: Camera;
  blows: Blows;
}

/** The player in the middle of a small picture, as on a phone held upright. */
function scene(): Scene {
  const sim = testSim({}, [shots]);
  const cam = new Camera();
  cam.w = 220;
  cam.h = 220;
  cam.follow(sim.s.player.x, sim.s.player.y, 0, 0, 0, true);
  return { sim, cam, blows: new Blows() };
}

/** A gob from `far` pixels away that comes down a little behind the player. */
function spit(sim: Sim, angle: number, far: number): void {
  const { player: p, shots: list } = sim.s;
  const [x, y] = [p.x + Math.cos(angle) * far, p.y + Math.sin(angle) * far];
  const behind = far + SPECIAL.acidRadius - 2;
  const [vx, vy] = [-Math.cos(angle) * behind, -Math.sin(angle) * behind];
  const more = { t: 5, damage: ZOMBIES.spitter.damage, from: SPITTER + 1 };
  // One second in the air.
  list.push({ kind: 'acid', x, y, z: 16, px: x, py: y, vx, vy, vz: GRAVITY / 2 - 16, ...more });
}

function play({ sim, cam, blows }: Scene, frames: number): number {
  let hurt = 0;
  for (let k = 0; k < frames; k++) {
    step(sim, [shots]);
    for (let e = 0; e < sim.bus.n; e++) if (sim.bus.type[e] === Ev.Hurt) hurt++;
    blows.follow(sim, cam, FRAME);
    sim.bus.clear();
  }
  return hurt;
}

describe('a blow from outside the picture', () => {
  it('is remembered with the side of whoever spat, not with the place where the gob came down', () => {
    for (const angle of [0.3, 1.7, 3]) {
      const q = scene();
      spit(q.sim, angle, 170);
      let frames = 0;
      while (q.cam.blows.length === 0 && frames++ < 200) play(q, 1);
      expect(q.cam.blows).toHaveLength(1);
      const [b] = q.cam.blows;
      expect(b.x * Math.cos(angle) + b.y * Math.sin(angle)).toBeGreaterThan(0.99);
      // Shown for a little more than a second.
      play(q, Math.floor(BLOW_TIME * 60) - 3);
      expect(q.cam.blows).toHaveLength(1);
      play(q, 6);
      expect(q.cam.blows).toHaveLength(0);
    }
  });

  it('is nothing new when the player sees who did it, or stands in the puddle', () => {
    const q = scene();
    spit(q.sim, 0.3, 70);
    expect(play(q, 200)).toBeGreaterThan(1);
    expect(q.cam.blows).toHaveLength(0);
    for (const cause of [Cause.Hunger, Cause.Bleeding, Cause.Fire, Cause.Zombie]) {
      hurtPlayer(q.sim, 5, cause);
      q.blows.follow(q.sim, q.cam, FRAME);
      q.sim.bus.clear();
    }
    expect(q.cam.blows).toHaveLength(0);
  });

  it('counts a blast outside, and two blows from one side are one', () => {
    const { sim, cam, blows } = scene();
    const { player: p } = sim.s;
    for (const far of [150, 160]) {
      sim.bus.emit(Ev.Explosion, p.x - far, p.y, 200, 0);
      hurtPlayer(sim, 5, Cause.Blast);
      blows.follow(sim, cam, FRAME);
      sim.bus.clear();
    }
    expect(cam.blows).toEqual([{ x: -1, y: 0, t: BLOW_TIME }]);
  });

  it('goes when its time is over, even if an older one from another side was renewed', () => {
    const { sim, cam, blows } = scene();
    const { player: p } = sim.s;
    const s: Surface = { w: 220, h: 220, px: new Uint32Array(220 * 220) };
    const blast = (far: number): void => {
      sim.bus.emit(Ev.Explosion, p.x + far, p.y, 200, 0);
      hurtPlayer(sim, 1, Cause.Blast);
    };
    let most = 0;
    for (let k = 0; k < 150; k++) {
      if (k === 0 || k === 60) blast(150);
      if (k === 6) blast(-150);
      blows.follow(sim, cam, FRAME);
      sim.bus.clear();
      for (const b of cam.blows) expect(b.t).toBeGreaterThan(0);
      s.px.fill(0);
      new Edges().draw(s, { sim, cam, time: 0 } as HudView, []);
      most = Math.max(most, s.px.filter(c => c !== 0).length);
    }
    expect(cam.blows).toHaveLength(0);
    // Two arcs at the most, never the whole rim.
    expect(most).toBeLessThan(2500);
  });

  it('lights up the rim on its side and nowhere else', () => {
    const { sim, cam } = scene();
    const s: Surface = { w: 220, h: 220, px: new Uint32Array(220 * 220) };
    const show = (): number[] => {
      s.px.fill(0);
      new Edges().draw(s, { sim, cam, time: 0 } as HudView, []);
      const sides = [0, 0, 0, 0];
      s.px.forEach((c, i) => {
        if (c === 0) return;
        const [x, y] = [(i % s.w) - 110, Math.floor(i / s.w) - 110];
        sides[Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3]++;
      });
      return sides;
    };
    expect(show()).toEqual([0, 0, 0, 0]);
    // To the right on the screen, whichever way the camera looks.
    for (const turn of [0, 3, 6]) {
      cam.setTurn(turn);
      cam.blows.splice(0, 9, { x: cam.cos, y: -cam.sin, t: BLOW_TIME });
      const [right, ...others] = show();
      expect(right).toBeGreaterThan(300);
      expect(others).toEqual([0, 0, 0]);
      cam.blows[0].t = 0.3;
      expect(show()[0]).toBeLessThan(right / 2);
    }
  });
});
