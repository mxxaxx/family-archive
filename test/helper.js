import {after} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {startStack, stopPostgres} from './stack.js';

export const PASSWORD = 'correct horse battery', ORIGIN = 'https://mxxaxx.github.io';
const many = Object.fromEntries(['login', 'loginEmail', 'password', 'signup', 'reset', 'look', 'link', 'find', 'findIp', 'request', 'requestIp'].map(k => [k, [1000, 60]]));
after(stopPostgres);
export const until = async (check, what) => { for (let i = 0; i < 400; i++) { if (await check()) return; await wait(10); } assert.fail('never happened: ' + what); };

/* The function with its own database and storage. t: test context, which cleans up. */
export async function start(t, config = {}, more = {}) {
  const site = await startStack({config: {signups: 'open', sweepLook: 0, ...config, limits: {...many, ...config.limits}}, ...more});
  t.after(() => site.stop());

  function client() {
    const me = {token: '', async raw(method, url, {body, headers = {}} = {}) {
      return fetch(site.api + url, {method, body, headers: {origin: ORIGIN, ...me.token && {authorization: 'Bearer ' + me.token}, ...headers}, ...body instanceof ReadableStream && {duplex: 'half'}});
    }, async call(method, url, body) {
      const res = await me.raw(method, url, method === 'GET' ? {} : {body: JSON.stringify(body ?? {}), headers: {'content-type': 'application/json'}});
      const text = await res.text(), r = {status: res.status, headers: res.headers, ...text && JSON.parse(text)};
      if (r.token && !url.includes('invites') && url !== '/reset-links') me.token = r.token;
      return r;
    }, async ok(...args) { const r = await me.call(...args); assert.ok(r.status < 300, `${args[0]} ${args[1]}: ${r.status} ${r.error} ${r.field ?? ''}`); return r; },
    async fails(status, error, ...args) { const r = await me.call(...args); assert.deepEqual([r.status, r.error], [status, error], `${args[0]} ${args[1]}`); return r; },
    ask: (family, ...files) => me.call('POST', `/families/${family}/uploads`, {files: files.map(([id, size]) => ({id, size, type: 'image/png'}))}),
    put: (url, data, type = 'image/png') => fetch(url, {method: 'PUT', body: data, headers: {'content-type': type, 'cache-control': 'max-age=31536000', origin: ORIGIN}}),
    /* Both steps, as the page does them. → [status, error] of the step that failed, or [200] */
    async upload(family, id, data) {
      const r = await me.ask(family, [id, data.length]); if (r.status !== 200) return [r.status, r.error]; if (!r.urls[id]) return [200, 'exists'];
      const res = await me.put(r.urls[id], data), body = await res.json(); return res.ok ? [200] : [res.status, body.error];
    },
    urls: (family, ...ids) => me.call('POST', `/families/${family}/urls`, {ids})};
    return me;
  }
  async function person(name, extra = {}) {
    const c = client();
    c.email = name.toLowerCase() + '@example.org';
    c.user = (await c.ok('POST', '/signup', {name, username: name, email: c.email, password: PASSWORD, ...extra})).user;
    return c;
  }
  async function join(creator, family, who, role) {
    const {token} = await creator.ok('POST', `/families/${family}/invites`, {role});
    await who.ok('POST', '/invites/accept', {token});
    return who;
  }
  /* A family with one person per role, and a stranger. The owner of the site is none of them, so that nothing works only because of that. */
  async function household() {
    const owner = await person('Olga'), creator = await person('Clara'), {family} = await creator.ok('POST', '/families', {name: 'Blum'});
    const admin = await join(creator, family.id, await person('Adam'), 'editor'); await creator.ok('PATCH', `/families/${family.id}/members/${admin.user.id}`, {role: 'admin'});
    return {id: family.id, owner, creator, admin, editor: await join(creator, family.id, await person('Emil'), 'editor'), viewer: await join(creator, family.id, await person('Vera'), 'viewer'), stranger: await person('Stefan')};
  }
  /* Makes the hourly clean-up due and waits until it has run */
  async function sweep() {
    await site.sql`UPDATE app.meta SET swept = '2000-01-01'`; const strays = site.calls.length;
    await fetch(site.api + '/health'); await until(async () => (await site.sql`SELECT 1 FROM app.meta WHERE swept > '2001-01-01'`).length, 'sweep'); await wait(80); return site.calls.slice(strays);
  }
  return Object.assign(site, {client, person, join, household, sweep, stored: id => [...site.files.keys()].filter(k => k.startsWith(id + '/')).map(k => k.split('/')[1]).sort()});
}
export const human = (id, more) => ({id, first: id, last: '', birthName: '', born: '', died: '', birthplace: '', bio: '', education: [], career: [], portrait: null, ...more});
export const item = (id, more) => ({id, kind: 'photo', title: '', date: '', notes: '', people: [], name: id + '.png', type: 'image/png', size: 3, added: '2026-01-02T03:04:05.000Z', thumb: false, ...more});
