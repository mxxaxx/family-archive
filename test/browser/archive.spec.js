import {test, expect, button, card, choose, fillForm, firstPerson, fixture, household, inviteLink, joinAs, menu, signUp, startFamily, toast} from './helper.js';

test('a new account starts a family that is empty, then adds the first person', async ({open}) => {
  const page = await open();
  await signUp(page, 'Clara');
  await startFamily(page, 'Familie Berg');
  await expect(page.locator('#archive-name')).toHaveText('Familie Berg');
  await expect(page.locator('.tree-card')).toHaveCount(0);
  await page.locator('[data-nav=media]').click();
  await expect(page.locator('.media-empty')).toBeVisible();
  expect(await page.evaluate(() => ['people', 'families', 'items'].map(k => Object.keys(FA.state[k]).length))).toEqual([0, 0, 0]);
  await page.locator('[data-nav=tree]').click();
  await firstPerson(page, {first: 'Ida', last: 'Berg', born: '12.02.1921', died: '1994'});
  await expect(card(page, 'Ida Berg')).toContainText('1921–1994');
});

test('relatives, education and career are added and stay', async ({open}) => {
  const page = await open();
  await household(page);
  for (const [kind, first] of [['Add partner', 'Otto'], ['Add child', 'Karl'], ['Add parent', 'Wilhelmine']]) {
    await button(page, 'Edit tree').click();
    await page.locator('.tree-card', {hasText: 'Ida Berg'}).click();
    await button(page, kind).click();
    await fillForm(page, {first});
    await expect(card(page, first)).toBeVisible();
    await button(page, 'Done').click();
  }
  await button(page, 'Show the whole tree').click();
  await card(page, 'Karl').click();
  const person = page.locator('#view-person');
  await expect(person.locator('.person-relatives')).toContainText('Otto');
  await button(person, 'Add education or career').click();
  await fillForm(page, {what: 'Apprentice carpenter', where: 'Holzbau Petersen', from: '1966', to: '1969'});
  await button(person, 'Add career').click();
  await fillForm(page, {what: 'Boat builder', from: '1984'});
  await page.reload();
  await expect(person.locator('.person-path')).toContainText('Apprentice carpenter');
  await expect(person.locator('.person-path')).toContainText('1966–1969');
  await expect(person.locator('.person-path')).toContainText('Boat builder');
  await expect(page.locator('.tree-card')).toHaveCount(4);
});

