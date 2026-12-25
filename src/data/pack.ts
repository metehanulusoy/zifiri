/**
 * The eighth night has a shape of its own. Its third wave gathers all around the house as soon as the second has
 * started, stands there just outside the light and waits, until one of them screams and all of them come at once.
 * The night costs what it cost before (NIGHTS); this only says how it is spent.
 */
export const PACK = {
  night: 8,
  /** Seconds after nightfall at which the waves come, and their shares of the budget in percent. */
  at: [8, 40, 110, 152, 196],
  shares: [14, 12, 34, 14, 26],
  /** Which of them waits, counted from 0, from how many sides it comes, and where it stands. */
  wave: 2,
  ways: 5,
  ring: [240, 330],
  /** So many seconds before the scream everybody has seen that they stand there and do not come. */
  noticed: 32,
} as const;
