import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {readdir} from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {PASSWORD, human, item, start} from './helper.js';

const JSON_TYPE = {'content-type': 'application/json'}, until = async (check, what) => { for (let i = 0; i < 400; i++) { if (await check()) return; await wait(10); } assert.fail('never happened: ' + what); };
/* Sends raw text; .answer collects what comes back */
function wire(base, text) {
  const {hostname, port} = new URL(base), socket = net.connect(port, hostname); socket.answer = ''; socket.on('error', () => {}).on('data', d => { socket.answer += d; }); socket.write(text); return socket;
}
const uploadHead = (base, who, family, id, length) => `PUT /api/families/${family}/files/${id} HTTP/1.1\r\nHost: ${new URL(base).host}\r\nOrigin: ${base}\r\nCookie: ${who.cookie}\r\nContent-Type: image/png\r\nContent-Length: ${length}\r\n\r\n`;

test('every method on every family address: nothing beyond the role', async t => {
  const h = await (await start(t)).household(), F = `/api/families/${h.id}`, {id: invite} = await h.creator.ok('POST', `/families/${h.id}/invites`, {role: 'viewer'});
  await h.creator.upload(h.id, 'pic', 'abc');
  const body = JSON.stringify({name: 'Blum', role: 'editor', base: 1, userId: h.editor.user.id, password: PASSWORD});
  const read = ['GET /state', 'GET /members', 'GET /files/pic', 'HEAD /files/pic'], allowed = {stranger: [], viewer: read, editor: [...read, 'POST /changes', 'PUT /files/new', 'PUT /files/pic']};
  for (const who of Object.keys(allowed)) {
    const done = [];
    for (const at of ['', '/', '/state', '/changes', '/members', '/handover', '/invites', '/invites/' + invite, '/members/' + h.creator.user.id, '/files/pic', '/files/new', '/files/..%2f..%2farchive.db', '%2Fstate', '/state/', '//state'])
      for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']) {
        const r = await h[who].raw(method, F + at, method === 'GET' || method === 'HEAD' ? {} : {body, headers: JSON_TYPE}); await r.arrayBuffer();
        if (![403, 404].includes(r.status) && !(at.includes('..') && r.status === 400)) done.push(`${method} ${at}`);
        if (who === 'stranger') assert.equal(r.status, 404, method + at);
      }
    assert.deepEqual([...new Set(done)].sort(), [...allowed[who]].sort(), who);
  }
});

test('races: one invitation, one creator', async t => {
  const site = await start(t), h = await site.household(), other = await site.person('Otto'), {token} = await h.creator.ok('POST', `/families/${h.id}/invites`, {role: 'editor'});
  assert.deepEqual((await Promise.all([h.stranger, other].map(c => c.call('POST', '/invites/accept', {token})))).map(r => r.status).sort(), [200, 410]);
  const all = await Promise.all([h.editor, h.viewer].map(c => h.creator.call('POST', `/families/${h.id}/handover`, {userId: c.user.id, password: PASSWORD})));
  assert.deepEqual(all.map(r => r.status).sort(), [200, 403]); assert.equal(site.app.db.get("SELECT count(*) AS n FROM members WHERE role = 'creator'").n, 1);
});

test('a new password replaces the session cookie', async t => {
  const {client, person} = await start(t), a = await person('Anna'), copy = client(); copy.cookie = a.cookie;
  await a.ok('POST', '/me/password', {current: PASSWORD, password: 'another good one'});
  assert.notEqual(a.cookie, copy.cookie); assert.ok((await a.ok('GET', '/me')).user); assert.equal((await copy.ok('GET', '/me')).user, null);
});

test('missing Host or Origin', async t => {
  const {base, person, app} = await start(t), a = await person('Anna'), {host} = new URL(base);
  for (const head of [`Host: ${host}`, `Host: ${host}\r\nOrigin: null`, 'Host:\r\nOrigin: file:///', `Host: ${host}\r\nSec-Fetch-Site: same-site`, `Host: ${host}\r\nSec-Fetch-Site: none`]) {
    const s = wire(base, `POST /api/families HTTP/1.1\r\n${head}\r\nCookie: ${a.cookie}\r\nContent-Type: application/json\r\nContent-Length: 12\r\n\r\n{"name":"x"}`);
    await until(() => s.answer, 'answer'); assert.match(s.answer, /^HTTP\/1.1 403/, head); s.destroy();
  }
  assert.equal(app.db.get('SELECT count(*) AS n FROM families').n, 0);
});

test('limits cannot be dodged with X-Forwarded-For', async t => {
  for (const [trustProxy, address] of [[0, i => `1.1.1.${i}`], [1, i => `1.1.1.${i}, 7.7.7.7`], [1, i => `7.7.7.7:${4000 + i}`], [1, i => `[2001:db8::${i}]:${4000 + i}`]]) {
    const {client} = await start(t, {trustProxy, limits: {login: [2, 60_000]}}), c = client(), got = [];
    for (let i = 1; i < 5; i++) got.push((await c.raw('POST', '/api/login', {body: JSON.stringify({email: `x${i}@example.org`, password: 'x'}), headers: {...JSON_TYPE, 'x-forwarded-for': address(i)}})).status);
    assert.deepEqual(got, [401, 401, 429, 429], address(1));
  }
});

