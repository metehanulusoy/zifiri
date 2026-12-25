import { describe, expect, it } from 'vitest';
import { Camera } from '../../src/render/camera.ts';
import { Hud } from '../../src/render/hud/hud.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { testSim } from '../helpers.ts';

describe('signs at the rim of the picture', () => {
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };

  it('leave the lamp and its cell alone, wherever a horde comes from', () => {
    for (const [w, h] of [
      [480, 270],
      [270, 480],
    ] as const) {
      const sim = testSim();
      const { player: p, zombies: z } = sim.s;
      const cam = new Camera();
      Object.assign(cam, { w: w * 0.6, h: h * 0.6 });
      cam.follow(p.x, p.y, 0, 0, 1, true);
      const hud = new Hud();
      hud.resize(w, h);
      const draw = (on: boolean): Uint32Array => {
        Object.assign(p.light, { owned: true, on });
        const view = { sim, cam, touch: h > w, css: 2, corner: { w: 0, h: 0 }, inset, time: 0 };
        hud.draw({ ...view, placing: false, bright: 0, key: a => a });
        return hud.s.px.slice();
      };
      const dark = draw(false);
      const lit = draw(true);
      const lamp = [...lit.keys()].filter(i => lit[i] !== dark[i]);
      expect(lamp.length, 'the lamp is shown').toBeGreaterThan(60);
      const horde = [0, 1, 2, 3].map(() => spawnZombie(sim, p.x, p.y, 'walker', ZState.Chase));
      let signs = 0;
      for (let k = 0; k < 90; k++) {
        const a = (k / 90) * 2 * Math.PI;
        for (const i of horde) {
          z.x[i] = p.x + Math.cos(a) * 250;
          z.y[i] = p.y + Math.sin(a) * 250;
        }
        const now = draw(true);
        if (now.some((c, i) => c !== lit[i])) signs++;
        expect(lamp.filter(i => now[i] !== lit[i]).length, `${w}x${h}, ${k * 4} degrees`).toBe(0);
      }
      expect(signs, 'they were announced from all sides').toBeGreaterThan(60);
    }
  });
});
