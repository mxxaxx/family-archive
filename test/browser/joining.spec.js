import {test, expect, PASSWORD, button, card, household, inviteLink, joinAs, menu, newUsername, refresh, send, signUp, toast, username} from './helper.js';

const POLL = {timeout: 40_000};
const members = async page => { await menu(page, 'Family members'); await expect(page.locator('.acc-members li').first()).toBeVisible(); };
const closeSheet = page => page.locator('dialog[open] .sheet-head .icon-btn').last().click();
const ask = async (page, text) => { await page.locator('[name=join]').fill(text); await button(page, 'Ask to join').click(); };
const waiting = page => page.locator('.acc-waiting');
const search = async (page, name) => { await page.locator('dialog [name=username]').fill(name); await button(page, 'Search').click(); };
/* The creator offers a place to someone with an account */
const offer = async (page, name, role = 'viewer') => { await members(page); await button(page, 'Add someone').click(); await search(page, name); await page.locator(`dialog input[value=${role}]`).check(); await button(page, 'Send invitation').click(); };

test('signing up suggests a username and checks it while typing', async ({open}) => {
  const page = await open(); page.expected.push(409); await button(page, 'Create account').click();
  await expect(page).toHaveURL(/#signup$/);
  await page.locator('[name=name]').fill('Jörg Groß'); await expect(page.locator('[name=username]')).toHaveValue('joerg.gross');
  await page.locator('[name=username]').fill('jo erg'); await expect(page.locator('.acc-paper')).toContainText('Spaces are not possible here');
  await page.locator('[name=username]').fill('admin'); await page.locator('[name=name]').fill('Jörg'); await expect(page.locator('[name=username]')).toHaveValue('admin'); /* the own choice stays */
  await page.locator('[name=email]').fill(newUsername('j') + '@example.org'); await page.locator('[name=password]').fill(PASSWORD); await page.locator('.acc-paper [type=submit]').click();
  await expect(page.locator('.acc-paper')).toContainText('This username is not available'); await expect(page.locator('[name=username]')).toBeFocused();
});

test('someone joins with the family code after the creator accepts', async ({open}) => {
  const creator = await open(), page = await open(); page.expected.push(404); await household(creator); await signUp(page, 'Gustav');
  await members(creator); const code = await creator.getByLabel('Family code', {exact: true}).inputValue(); await closeSheet(creator);
  await ask(page, 'ZZZZ-ZZZZ'); await expect(page.locator('.acc-paper')).toContainText('No family was found');
  await ask(page, code.toLowerCase().replace('-', ' ')); await expect(waiting(page)).toContainText('Request sent, waiting for an answer');
  await expect(page.locator('body')).not.toContainText('Berg');
  await refresh(creator); await expect(creator.locator('#menu-button .badge')).toContainText('1');
  await creator.locator('#menu-button').click(); await expect(creator.locator('.menu-list button', {hasText: 'Family members'}).locator('.badge')).toContainText('1'); await creator.keyboard.press('Escape');
  await members(creator); await creator.getByLabel('Role for Gustav').selectOption('editor'); await button(creator, 'Accept: Gustav').click();
  await expect(creator.getByLabel('Role of Gustav')).toHaveValue('editor'); await closeSheet(creator); await expect(creator.locator('#menu-button .badge')).toHaveCount(0);
  await expect(card(page, 'Ida')).toBeVisible(POLL); await expect(button(page, 'Edit tree')).toBeVisible(); /* by itself */
});

test('a request by username can be withdrawn, and a declined one looks unchanged', async ({open}) => {
  const creator = await open(), page = await open(); await household(creator); await signUp(page, 'Gustav');
  const name = '@' + await username(creator);
  await ask(page, name); await expect(waiting(page)).toContainText(name);
  await button(page, 'Withdraw: ' + name).click(); await expect(waiting(page)).toHaveCount(0);
  await ask(page, name); await expect(waiting(page)).toContainText(name);
  await members(creator); await button(creator, 'Decline: Gustav').click(); await expect(toast(creator)).toHaveText('Request declined');
  await expect(creator.locator('.acc-members')).not.toContainText('Gustav');
  await page.reload(); await expect(waiting(page)).toContainText('Request sent, waiting for an answer');
});

test('search finds only the exact username, and an offer can be accepted', async ({open}) => {
  const creator = await open(), page = await open(); creator.expected.push(404); await household(creator); await signUp(page, 'Gustav');
  const name = await username(page); await members(creator); await button(creator, 'Add someone').click();
  await creator.locator('dialog [name=username]').fill(name.slice(0, -1)); await expect(creator.locator('.acc-found')).toHaveCount(0);
  await button(creator, 'Search').click(); await expect(creator.locator('dialog').last()).toContainText('There is nobody with this username');
  await search(creator, '@' + name.toUpperCase()); await expect(creator.locator('.acc-found')).toContainText('Gustav');
  await creator.locator('dialog [value=editor]').check(); await button(creator, 'Send invitation').click();
  await expect(creator.locator('.acc-members')).toContainText(`@${name}, Can edit, no answer yet`);
  await page.reload(); await expect(page.locator('.acc-asks')).toContainText('Berg'); await button(page, 'Accept: Berg').click();
  await expect(card(page, 'Ida')).toBeVisible(); await expect(button(page, 'Edit tree')).toBeVisible();
});

test('an offer shows on the menu, and can be declined or withdrawn', async ({open}) => {
  const creator = await open(), page = await open(); await household(creator); await household(page, 'Lund', 'Nils'); const name = await username(page);
  await offer(creator, name); await page.reload(); await expect(page.locator('#menu-button .badge')).toContainText('1');
  await page.locator('#menu-button').click(); const entry = page.locator('.menu-list button', {hasText: 'Switch family'}); await expect(entry.locator('.badge')).toContainText('1'); await entry.click();
  await button(page, 'Decline: Berg').click(); await expect(page.locator('.acc-asks')).toHaveCount(0);
  await closeSheet(creator); await offer(creator, name); await page.reload(); await expect(page.locator('.acc-asks')).toContainText('Berg');
  await button(creator, 'Withdraw: Clara').click(); await expect(toast(creator)).toHaveText('Invitation withdrawn');
  page.expected.push(410); await button(page, 'Accept: Berg').click(); await expect(toast(page)).toHaveText('This invitation was withdrawn in the meantime.'); await expect(page.locator('.acc-asks')).toHaveCount(0);
});

test('an admin looks after editors and viewers, but not the family itself', async ({open}) => {
  const creator = await open(); await household(creator);
  const admin = await joinAs(open, await inviteLink(creator, 'viewer'), 'Adam'); await joinAs(open, await inviteLink(creator, 'viewer'), 'Vera');
  await members(creator); await creator.getByLabel('Role of Adam').selectOption('admin'); await expect(toast(creator)).toHaveText('Adam is an admin now'); await closeSheet(creator);
  await refresh(admin); await expect(button(admin, 'Edit tree')).toBeVisible();
  await admin.locator('#menu-button').click(); await expect(admin.locator('.menu-list')).not.toContainText(/Restore|Empty|Rename|Delete family/); await admin.keyboard.press('Escape');
  await members(admin); const sheet = admin.locator('.acc-members'); await expect(admin.getByLabel('Family code', {exact: true})).toBeVisible();
  await expect(button(admin, 'New code')).toHaveCount(0); await expect(button(admin, 'Hand over the family')).toHaveCount(0); await expect(button(admin, 'Leave family')).toBeVisible();
  await expect(sheet.locator('.acc-tools')).toHaveCount(1); await expect(admin.getByLabel('Role of Vera').locator('option')).toHaveText(['Can edit', 'Can view']);
  await admin.getByLabel('Role of Vera').selectOption('editor'); await expect(toast(admin)).toHaveText('Vera can edit now');
  await button(admin, 'Remove Vera').click(); await button(admin, 'Remove').click(); await expect(sheet).not.toContainText('Vera');
  admin.expected.push(403); expect(await send(admin, 'PATCH', '', {name: 'Mine'})).toBe(403); expect(await send(admin, 'POST', '/code')).toBe(403);
});

test('after handing over, the old creator is an admin', async ({open}) => {
  const creator = await open(); await household(creator); const next = await joinAs(open, await inviteLink(creator, 'viewer'), 'Nora');
  await members(creator); await button(creator, 'Hand over the family').click(); await expect(creator.locator('dialog').last()).toContainText('you become an admin');
  await creator.getByLabel('Hand over to').selectOption({label: 'Nora'}); await creator.locator('dialog [name=password]').fill(PASSWORD); await button(creator, 'Hand over').click();
  await expect(toast(creator)).toHaveText('Nora is the creator now'); await members(creator); await expect(creator.locator('.acc-members li', {hasText: '(you)'})).toContainText('Admin'); await expect(button(creator, 'Add someone')).toBeVisible();
  await refresh(next); await expect(toast(next)).toHaveText('This family is now yours to manage.'); await members(next); await expect(next.getByLabel('Role of Clara')).toHaveValue('admin');
});

test('a pasted invitation is opened, and a new code replaces the old one', async ({open}) => {
  const creator = await open(), page = await open(); await household(creator); const link = await inviteLink(creator, 'viewer');
  await members(creator); const old = await creator.getByLabel('Family code', {exact: true}).inputValue(); await button(creator, 'New code').click(); await button(creator.locator('dialog').last(), 'New code').click();
  await expect(toast(creator)).toContainText('The new code is'); await expect(creator.getByLabel('Family code', {exact: true})).not.toHaveValue(old);
  await signUp(page, 'Gustav'); page.expected.push(404); await ask(page, old); await expect(page.locator('.acc-paper')).toContainText('No family was found');
  await page.locator('[name=join]').fill('Here is your invitation: ' + link); await button(page, 'Join as Gustav').click(); await expect(card(page, 'Ida')).toBeVisible();
});

test('the username can be changed', async ({open}) => {
  const page = await open(), other = await open(); await signUp(page, 'Gustav'); await signUp(other, 'Vera'); const taken = await username(other), next = newUsername('gus');
  await menu(page, 'Gustav'); await page.locator('.menu-list button', {hasText: 'Change username'}).click(); const input = page.locator('dialog [name=username]');
  await input.fill('x!'); await expect(page.locator('dialog')).toContainText('“!” is not possible here');
  page.expected.push(409); await input.fill(taken); await button(page, 'Save').click(); await expect(page.locator('dialog')).toContainText('This username is not available');
  await input.fill('@' + next.toUpperCase()); await button(page, 'Save').click(); await expect(toast(page)).toHaveText(`Your username is @${next} now`); await expect(page.locator('.acc-intro')).toContainText('@' + next);
});
