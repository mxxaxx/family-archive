import {test as base, expect} from '@playwright/test';
import {fileURLToPath} from 'node:url';

export {expect};
export const PASSWORD = 'linden fern harbour';
export const fixture = name => fileURLToPath(new URL('./fixtures/' + name, import.meta.url));
let nth = 0;
const unique = () => `${process.pid}-${Date.now().toString(36)}-${nth++}`;
export const newUsername = name => `${name.toLowerCase()}-${unique()}`.slice(0, 30);
export const newEmail = name => `${name.toLowerCase()}-${unique()}@example.org`;

/* open(options) → a page in its own browser context, like another person on another device.
   After each test: no script errors, no console errors (CSP violations are console errors), no request to another host.
   page.expected: refusals that the test provokes on purpose, as status codes. site: another stack than the shared one. */
export const test = base.extend({
  site: [process.env.ARCHIVE_SITE || `http://127.0.0.1:${process.env.ARCHIVE_PORT}/family-archive/`, {option: true}],
  open: async ({browser, site: url}, use) => {
    const problems = [], contexts = [];
    await use(async (options = {}) => {
      const context = await browser.newContext({baseURL: url, ...options});
      contexts.push(context); const page = await context.newPage(); page.expected = [];
      page.on('pageerror', e => problems.push(e.stack));
      page.on('console', m => { if (m.type() === 'error' && !page.expected.some(s => m.text().includes(`status of ${s} `))) problems.push(`${m.text()} ${m.location().url}`); });
      page.on('request', r => { const api = process.env.ARCHIVE_API_PORT, live = process.env.LIVE && /^https:\/\/[a-z0-9]+\.supabase\.co\//.test(r.url()); if (!live && !r.url().startsWith(url) && !(api && r.url().startsWith(`http://127.0.0.1:${api}/`)) && !/^(blob|data):/.test(r.url())) problems.push('Request to another host: ' + r.url()); });
      await page.goto('./'); return page;
    });
    for (const c of contexts) await c.close();
    expect(problems).toEqual([]);
  },
});

export const button = (page, name) => page.getByRole('button', {name, exact: true});
export const card = (page, name) => page.locator('.tree-card', {hasText: name});
export const toast = page => page.locator('.toast');
export const menu = async (page, name) => { await page.locator('#menu-button').click(); await page.locator('.menu-list button', {hasText: name}).click(); };

export async function fillAccount(page, name, email = newEmail(name)) {
  await page.locator('[name=name]').fill(name); await page.locator('[name=username]').fill(newUsername(name)); await page.locator('[name=email]').fill(email); await page.locator('[name=password]').fill(PASSWORD);
  await page.locator('.acc-paper [type=submit]').click(); return email;
}
export async function signUp(page, name) { await page.locator('.acc-page-welcome .btn.main').click(); await expect(page.locator('.acc-page-signup')).toBeVisible(); const email = await fillAccount(page, name); await expect(page.locator('.acc-page-families')).toBeVisible(); return email; }
export async function startFamily(page, name) { const form = page.locator('.acc-form', {has: page.locator('[name=name]')}); await form.locator('[name=name]').fill(name); await form.locator('[type=submit]').click(); await expect(page.locator('.tree-empty h2')).toBeVisible(); }

/* The open form: {first: 'Karl', born: '1950'} */
export async function fillForm(page, values) { for (const k in values) await page.locator(`dialog [name=${k}]`).fill(values[k]); await page.locator('dialog [data-save]').click(); await expect(page.locator('dialog[open]')).toHaveCount(0); }
export async function firstPerson(page, values) { await page.locator('.tree-empty .btn').click(); await fillForm(page, values); await expect(card(page, values.first)).toBeVisible(); }
/* A signed-in creator with a family and one person in it */
export async function household(page, name = 'Berg', first = 'Ida') { const email = await signUp(page, 'Clara'); await startFamily(page, name); await firstPerson(page, {first, last: name}); return email; }

export async function inviteLink(page, role) {
  await menu(page, 'Family members'); await button(page, 'Add someone').click(); await button(page, 'By link').click(); await page.locator(`dialog input[value=${role}]`).check();
  await button(page, 'Create link').click(); const link = await page.getByLabel('Invitation link', {exact: true}).inputValue();
  await button(page, 'Done').click(); await page.locator('dialog[open] .sheet-head .icon-btn').click(); return link;
}
/* Opens the link as a new person and creates an account on the invitation page */
export async function joinAs(open, link, name) { const page = await open(); await page.goto(link); await fillAccount(page, name); await expect(toast(page)).toContainText('You now belong to'); return page; }

export async function choose(page, trigger, file) { const chooser = page.waitForEvent('filechooser'); await trigger.click(); await (await chooser).setFiles(file); }
/* A change sent straight to the server, past the page. → status code */
export const send = (page, method, path, body) => page.evaluate(async ([method, path, body]) =>
  (await fetch(`${FA_CONFIG.api}/families/${FA.family.id}${path}`, {method, headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('family-archive-token')}, ...(body && {body: JSON.stringify(body)})})).status, [method, path, body]);
export const username = page => page.evaluate(() => FA.me.user.username);
/* Looks for news now instead of at the next poll */
export const refresh = page => page.evaluate(() => dispatchEvent(new Event('focus')));
