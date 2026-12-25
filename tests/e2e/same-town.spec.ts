import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createState, openSim } from '../../src/sim/create.ts';
import { SYSTEMS } from '../../src/sim/index.ts';
import { generateTown } from '../../src/world/town.ts';
import { pack } from '../../tools/lib/page.ts';
import type * as Towns from '../towns.ts';
import { LIST } from '../towns.ts';
import { running } from './play.ts';

declare global {
  interface Window {
    /** tests/towns.ts, packed for the page. */
    list: typeof Towns;
  }
}

/** What the menu makes of 23 December 2026. */
const DAY = 20261223;

test('gives everybody the same town and the same happenings', async ({ page }) => {
  await page.goto(`./?seed=${DAY}&hour=7&debug=1`);
  await running(page);
  const there = await page.evaluate(() => {
    const { world: w, s } = window.zifiri!.sim!;
    return {
      ground: w.ground.join(''),
      region: w.region.join(''),
      building: w.building.join(),
      room: w.room.join(),
      props: w.props.map(p => [p.kind, p.x, p.y, p.rot].join()),
      gifts: JSON.stringify([...w.gifts]),
      spots: JSON.stringify(w.spots),
      events: s.story.events.map(e => [e.kind, e.at].join()),
    };
  });

  // The same work without a browser. What is true here and there is true in every browser of the test.
  const w = generateTown(DAY);
  const { s } = openSim(createState({ seed: DAY, mode: 'daily', difficulty: 'normal' }), w, SYSTEMS, true);
  expect(there.ground).toBe(w.ground.join(''));
  expect(there.region).toBe(w.region.join(''));
  expect(there.building).toBe(w.building.join());
  expect(there.room).toBe(w.room.join());
  expect(there.props).toEqual(w.props.map(p => [p.kind, p.x, p.y, p.rot].join()));
  expect(there.gifts).toBe(JSON.stringify([...w.gifts]));
  expect(there.spots).toBe(JSON.stringify(w.spots));
  expect(there.events.length).toBeGreaterThan(0);
  expect(there.events).toEqual(s.story.events.map(e => [e.kind, e.at].join()));
});

test('builds the hundred towns that are written down', async ({ page }, info) => {
  const known = JSON.parse(readFileSync(LIST, 'utf8')) as Record<string, string>;
  // An empty page: this is about the engine, not about the game around it.
  await page.addScriptTag({ content: await pack('tests/towns.ts', 'list', info.outputPath()) });
  expect(await page.evaluate(seeds => window.list.towns(seeds), Object.keys(known).map(Number))).toEqual(known);
});
