import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {createApp} from '../server/app.js';
import {PASSWORD, item, start} from './helper.js';

const until = async (check, what) => { for (let i = 0; i < 200; i++) { if (await check()) return; await wait(10); } assert.fail('never happened: ' + what); };
async function setup(t, options) {
  const site = await start(t, options), a = await site.person('Anna'), {family: {id}} = await a.ok('POST', '/families', {name: 'Blum'});
  return {...site, a, id, url: `/api/families/${id}/files/`, disk: () => readdir(path.join(site.dataDir, 'files', id)).catch(() => []), tmp: () => readdir(path.join(site.dataDir, 'tmp'))};
}
/* An upload that announces more than it has sent so far */
function slowUpload({base, a, url}, id, announced, sent) {
  const {hostname, port, host} = new URL(base), socket = net.connect(port, hostname);
  socket.on('error', () => {});
  socket.write(`PUT ${url}${id} HTTP/1.1\r\nHost: ${host}\r\nOrigin: ${base}\r\nCookie: ${a.cookie}\r\nContent-Type: image/png\r\nContent-Length: ${announced}\r\n\r\n${sent}`);
  return socket;
}

test('upload and download', async t => {
  const {a, id, url} = await setup(t), data = Buffer.from(Array.from({length: 1000}, (_, i) => i % 256));
  const up = await a.upload(id, 'pic', data); assert.deepEqual([up.status, await up.json()], [201, {size: 1000}]);
  assert.equal((await a.upload(id, 'pic', 'x')).status, 409); assert.equal((await a.upload(id, 'pic-thumb', 'thumb')).status, 201);
  for (const bad of ['a.b', 'a%2Fb', '..%2f..%2fx', 'x'.repeat(65), '__proto__', '-thumb']) assert.equal((await a.upload(id, bad, 'x')).status, 400, bad);
  const get = (headers, method = 'GET', name = 'pic') => a.raw(method, url + name, {headers}), full = await get(), etag = full.headers.get('etag');
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), data);
  const h = Object.fromEntries(full.headers);
  assert.deepEqual([h['content-type'], h['content-length'], h['accept-ranges'], h['cache-control'], h['x-content-type-options'], h['cross-origin-resource-policy'], h['content-security-policy'], h['content-disposition']],
    ['image/png', '1000', 'bytes', 'private, max-age=31536000, immutable', 'nosniff', 'same-origin', "sandbox; default-src 'none'; style-src 'unsafe-inline'", undefined]);
  for (const [range, from, to] of [['bytes=0-9', 0, 9], ['bytes=990-', 990, 999], ['bytes=-5', 995, 999], ['bytes=500-9999', 500, 999], ['bytes=-5000', 0, 999]]) {
    const r = await get({range}); assert.deepEqual([r.status, r.headers.get('content-range')], [206, `bytes ${from}-${to}/1000`], range); assert.deepEqual(Buffer.from(await r.arrayBuffer()), data.subarray(from, to + 1));
  }
  for (const range of ['bytes=1000-', 'bytes=-0']) { const r = await get({range}); assert.deepEqual([r.status, r.headers.get('content-range')], [416, 'bytes */1000']); }
  for (const headers of [{range: 'bytes=0-1,4-5'}, {range: 'bytes=9-2'}, {range: 'lines=1-2'}, {range: 'bytes=0-9', 'if-range': '"old"'}]) { const r = await get(headers); assert.equal(r.status, 200); assert.equal((await r.arrayBuffer()).byteLength, 1000); }
  assert.equal((await get({range: 'bytes=0-9', 'if-range': etag})).status, 206); assert.equal((await get({'if-none-match': etag})).status, 304);
  const head = await get({}, 'HEAD'); assert.deepEqual([head.status, head.headers.get('content-length'), await head.text()], [200, '1000', '']);
  assert.equal((await get({}, 'GET', 'none')).status, 404);
  const saved = await get({}, 'GET', 'pic?download=' + encodeURIComponent('Oma "Änne"\r\n.png'));
  assert.equal(saved.headers.get('content-disposition'), `attachment; filename="Oma __nne___.png"; filename*=UTF-8''Oma%20%22%C3%84nne%22%0D%0A.png`);
  await a.upload(id, 'empty', ''); const empty = await get({}, 'GET', 'empty'); assert.deepEqual([empty.status, await empty.text()], [200, '']);
});

