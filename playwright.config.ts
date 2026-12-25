import { defineConfig, devices } from '@playwright/test';

/**
 * The tests play the finished game, freshly built. For runs side by side DIST and PORT put it somewhere else,
 * and BUILT=1 takes what is there already: two builds at the same time get in each other's way.
 */
const DIST = process.env.DIST ?? 'dist';
const PORT = process.env.PORT ?? '4173';
const BUILD = process.env.BUILT ? '' : `npx vite build --outDir ${DIST} && `;
const CI = Boolean(process.env.CI);
const HOME = `http://localhost:${PORT}/`;
/** Firefox is a third large download, so on a computer of one's own it only takes part when asked for. */
const FIREFOX = CI || Boolean(process.env.FIREFOX);

export default defineConfig({
  testDir: 'tests/e2e',
  // One minute of play, and starting the town takes its time on a small machine without a graphics card.
  timeout: 240_000,
  expect: { timeout: 20_000 },
  // Side by side they would take the time from each other that the game needs to run at full speed.
  workers: 1,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: HOME,
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    // A trace costs a whole processor core, which the game needs itself. Only a test that failed gets one.
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'safari', use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 720 } } },
    ...(FIREFOX
      ? [{ name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 720 } } }]
      : []),
  ],
  webServer: {
    command: `${BUILD}npx vite preview --port ${PORT} --strictPort --outDir ${DIST}`,
    url: HOME,
    reuseExistingServer: !CI,
  },
});