test('password checks: right ones count too, and the queue has an end', async t => {
  const one = await start(t, {limits: {hash: [3, 60_000]}}), a = await one.person('Anna'), login = () => a.call('POST', '/login', {email: a.email, password: PASSWORD}).then(r => r.status);
  assert.deepEqual([await login(), await login(), await login(), await login()], [200, 200, 200, 429]);
  const two = await start(t, {scryptN: 2 ** 14, limits: {hash: [1000, 60_000]}}), c = two.client(), all = await Promise.all(Array.from({length: 150}, (_, i) => c.call('POST', '/login', {email: `x${i}@example.org`, password: 'x'}).then(r => r.status)));
  assert.ok(all.includes(401) && all.includes(429)); assert.equal((await c.call('POST', '/login', {email: 'x@example.org', password: 'x'})).status, 401);
});

test('a family cannot grow without end, and made-up ids cost little', async t => {
  const {app, person} = await start(t, {maxRecords: 3, maxState: 5000}), a = await person('Anna'), {family: {id}} = await a.ok('POST', '/families', {name: 'Blum'}), change = body => a.call('POST', `/families/${id}/changes`, body);
  assert.equal((await change({base: 1, put: {people: {a: human('a'), b: human('b'), c: human('c')}}})).rev, 2);
  let r = await change({base: 2, put: {people: {d: human('d')}}}); assert.deepEqual([r.status, r.error], [413, 'quota']);
  r = await change({base: 2, put: {people: {a: human('a', {bio: 'x'.repeat(5000)})}}}); assert.deepEqual([r.status, r.error], [413, 'quota']);
  const run = app.db.run; let writes = 0; app.db.run = (...args) => { writes++; return run(...args); };
  assert.equal((await change({base: 2, put: {people: {d: human('d')}}, del: {people: ['a', ...Array.from({length: 1000}, (_, i) => 'no' + i)]}})).rev, 3); assert.ok(writes < 20, String(writes));
});

test('dates that only some browsers can read are refused', async t => {
  const {person} = await start(t), a = await person('Anna'), {family: {id}} = await a.ok('POST', '/families', {name: 'Blum'});
  for (const added of ['(x) 5', '5', '2026-13-01']) await a.fails(400, 'invalid', 'POST', `/families/${id}/changes`, {base: 1, put: {items: {i: item('i', {added})}}});
  await a.ok('POST', `/families/${id}/changes`, {base: 1, put: {items: {i: item('i'), j: item('j', {added: '2026-01-02'})}}});
});

test('someone removed cannot go on uploading', async t => {
  const site = await start(t), h = await site.household(), tmp = () => readdir(path.join(site.dataDir, 'tmp')), s = wire(site.base, uploadHead(site.base, h.editor, h.id, 'late', 1000) + 'x');
  await until(async () => (await tmp()).length, 'temp file'); await h.creator.ok('DELETE', `/families/${h.id}/members/${h.editor.user.id}`);
  await wait(1050); s.write('x'); await until(() => s.answer, 'answer'); assert.match(s.answer, /^HTTP\/1.1 404/); assert.deepEqual(await tmp(), []); s.destroy();
});

test('an endless body after the answer is cut off', async t => {
  const {base} = await start(t, {drain: 100}), s = wire(base, `POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 1000000\r\n\r\n`);
  let closed = false; s.on('close', () => { closed = true; }); await until(() => closed, 'close'); assert.match(s.answer, /^HTTP\/1.1 405/);
});

test('killed during an upload: the next start cleans up', async t => {
  const {dataDir} = await start(t), own = path.join(dataDir, 'own'), run = async () => {
    const child = execFile(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(import.meta.dirname, '../server/index.js')], {env: {...process.env, DATA_DIR: own, PORT: '0', HOST: '127.0.0.1', PUBLIC_URL: '', SIGNUPS: ''}});
    t.after(() => child.kill('SIGKILL')); let out = ''; child.stdout.on('data', d => { out += d; }); await until(() => out.includes('\n'), 'start'); return {child, base: /http\S+/.exec(out)[0]};
  };
  const {child, base} = await run(), post = (at, body, cookie = '') => fetch(base + '/api' + at, {method: 'POST', headers: {...JSON_TYPE, origin: base, cookie}, body: JSON.stringify(body)});
  const cookie = (await post('/signup', {name: 'Anna', email: 'a@example.org', password: PASSWORD})).headers.get('set-cookie').split(';')[0], {family} = await (await post('/families', {name: 'Blum'}, cookie)).json();
  const tmp = () => readdir(path.join(own, 'tmp')), s = wire(base, uploadHead(base, {cookie}, family.id, 'cut', 10) + 'x'); await until(async () => (await tmp()).length, 'temp file');
  const gone = new Promise(done => child.on('exit', done)); child.kill('SIGKILL'); await gone; s.destroy(); await run(); assert.deepEqual(await tmp(), []);
});
