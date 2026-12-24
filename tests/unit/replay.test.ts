import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng.ts';
import { pack } from '../../src/core/save.ts';
import { TICKS } from '../../src/data/game.ts';
import { createState, openSim, sealState } from '../../src/sim/create.ts';
import { step, SYSTEMS, wire } from '../../src/sim/index.ts';
import { Btn, quantise, type InputFrame } from '../../src/sim/input.ts';
import { equip } from '../../src/sim/kit.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { generateTown } from '../../src/world/town.ts';

const SECONDS = 60;
const TOWN = 1234;

/** A minute at the controls: runs about, shoots, strikes, changes weapons, searches, works the lights. */
function tape(): InputFrame[] {
  const rng = new Rng(77, 'hands');
  const out: InputFrame[] = [];
  let [mx, my, aim, buttons] = [0, 0, 0, 0];
  for (let i = 0; i < SECONDS * TICKS; i++) {
    if (i % 20 === 0) {
      mx = rng.range(-1, 1);
      my = rng.range(-1, 1);
      buttons = 0;
      for (const b of [Btn.Fire, Btn.Run, Btn.Interact, Btn.Light, Btn.Reload, Btn.Roll, Btn.Alt])
        if (rng.chance(b === Btn.Fire ? 0.6 : 0.2)) buttons |= b;
    }
    aim += rng.range(-0.2, 0.2);
    const cmds: InputFrame['cmds'] = [];
    if (i % 90 === 45) cmds.push({ type: 'slot', i: rng.int(6) });
    if (i % 400 === 100) cmds.push({ type: 'master' });
    if (i % 700 === 300) cmds.push({ type: 'craft', id: 'bandage', n: 1 });
    out.push(quantise({ mx, my, ax: Math.cos(aim) * 80, ay: Math.sin(aim) * 80, buttons, cmds }));
  }
  return out;
}

/** Plays a tape from the evening of day 6 on and takes a fingerprint of the whole game every ten seconds. */
function play(frames: readonly InputFrame[], seed = TOWN): string[] {
  wire(SYSTEMS);
  const s = createState({ seed, mode: 'story', difficulty: 'normal', day: 6 });
  const sim = openSim(s, generateTown(seed), SYSTEMS, true);
  s.t = NIGHT_START - 5 * TICKS;
  equip(sim, 6);
  sim.debug.god = true;
  const marks: string[] = [];
  frames.forEach((f, i) => {
    sim.input = f;
    step(sim, SYSTEMS);
    sim.bus.clear();
    if (i % (10 * TICKS) === 10 * TICKS - 1)
      marks.push(
        createHash('sha1')
          .update(pack(sealState(sim)))
          .digest('hex'),
      );
  });
  return marks;
}

describe('replay', () => {
  it('plays a recorded minute of a red night to the same end every time', () => {
    const frames = tape();
    // The way through a file must not change anything either.
    const recorded = JSON.parse(JSON.stringify(frames)) as InputFrame[];
    const first = play(frames);
    expect(new Set(first).size).toBe(SECONDS / 10);
    expect(play(recorded)).toEqual(first);
    expect(play(frames, TOWN + 1)).not.toEqual(first);
  });
});
