import {test as base, expect, PASSWORD, button, card, choose, fillAccount, fixture, household, inviteLink, joinAs, menu, toast} from './helper.js';
import {pageServer, startStack, stopPostgres} from '../stack.js';

/* A site of its own, where the first person is the owner */
const test = base.extend({
  stack: async ({}, use) => {
    const stack = await startStack({config: {dev: true, quota: 200_000}}), page = pageServer(stack.api); await new Promise(done => page.listen(0, '127.0.0.1', done));
    process.env.ARCHIVE_API_PORT = new URL(stack.base).port; stack.page = `http://127.0.0.1:${page.address().port}/family-archive/`;
    await use(stack); page.closeAllConnections(); page.close(); await stack.stop(); await stopPostgres();
  },
  site: async ({stack}, use) => use(stack.page),
});

test('the owner helps someone sign in again, and can stop new sign-ups', async ({open}) => {
  const owner = await open(), late = await open(); await household(owner);
  await expect(button(late, 'Create account')).toBeVisible(); await menu(owner, 'Stop new sign-ups'); await expect(toast(owner)).toHaveText('Only people with an invitation can sign up now');
  await late.goto('#signup'); await late.reload(); await expect(late.locator('.acc-paper')).toContainText('You need an invitation');
  const viewer = await joinAs(open, await inviteLink(owner, 'viewer'), 'Vera'), email = await viewer.evaluate(() => FA.me.user.email);
  await viewer.locator('#menu-button').click(); await expect(viewer.locator('.menu-list')).not.toContainText('Help someone'); await expect(viewer.locator('dialog')).not.toContainText('Space used'); await viewer.keyboard.press('Escape');
  await button(late, 'Sign in').click(); await button(late, 'Forgot your password?').click(); await expect(late.locator('.acc-paper')).toContainText('Ask the person who runs this site');
  owner.expected.push(404); await menu(owner, 'Help someone sign in again');
  await owner.locator('dialog [name=email]').fill('nobody@example.org'); await button(owner, 'Create link').click(); await expect(owner.locator('dialog')).toContainText('There is no account with this email.');
  await owner.locator('dialog [name=email]').fill(email); await button(owner, 'Create link').click();
  const link = await owner.getByLabel('Link for a new password').inputValue(); expect(link).toContain('/family-archive/#reset-');
  await late.goto(link); await late.locator('[name=password]').fill('another ' + PASSWORD); await button(late, 'Save password').click(); await expect(card(late, 'Ida')).toBeVisible();
  viewer.expected.push(401); await viewer.evaluate(() => dispatchEvent(new Event('focus'))); await viewer.reload(); await expect(viewer.locator('.acc-page-welcome')).toBeVisible();
});

test('expired addresses are renewed, copies can be saved, and a full site says so', async ({open, stack}) => {
  const page = await open(); page.expected.push(400, 413); await household(page); await card(page, 'Ida').click();
  await choose(page, button(page.locator('#view-person'), 'Add photos'), fixture('photo.jpg')); const photo = page.locator('#view-person .media-photo img'); await expect(photo).toBeVisible();
  const shown = () => expect.poll(() => photo.evaluate(i => i.naturalWidth)).toBeGreaterThan(0); await shown(); const before = await photo.evaluate(i => i.src);
  await page.reload(); await shown(); expect(await photo.evaluate(i => i.src)).toBe(before); /* the same address, so the browser's copy is used */
  stack.expireLinks(); await page.evaluate(() => caches?.keys()); await page.context().newCDPSession(page).then(c => c.send('Network.clearBrowserCache')); await page.reload(); await shown(); expect(await photo.evaluate(i => i.src)).not.toBe(before);
  await page.locator('#view-person .media-photo').click(); await expect(page.locator('.media-big')).toBeVisible();
  const saved = page.waitForEvent('download'); await button(page, 'Save a copy').click(); expect((await saved).suggestedFilename()).toBe('photo.jpg'); await page.keyboard.press('Escape');
  await page.locator('#menu-button').click(); await expect(page.locator('dialog')).toContainText(/Space used: \d+ KB of 200 KB/); await page.keyboard.press('Escape');
  await choose(page, button(page.locator('#view-person'), 'Add documents'), {name: 'big.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(199_000)}); await expect(toast(page)).toContainText('there is no free space left for this family');
  await choose(page, button(page.locator('#view-person'), 'Add documents'), {name: 'huge.bin', mimeType: 'application/octet-stream', buffer: Buffer.alloc(50_000_001)}); await expect(toast(page)).toContainText('50 MB');
});
