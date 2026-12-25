import { describe, expect, it } from 'vitest';
import { bakeTake } from '../../src/audio/bake.ts';
import { def, SOUND_IDS, type SoundId } from '../../src/audio/bank.ts';
import { svf } from '../../src/audio/dsp.ts';
import { loudness } from '../../src/audio/loud.ts';

/** Below this pitch the loudspeaker of a phone plays nothing. */
const LOWEST = 500;

/** Everything the dead say, all alarms, and what tells of a wall, a window or the light giving way. */
const WARNINGS = SOUND_IDS.filter(id => ['horde', 'alarm'].includes(def(id).bus)).concat([
  'hitWood',
  'hitMetal',
  'breakWood',
  'breakMetal',
  'glassCrack',
  'glassBreak',
  'doorForced',
  'doorBreak',
  'lampOff',
  'generatorStop',
]);

/** Decibels that get lost on a phone, for the take that suffers most. */
function lost(id: SoundId): number {
  const { takes, loop } = def(id);
  let most = 0;
  for (let k = 0; k < takes; k++) {
    const { pcm, sr } = bakeTake(id, k);
    // Two filters make one steep edge without a bump.
    const small = svf(svf(pcm, sr, 'hp', LOWEST, 0.54, loop), sr, 'hp', LOWEST, 1.31, loop);
    most = Math.max(most, loudness(pcm, sr, loop) - loudness(small, sr, loop));
  }
  return most;
}

describe('on the loudspeaker of a phone', () => {
  it.each(WARNINGS.filter(id => id !== 'heart'))('%s can still be heard', id => {
    expect(lost(id)).toBeLessThanOrEqual(7);
  });

  it('the heart may lose more, because the picture closes in with it', () => {
    expect(lost('heart')).toBeLessThanOrEqual(12);
  });
});