test('hostile file types become downloads', async t => {
  const {a, id, url} = await setup(t);
  for (const [i, [sent, type, inline]] of [['text/html', 'application/octet-stream', false], ['application/xhtml+xml', 'application/octet-stream', false], ['image/evil+xml', 'application/octet-stream', false], ['image/svg+xml', 'image/svg+xml', true], ['Video/MP4; codecs=x', 'video/mp4', true], ['application/pdf', 'application/pdf', true]].entries()) {
    await a.upload(id, 'f' + i, 'x', sent); const {headers} = await a.raw('GET', url + 'f' + i); assert.deepEqual([headers.get('content-type'), headers.get('content-disposition')], [type, inline ? null : 'attachment'], sent);
  }
});

test('size limit and quota, also with parallel uploads', async t => {
  const {app, a, id, disk, tmp} = await setup(t, {maxFile: 600, quota: 1000}), error = async r => [r.status, (await r.json()).error];
  assert.deepEqual(await error(await a.upload(id, 'big', 'x'.repeat(601))), [413, 'too_large']);
  assert.deepEqual(await error(await a.upload(id, 'chunked', new Blob(['abc']).stream())), [400, 'invalid']);
  const all = await Promise.all([1, 2, 3, 4, 5].map(i => a.upload(id, 'f' + i, 'x'.repeat(400)).then(r => r.status)));
  assert.deepEqual(all.sort(), [201, 201, 413, 413, 413]);
  assert.deepEqual(await error(await a.upload(id, 'g', 'x'.repeat(201))), [413, 'quota']);
  assert.equal((await a.upload(id, 'g', 'x'.repeat(200))).status, 201);
  /* When space runs out, files nobody refers to make room, unless they are fresh */
  app.db.run('UPDATE files SET orphaned = ? WHERE id <> ?', Date.now() - 2 * 36e5, 'g');
  assert.equal((await a.upload(id, 'h', 'x'.repeat(600))).status, 201);
  assert.equal((await disk()).length, 2); assert.deepEqual(await tmp(), []);
});

test('two uploads of the same file: one wins', async t => {
  const {a, id, disk} = await setup(t), all = await Promise.all([1, 2, 3].map(i => a.upload(id, 'same', 'x'.repeat(i)).then(r => r.status)));
  assert.deepEqual(all.sort(), [201, 409, 409]); assert.equal((await disk()).length, 1);
});

test('an upload that breaks off leaves nothing behind and frees its space', async t => {
  const site = await setup(t, {quota: 1000}), {a, id, url, tmp} = site, socket = slowUpload(site, 'cut', 900, 'x'.repeat(100));
  await until(async () => (await tmp()).length, 'temp file'); assert.equal((await a.upload(id, 'other', 'x'.repeat(200))).status, 413);
  socket.destroy();
  await until(async () => !(await tmp()).length, 'clean temp folder'); assert.equal((await a.raw('GET', url + 'cut')).status, 404); assert.equal((await a.upload(id, 'other', 'x'.repeat(1000))).status, 201);
});

test('losing the role during an upload', async t => {
  const site = await setup(t), {a, id, disk, app} = site, socket = slowUpload(site, 'late', 10, 'xxxxx'); let answer = ''; socket.on('data', d => { answer += d; });
  await until(async () => (await site.tmp()).length, 'temp file');
  app.db.run("UPDATE members SET role = 'viewer'"); socket.write('xxxxx');
  await until(() => answer.includes('forbidden'), 'refusal'); assert.deepEqual(await disk(), []); socket.destroy();
});

test('sweeping: only what no item refers to, after seven days', async t => {
  const {app, a, id, disk, dataDir} = await setup(t), change = (base, body) => a.ok('POST', `/families/${id}/changes`, {base, ...body}), later = () => app.db.run('UPDATE files SET orphaned = orphaned - ?', 8 * 864e5);
  await a.upload(id, 'keep', 'x'); await a.upload(id, 'keep-thumb', 'x'); await a.upload(id, 'loose', 'x');
  await change(1, {put: {items: {keep: item('keep'), late: item('late')}}}); await a.upload(id, 'late', 'x');
  await app.sweep(); assert.equal((await disk()).length, 4);
  later(); await app.sweep(); assert.equal((await disk()).length, 3);
  await change(2, {del: {items: ['keep']}}); await app.sweep(); assert.equal((await disk()).length, 3);
  await change(3, {put: {items: {keep: item('keep')}}}); later(); await app.sweep(); assert.equal((await disk()).length, 3, 'undone');
  await change(4, {del: {items: ['keep']}}); later(); await app.sweep(); assert.equal((await disk()).length, 1);
  await writeFile(path.join(dataDir, 'files', id, 'stray'), 'x'); await mkdir(path.join(dataDir, 'files', 'gone')); await app.sweep();
  assert.equal((await disk()).length, 1); assert.ok(!existsSync(path.join(dataDir, 'files', 'gone')));
});

