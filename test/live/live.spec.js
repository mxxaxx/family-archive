import {test, expect, button, card, choose, fillAccount, firstPerson, fixture, inviteLink, joinAs, menu, send, signUp, startFamily} from '../browser/helper.js';

/* One walk through the real site after deploying, before anyone uses it: it creates the very first account and cleans up its files.
   The accounts are left behind: empty the app.* tables afterwards and set a new app.meta.setup. See docs/architecture.md. */
test('the live site works from the first account to a removed member', async ({open}) => {
  const page = await open();
  await page.goto('#start-' + process.env.START_TOKEN);
  await fillAccount(page, 'Clara');
  await expect(page.locator('.acc-page-families')).toBeVisible({timeout: 20_000});
  await startFamily(page, 'Testfamilie'); await firstPerson(page, {first: 'Ida', last: 'Berg'});
  await card(page, 'Ida').click();
  for (const [name, file, shown] of [['Add photos', 'photo.jpg', '.media-photo img'], ['Add videos', 'film.webm', '.media-video img'], ['Add documents', 'letter.pdf', '.media-doc']]) {
    await choose(page, button(page.locator('#view-person'), name), fixture(file));
    await expect(page.locator('#view-person ' + shown)).toBeVisible();
  }
  await page.reload();
  await page.locator('#view-person .media-photo').click();
  await expect.poll(() => page.locator('.media-big').evaluate(i => /-thumb\?/.test(i.src) ? 0 : i.naturalWidth)).toBe(320);
  await page.keyboard.press('Escape'); await page.locator('#view-person .media-video').click();
  const film = page.locator('dialog video');
  await film.evaluate(v => { v.muted = true; v.currentTime = 9; return v.play(); });
  await expect.poll(() => film.evaluate(v => v.currentTime)).toBeGreaterThan(9.1);
  await page.keyboard.press('Escape'); await page.locator('#view-person .media-doc').click();
  await expect(page.locator('.media-page canvas')).toBeVisible(); await page.keyboard.press('Escape');

  const viewer = await joinAs(open, await inviteLink(page, 'viewer'), 'Vera');
  await expect(card(viewer, 'Ida')).toBeVisible(); await expect(button(viewer, 'Edit tree')).toHaveCount(0);
  /* Someone without an invitation asks to join with the family code */
  const guest = await open(), code = await page.evaluate(async () => (await FA.api('GET', `/families/${FA.family.id}/members`)).code);
  await signUp(guest, 'Gustav'); await guest.locator('[name=join]').fill(code); await button(guest, 'Ask to join').click(); await expect(guest.locator('.acc-waiting')).toContainText('waiting for an answer');
  await menu(page, 'Family members'); await button(page, 'Accept: Gustav').click(); await expect(card(guest, 'Ida')).toBeVisible({timeout: 40_000}); await page.keyboard.press('Escape');
  viewer.expected.push(403, 404);
  expect(await send(viewer, 'POST', '/changes', {base: 1, put: {}, del: {}})).toBe(403);
  const family = await page.evaluate(async () => { const id = FA.family.id, {members} = await FA.api('GET', `/api/families/${id}/members`);
    await FA.api('DELETE', `/api/families/${id}/members/${members.find(m => m.name === 'Vera').id}`); return id; });
  expect(await send(viewer, 'GET', '/state')).toBe(404);
  await page.evaluate(id => FA.api('DELETE', '/api/families/' + id, {name: 'Testfamilie'}), family);
});
