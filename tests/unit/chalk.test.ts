import { describe, expect, it } from 'vitest';
import { Chalk } from '../../src/render/chalk.ts';
import { generateTown } from '../../src/world/town.ts';
import { MAP } from '../../src/world/grid.ts';

const world = generateTown(1234);
const station = world.buildings.find(b => b.kind === 'station')!;

/** Is anything written on one face of any wall of the station? */
function written(chalk: Chalk, inside: boolean): boolean {
  for (let y = station.y; y <= station.y + station.l; y++)
    for (let x = station.x; x <= station.x + station.w; x++)
      for (const north of [true, false]) {
        const at = chalk.on(north, y * MAP + x, inside);
        if (!at) continue;
        for (let s = 0; s < 16; s++) for (let z = 0; z < 30; z++) if (at(s, z)) return true;
      }
  return false;
}

describe('names of the dead', () => {
  it('stand on the front of the base and in its rooms', () => {
    const chalk = new Chalk();
    expect(chalk.write(world, station, [])).toEqual([]);
    const changed = chalk.write(world, station, ['Nurten', 'Halil']);
    expect(changed.length).toBeGreaterThan(4);
    expect(written(chalk, false)).toBe(true);
    expect(written(chalk, true)).toBe(true);
  });

  it('are wiped off when the base moves on, and the old wall is painted again', () => {
    const chalk = new Chalk();
    const first = chalk.write(world, station, ['Nurten']);
    const other = world.buildings.find(b => b.kind !== 'station' && b.w >= 8 && b.l >= 8)!;
    const second = chalk.write(world, other, ['Nurten']);
    expect(second.slice(0, first.length)).toEqual(first);
    expect(written(chalk, false) || written(chalk, true)).toBe(false);
  });
});
