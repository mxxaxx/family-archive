import {test, expect, PASSWORD, button, card, fillAccount, fillForm, firstPerson, household, inviteLink, joinAs, menu, newEmail, send, signUp, startFamily, toast} from './helper.js';

const POLL = {timeout: 40_000}; /* the page looks for news every 30 seconds */
const members = page => menu(page, 'Family members');

test('an invited editor joins with a new account and can change the tree', async ({open}) => {
  const creator = await open();
  await household(creator);
  const editor = await joinAs(open, await inviteLink(creator, 'editor'), 'Emil');
  await card(editor, 'Ida').click();
  await button(editor.locator('#view-person'), 'Edit').click();
  await fillForm(editor, {born: '1921'});
  await expect(card(creator, 'Ida')).toContainText('1921', POLL);
  await editor.locator('#menu-button').click();
  await expect(editor.locator('.menu-list')).toContainText('Save a backup');
  await expect(editor.locator('.menu-list')).not.toContainText(/Restore|Empty|Rename|Delete family/);
});

test('an invited viewer sees everything but no edit controls, and the server refuses writes', async ({open}) => {
  const creator = await open();
  await household(creator);
  const viewer = await joinAs(open, await inviteLink(creator, 'viewer'), 'Vera');
  viewer.expected.push(403);
  await expect(button(viewer, 'Find a person')).toBeVisible();
  await expect(button(viewer, 'Edit tree')).toBeHidden();
  await card(viewer, 'Ida').click();
  await expect(viewer.locator('#view-person h2')).toHaveText('Ida Berg');
  await expect(viewer.locator('#view-person').getByRole('button', {name: /add|edit|delete/i})).toHaveCount(0);
  await viewer.locator('[data-nav=media]').click();
  await expect(viewer.locator('#view-media').getByRole('button', {name: /add/i})).toHaveCount(0);
  const none = {people: {}, families: {}, items: {}};
  expect(await send(viewer, 'POST', '/changes', {base: 1, put: none, del: {people: [], families: [], items: []}})).toBe(403);
  expect(await send(viewer, 'POST', '/uploads', {files: [{id: 'photo1', size: 1}]})).toBe(403);
  expect(await send(viewer, 'POST', '/invites', {role: 'editor'})).toBe(403);
  expect(await send(viewer, 'PATCH', '', {name: 'Mine'})).toBe(403);
});

test('a viewer who becomes an editor can edit without reloading', async ({open}) => {
  const creator = await open();
  await household(creator);
  const viewer = await joinAs(open, await inviteLink(creator, 'viewer'), 'Vera');
  await expect(button(viewer, 'Edit tree')).toBeHidden();
  await members(creator);
  await creator.getByLabel('Role of Vera').selectOption('editor');
  await expect(toast(creator)).toHaveText('Vera can edit now');
  await expect(button(viewer, 'Edit tree')).toBeVisible(POLL);
  await button(viewer, 'Edit tree').click();
  await button(viewer, 'Add person').click();
  await fillForm(viewer, {first: 'Karl'});
  await expect(card(viewer, 'Karl')).toBeVisible();
});

test('a removed member is locked out', async ({open}) => {
  const creator = await open();
  await household(creator);
  const editor = await joinAs(open, await inviteLink(creator, 'editor'), 'Emil');
  editor.expected.push(404);
  await members(creator);
  await button(creator, 'Remove Emil').click();
  await button(creator, 'Remove').click();
  await expect(toast(creator)).toHaveText('Emil removed');
  expect(await send(editor, 'POST', '/changes', {base: 1, put: {}, del: {}})).toBe(404);
  await expect(editor.locator('.acc-page-families')).toBeVisible(POLL);
  await expect(editor.locator('.tree-card:visible')).toHaveCount(0);
  await expect(editor.locator('body')).not.toContainText('Berg');
});

test('someone with an account accepts an invitation by signing in', async ({open}) => {
  const creator = await open(), other = await open();
  await household(creator);
  const email = await signUp(other, 'Emil');
  await other.locator('.acc-who .acc-link').click();
  await expect(other.locator('.acc-page-welcome')).toBeVisible();
  await other.goto(await inviteLink(creator, 'viewer'));
  await button(other.locator('.acc-tabs'), 'Sign in').click();
  await other.locator('[name=email]').fill(email);
  await other.locator('[name=password]').fill(PASSWORD);
  await button(other, 'Sign in and join').click();
  await expect(card(other, 'Ida')).toBeVisible();
});

test('an invitation can be accepted with another account than the one signed in', async ({open}) => {
  const creator = await open();
  await household(creator);
  const link = await inviteLink(creator, 'viewer');
  await creator.goto(link);
  await button(creator, 'Open family').click(); /* the creator does not use the link up */
  const page = await open();
  await signUp(page, 'Paul');
  await page.goto(link);
  await expect(button(page, 'Join as Paul')).toBeVisible();
  await button(page, 'Use another account').click();
  await button(page.locator('.acc-tabs'), 'Create account').click();
  await fillAccount(page, 'Vera', newEmail('Vera'));
  await expect(card(page, 'Ida')).toBeVisible();
  await members(creator);
  await expect(creator.locator('.acc-members')).toContainText('Vera');
  await expect(creator.locator('.acc-members')).not.toContainText('Paul');
});

test('two families stay separate, and switching between them works', async ({open}) => {
  const page = await open();
  await household(page, 'Berg', 'Ida');
  await menu(page, 'Switch family');
  await button(page, 'Start a new family').click();
  await startFamily(page, 'Lund');
  await expect(page.locator('.tree-card')).toHaveCount(0);
  await firstPerson(page, {first: 'Nils'});
  for (const [family, here, away] of [['Berg', 'Ida', 'Nils'], ['Lund', 'Nils', 'Ida']]) {
    await menu(page, 'Switch family');
    await page.locator('.acc-families button', {hasText: family}).click();
    await expect(page.locator('#archive-name')).toHaveText(family);
    await expect(card(page, here)).toBeVisible();
    await expect(card(page, away)).toHaveCount(0);
  }
  await page.reload();
  await expect(card(page, 'Nils')).toBeVisible();
});
