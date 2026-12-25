import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30_000,
    // Some tests build dozens of towns first, on a machine that is busy with the others.
    hookTimeout: 60_000,
  },
});
