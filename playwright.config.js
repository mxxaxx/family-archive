import {defineConfig} from '@playwright/test';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

/* Playwright reads this file again in every worker; only the first reading makes the data folder. */
if (!process.env.BROWSER_TEST_DATA) {
  const dir = process.env.BROWSER_TEST_DATA = mkdtempSync(path.join(tmpdir(), 'archive-browser-'));
  process.on('exit', () => rmSync(dir, {recursive: true, force: true}));
}

export default defineConfig({
  testDir: 'test/browser',
  timeout: 60_000,
  expect: {timeout: 8000},
  fullyParallel: true,
  workers: 3,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {locale: 'en-GB', viewport: {width: 1280, height: 800}, actionTimeout: 10_000, trace: 'retain-on-failure'},
  /* The app itself, on a free port. TRUST_PROXY lets each test have its own address, so that they do not share the sign-up limit. */
  webServer: {
    command: 'node --disable-warning=ExperimentalWarning server/index.js',
    env: {PORT: '0', HOST: '127.0.0.1', DATA_DIR: process.env.BROWSER_TEST_DATA, TRUST_PROXY: '1', PUBLIC_URL: '', SMTP_URL: '', SIGNUPS: 'open'},
    wait: {stdout: /127\.0\.0\.1:(?<archive_port>\d+)/},
  },
});
