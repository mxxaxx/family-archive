import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: 'test/browser',
  timeout: 90_000,
  expect: {timeout: 8000},
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {locale: 'en-GB', viewport: {width: 1280, height: 800}, actionTimeout: 10_000, trace: 'retain-on-failure'},
  /* The page below /family-archive/, as on GitHub Pages, and a small Supabase on another port */
  webServer: {
    command: 'node test/stack.js',
    env: {SIGNUPS: 'open'},
    gracefulShutdown: {signal: 'SIGTERM', timeout: 3000},
    wait: {stdout: /127\.0\.0\.1:(?<archive_port>\d+)\/family-archive\/ .*127\.0\.0\.1:(?<archive_api_port>\d+)/},
  },
});