test('a photo, a video and a document are uploaded, and the video can seek', async ({open}) => {
  const page = await open();
  await household(page);
  await card(page, 'Ida').click();
  for (const [name, file, shown] of [['Add photos', 'photo.jpg', '.media-photo img'], ['Add videos', 'film.webm', '.media-video img'], ['Add documents', 'letter.pdf', '.media-doc']]) {
    await choose(page, button(page.locator('#view-person'), name), fixture(file));
    await expect(page.locator('#view-person ' + shown)).toBeVisible();
  }
  await page.reload();
  await expect.poll(() => page.locator('#view-person .media-photo img').evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
  await page.locator('#view-person .media-photo').click();
  await expect.poll(() => page.locator('.media-big').evaluate(i => i.src.endsWith('-thumb') ? 0 : i.naturalWidth)).toBe(320);
  await page.keyboard.press('Escape');
  await page.locator('#view-person .media-doc').click();
  await expect(page.locator('.media-page canvas')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#view-person .media-video').click();
  const film = page.locator('dialog video');
  await film.evaluate(v => { v.muted = true; v.currentTime = 9; return v.play(); });
  await expect.poll(() => film.evaluate(v => v.currentTime)).toBeGreaterThan(9.1);
});

test('a deleted person comes back with undo, including the connections', async ({open}) => {
  const page = await open();
  await household(page);
  await card(page, 'Ida').click();
  await button(page, 'Add relative').click();
  await button(page, 'Add child').click();
  await fillForm(page, {first: 'Karl'});
  await card(page, 'Karl').click();
  await button(page.locator('#view-person'), 'Edit').click();
  await button(page.locator('dialog'), 'Delete').click();
  await expect(card(page, 'Karl')).toHaveCount(0);
  await button(toast(page), 'Undo').click();
  await card(page, 'Karl').click();
  await expect(page.locator('.person-relatives')).toContainText('Ida');
});

test('two people changing the same person at once both keep their change', async ({open}) => {
  const creator = await open();
  await household(creator);
  const editor = await joinAs(open, await inviteLink(creator, 'editor'), 'Emil');
  editor.expected.push(409); /* the server refuses the older change, the page repeats it on the new state */
  await card(editor, 'Ida').click();
  await button(editor.locator('#view-person'), 'Edit').click();
  await editor.locator('dialog [name=bio]').fill('Loved the sea.');
  await card(creator, 'Ida').click();
  await button(creator.locator('#view-person'), 'Edit').click();
  /* Emil must not hear of Clara's change before he saves */
  await editor.route('**/state?since=*', r => r.fulfill({status: 204}));
  await fillForm(creator, {birthplace: 'Lübeck'});
  await fillForm(editor, {});
  await expect(editor.locator('.person-story')).toHaveText('Loved the sea.');
  await expect(editor.locator('.person-head')).toContainText('Lübeck');
  await creator.reload();
  await expect(creator.locator('.person-story')).toHaveText('Loved the sea.');
});

test('a backup brings an emptied archive back', async ({open}, info) => {
  const page = await open(), zip = info.outputPath('backup.zip');
  await household(page);
  await card(page, 'Ida').click();
  await choose(page, button(page.locator('#view-person'), 'Add photos'), fixture('photo.jpg'));
  await expect(page.locator('.media-photo img')).toBeVisible();
  await menu(page, 'Save a backup');
  const download = page.waitForEvent('download');
  await button(page.locator('dialog'), 'Save').click();
  await (await download).saveAs(zip);
  await menu(page, 'Empty the archive');
  await button(page.locator('dialog'), 'Empty the archive').click();
  await expect(page.locator('.tree-empty h2')).toBeVisible();
  await menu(page, 'Restore a backup');
  await choose(page, button(page, 'Choose file'), zip);
  await button(page, 'Replace with this backup').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await card(page, 'Ida Berg').click();
  await page.locator('#view-person .media-photo').click();
  await expect.poll(() => page.locator('.media-big').evaluate(i => i.src.endsWith('-thumb') ? 0 : i.naturalWidth)).toBe(320);
});

test('German follows the browser, and the choice of a language stays', async ({open}) => {
  const page = await open({locale: 'de-DE'});
  await expect(button(page.locator('.acc-tabs'), 'Konto anlegen')).toBeVisible();
  await household(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.locator('nav')).toContainText('Stammbaum');
  await card(page, 'Ida').click();
  await expect(page.locator('#view-person')).toContainText('Ausbildung oder Beruf hinzufügen');
  await button(page, 'English').click();
  await page.reload();
  await expect(page.locator('#view-person')).toContainText('Add education or career');
});

for (const touch of [false, true]) test(`a phone ${touch ? 'with touch ' : ''}shows the tree, a person and all media without sideways scrolling`, async ({open}) => {
  const page = await open({viewport: {width: 390, height: 844}, hasTouch: touch, isMobile: touch}), press = l => touch ? l.tap() : l.click();
  const fits = async () => expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main>section:not([hidden]):not(#view-tree)')].map(e => e.scrollWidth - e.clientWidth))).not.toContainEqual(expect.not.closeTo(0, 0));
  await household(page);
  await page.reload();
  await expect(card(page, 'Ida')).toBeInViewport({ratio: 1});
  await press(card(page, 'Ida'));
  await expect(page.locator('#view-tree')).toBeHidden();
  await expect(page.locator('#view-person h2')).toHaveText('Ida Berg');
  await fits();
  await press(button(page, 'Add relative'));
  await press(button(page, 'Add child'));
  await fillForm(page, {first: 'Karl'});
  await press(button(page, 'Back to the tree'));
  await expect(card(page, 'Karl')).toBeInViewport({ratio: 1});
  await press(page.locator('[data-nav=media]'));
  await expect(page.locator('.media-empty')).toBeVisible();
  await fits();
});
