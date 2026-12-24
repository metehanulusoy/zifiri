import { defineConfig, devices } from '@playwright/test';

/** The tests play the finished game, freshly built. DIST puts it into another folder. */
const DIST = process.env.DIST ?? 'dist';
const CI = Boolean(process.env.CI);
const HOME = 'http://localhost:4173/';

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
  ],
  webServer: {
    command: `npx vite build --outDir ${DIST} && npx vite preview --port 4173 --strictPort --outDir ${DIST}`,
    url: HOME,
    reuseExistingServer: !CI,
  },
});
