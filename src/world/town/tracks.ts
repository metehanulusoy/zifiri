import { Ground } from '../grid.ts';
import type { Site } from './site.ts';
import { layTrack, type Track } from './streets.ts';
import { Use } from './site.ts';

const { Dirt, Gravel, Mud } = Ground;

const track = (half: number, ground: number, sway: number, ...points: [number, number][]): Track => ({
  points,
  half,
  ground,
  sway,
  use: Use.Way,
});

/** Wide enough for the truck. */
const cart = (ground: number, ...points: [number, number][]): Track => track(1.25, ground, 1.8, ...points);
const foot = (ground: number, ...points: [number, number][]): Track => track(0.55, ground, 1.6, ...points);

/**
 * Forest roads and footpaths. Every region has at least two ways in, so a walk is never simply
 * there and back, and nobody is caught in a dead end.
 */
const TRACKS: readonly Track[] = [
  // Up the hill to the mast, in bends.
  cart(
    Dirt,
    [37, 150],
    [28, 145],
    [23, 133],
    [30, 121],
    [24, 109],
    [31, 99],
    [40, 92],
    [36, 83],
    [24, 81],
    [18, 73],
    [27, 68],
    [33, 69],
  ),
  cart(Dirt, [57, 101], [48, 97], [40, 92]),
  // Through the forest to the closed gate.
  cart(Mud, [157, 197], [168, 204], [181, 210], [196, 211], [206, 217], [214, 225], [221, 225]),
  // Round the lake.
  cart(Dirt, [150, 169], [163, 171], [178, 166], [194, 166], [208, 163], [224, 163]),
  cart(Dirt, [224, 163], [228, 156], [226, 151]),
  foot(Dirt, [181, 210], [182, 202], [186, 197]),
  foot(Dirt, [186, 197], [190, 206], [204, 205], [222, 206], [232, 205]),
  // The jetty: planks begin where the lake does.
  foot(Dirt, [206, 205], [206, 193]),
  // Tea terraces, with a footbridge to the houses.
  cart(Gravel, [121, 216], [112, 219], [103, 215], [92, 219], [80, 213], [68, 218], [60, 212]),
  foot(Gravel, [81, 198], [80, 206], [80, 213]),
  foot(Dirt, [103, 215], [100, 228], [90, 236], [74, 233], [64, 226], [60, 212]),
  foot(Dirt, [123, 175], [122, 187], [120, 198], [120, 214]),
  foot(Dirt, [128, 230], [120, 238], [108, 238], [100, 228]),
  // Behind the school to the pass.
  cart(Dirt, [113, 100], [112, 88], [113, 74], [112, 60], [118, 53], [128, 51], [138, 50]),
  // From the hospital to the checkpoint and back to the market.
  foot(Dirt, [182, 42], [170, 36], [158, 34], [146, 34]),
  foot(Dirt, [190, 68], [184, 80], [172, 88], [165, 97]),
  // Shortcut behind the works.
  foot(Dirt, [203, 150], [192, 158], [178, 166]),
];

export function layTracks(s: Site): void {
  TRACKS.forEach((t, k) => layTrack(s, t, s.w.seed + 40 + k));
}
