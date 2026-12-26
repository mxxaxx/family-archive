import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createApp} from '../server/app.js';

export const PASSWORD = 'correct horse battery';
const many = Object.fromEntries(['login', 'loginEmail', 'password', 'signup', 'forgot', 'forgotEmail', 'reset', 'look'].map(k => [k, [1000, 60_000]]));

/* A real server on a random port with its own data folder. t: test context, which cleans up. */
export async function start(t, options = {}) {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'archive-'));
  const app = createApp({dataDir, scryptN: 1024, ...options, limits: {...many, ...options.limits}});
  await new Promise(done => app.server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${app.server.address().port}`, origin = options.publicUrl || base;
  t.after(async () => { await app.close(50); await rm(dataDir, {recursive: true, force: true}); });

  function client() {
    const me = {cookie: '', base, origin, async raw(method, url, {body, headers = {}} = {}) {
      const res = await fetch(base + url, {method, body, headers: {...me.cookie && {cookie: me.cookie}, ...method !== 'GET' && method !== 'HEAD' && {origin}, ...headers}, ...body instanceof ReadableStream && {duplex: 'half'}});
      const set = res.headers.get('set-cookie'); if (set) me.cookie = /Max-Age=0/.test(set) ? '' : set.split(';')[0];
      return res;
    }, async call(method, url, body) {
      const res = await me.raw(method, '/api' + url, method === 'GET' ? {} : {body: JSON.stringify(body ?? {}), headers: {'content-type': 'application/json'}});
      const text = await res.text();
      return {status: res.status, headers: res.headers, ...text && JSON.parse(text)};
    }, async ok(...args) { const r = await me.call(...args); assert.ok(r.status < 300, `${args[0]} ${args[1]}: ${r.status} ${r.error} ${r.field ?? ''}`); return r; },
    async fails(status, error, ...args) { const r = await me.call(...args); assert.deepEqual([r.status, r.error], [status, error], `${args[0]} ${args[1]}`); return r; },
    upload: (family, id, data, type = 'image/png', headers = {}) => me.raw('PUT', `/api/families/${family}/files/${id}`, {body: data, headers: {'content-type': type, ...headers}})};
    return me;
  }
  async function person(name, extra = {}) {
    const c = client();
    c.email = name.toLowerCase() + '@example.org';
    c.user = (await c.ok('POST', '/signup', {name, email: c.email, password: PASSWORD, ...extra})).user;
    return c;
  }
  async function join(creator, family, who, role) {
    const {token} = await creator.ok('POST', `/families/${family}/invites`, {role});
    await who.ok('POST', '/invites/accept', {token});
    return who;
  }
  /* A family with one person per role */
  async function household() {
    const creator = await person('Clara'), {family} = await creator.ok('POST', '/families', {name: 'Blum'});
    return {id: family.id, creator, editor: await join(creator, family.id, await person('Emil'), 'editor'), viewer: await join(creator, family.id, await person('Vera'), 'viewer'), stranger: await person('Stefan')};
  }
  return {app, base, dataDir, client, person, join, household};
}
export const human = (id, more) => ({id, first: id, last: '', birthName: '', born: '', died: '', birthplace: '', bio: '', education: [], career: [], portrait: null, ...more});
export const item = (id, more) => ({id, kind: 'photo', title: '', date: '', notes: '', people: [], name: id + '.png', type: 'image/png', size: 3, added: '2026-01-02T03:04:05.000Z', thumb: false, ...more});