test('deleting a family removes its files, even with an upload under way', async t => {
  const site = await setup(t), {a, id, dataDir, tmp} = site;
  await a.upload(id, 'pic', 'abc'); const socket = slowUpload(site, 'late', 10, 'xxxxx'); await until(async () => (await tmp()).length, 'temp file');
  await a.ok('DELETE', `/families/${id}`, {name: 'Blum'}); assert.ok(!existsSync(path.join(dataDir, 'files', id)));
  socket.write('xxxxx'); await until(async () => !(await tmp()).length, 'clean temp folder'); assert.ok(!existsSync(path.join(dataDir, 'files', id))); socket.destroy();
});

test('the page itself', async t => {
  const publicDir = path.join(import.meta.dirname, '..', 'server'), {base} = await start(t, {publicDir});
  const res = await fetch(base + '/app.js'), etag = res.headers.get('etag'); await res.text();
  assert.deepEqual([res.status, res.headers.get('content-type'), res.headers.get('cache-control'), res.headers.get('referrer-policy')], [200, 'text/javascript; charset=utf-8', 'no-cache', 'no-referrer']);
  assert.match(res.headers.get('content-security-policy'), /^default-src 'self'; .*frame-ancestors 'none'$/); assert.equal((await fetch(base + '/app.js', {headers: {'if-none-match': etag}})).status, 304);
  for (const bad of ['/..%2fpackage.json', '/%2e%2e%2fpackage.json', '/..%5cpackage.json', '/%00', '/nothing', '/.git/config']) assert.equal((await fetch(base + bad)).status, 404, bad);
  assert.equal((await fetch(base + '/%')).status, 400);
  const real = await start(t), index = await fetch(real.base + '/'); assert.deepEqual([index.status, index.headers.get('content-type')], [200, 'text/html; charset=utf-8']);
});

test('command line, backup and restart', async t => {
  const {app, a, id, dataDir, client} = await setup(t); await a.upload(id, 'pic', 'abc'); await writeFile(path.join(dataDir, 'tmp', 'left'), 'x');
  const cli = (...args) => new Promise(done => execFile(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(import.meta.dirname, '../server/cli.js'), ...args], {env: {...process.env, DATA_DIR: dataDir, PUBLIC_URL: '', PORT: ''}}, (e, out, err) => done({code: e?.code ?? 0, out, err})));
  const link = await cli('reset-link', 'ANNA@example.org'), token = /^http:\/\/localhost:3000\/#reset-([\w-]{43})\n$/.exec(link.out)[1];
  await client().ok('POST', '/reset', {token, password: 'brand new password'}); assert.equal((await cli('reset-link', 'x@example.org')).code, 1);
  assert.match((await cli('stats')).out, /Accounts: 1\nFamilies: 1\n/); assert.equal((await cli('nonsense')).code, 1);
  const copy = path.join(dataDir, 'copy'), saved = await cli('backup', copy); assert.deepEqual([saved.code, saved.err], [0, '']); assert.equal((await cli('backup', copy)).code, 1);
  const [name] = await readdir(path.join(copy, 'files', id)); assert.equal(await readFile(path.join(copy, 'files', id, name), 'utf8'), 'abc');
  const again = createApp({dataDir: copy, scryptN: 1024}); assert.equal(again.db.get('SELECT name FROM families').name, 'Blum'); await again.close();
  await app.close(); const restarted = createApp({dataDir, scryptN: 1024}); assert.deepEqual(await readdir(path.join(dataDir, 'tmp')), []); await restarted.close(); app.close = async () => {};
});

test('the server process: one line, stops on SIGTERM', async t => {
  const {dataDir} = await setup(t), child = execFile(process.execPath, ['--disable-warning=ExperimentalWarning', path.join(import.meta.dirname, '../server/index.js')], {env: {...process.env, DATA_DIR: path.join(dataDir, 'own'), PORT: '0', HOST: '127.0.0.1', PUBLIC_URL: ''}});
  let out = ''; child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { out += d; });
  await until(() => out.includes('\n'), 'start'); const address = /^Family archive: (http:\/\/127\.0\.0\.1:\d+)\n$/.exec(out)[1];
  assert.equal(await (await fetch(address + '/healthz')).text(), 'ok');
  const code = new Promise(done => child.on('exit', done)); child.kill('SIGTERM'); assert.equal(await code, 0);
});
