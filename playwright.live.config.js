import {defineConfig} from '@playwright/test';

/* The live site instead of a local one: PAGE=https://.../family-archive/ START_TOKEN=... npx playwright test -c playwright.live.config.js */
process.env.ARCHIVE_SITE = process.env.PAGE; process.env.LIVE = '1';
export default defineConfig({testDir: 'test/live', timeout: 180_000, expect: {timeout: 20_000}, reporter: 'list', use: {locale: 'en-GB', viewport: {width: 1280, height: 800}, actionTimeout: 20_000}});
