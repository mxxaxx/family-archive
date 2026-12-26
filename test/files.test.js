import test from 'node:test';
import assert from 'node:assert/strict';
import {ORIGIN, PASSWORD, item, start} from './helper.js';

async function setup(t, options) { const site = await start(t, options), a = await site.person('Anna'), {family: {id}} = await a.ok('POST', '/families', {name: 'Blum'}); return {...site, site, a, id}; }

test('upload, look at, save', async t => {
  const {a, id, stored, api, site} = await setup(t);
  const {urls} = await a.ask(id, ['pic', 5], ['pic-thumb', 2]); assert.match(urls.pic, new RegExp(`/storage/v1/object/upload/sign/files/${id}/pic\\?token=`));
  assert.equal((await a.put(urls.pic, 'photo')).status, 200); assert.equal((await a.put(urls['pic-thumb'], 'xx')).status, 200); assert.deepEqual(stored(id), ['pic', 'pic-thumb']);
  assert.notEqual((await a.put(urls.pic, 'other')).status, 200, 'nothing is overwritten'); assert.deepEqual((await a.ask(id, ['pic', 5], ['new', 1])).urls.pic, null);
  assert.notEqual((await a.put(urls.pic.replace('/pic?', '/elsewhere?'), 'x')).status, 200, 'the address is for one file');
  const r = await a.ok('POST', `/families/${id}/urls`, {ids: ['pic', 'pic-thumb', 'none']}); assert.deepEqual([Object.keys(r.urls).sort(), r.seconds], [['pic', 'pic-thumb'], 21600]);
  const got = await fetch(r.urls.pic, {headers: {origin: ORIGIN}}); assert.deepEqual([await got.text(), got.headers.get('access-control-allow-origin'), got.headers.get('cache-control')], ['photo', '*', 'max-age=31536000']);
  assert.equal(await (await fetch(r.urls.pic, {headers: {range: 'bytes=1-2'}})).text(), 'ho'); assert.match((await fetch(r.urls.pic + '&download=Oma.png')).headers.get('content-disposition'), /^attachment; filename=Oma\.png/);
  assert.equal((await fetch(r.urls.pic.replace(/token=.*/, 'token=x'))).status, 400); site.expireLinks(); assert.equal((await fetch(r.urls.pic)).status, 400);
  for (const bad of ['a.b', 'a/b', '../x', 'x'.repeat(65), '__proto__', '-thumb', 5, 'a\0']) { await a.fails(400, 'invalid', 'POST', `/families/${id}/uploads`, {files: [{id: bad, size: 1}]}); await a.fails(400, 'invalid', 'POST', `/families/${id}/urls`, {ids: [bad]}); }
  for (const files of [null, [], [null], [{id: 'x'}], [{id: 'x', size: -1}], [{id: 'x', size: 1.5}], [{id: 'x', size: 1}, {id: 'x', size: 1}], Array.from({length: 21}, (_, i) => ({id: 'x' + i, size: 1}))]) await a.fails(400, 'invalid', 'POST', `/families/${id}/uploads`, {files});
  await a.fails(400, 'invalid', 'POST', `/families/${id}/urls`, {ids: Array.from({length: 201}, (_, i) => 'x' + i)}); assert.deepEqual((await a.urls(id)).urls, {});
  assert.equal((await fetch(api.replace('/functions/v1/api', '/storage/v1/object/files'), {method: 'DELETE', body: '{"prefixes":["x"]}'})).status, 400);
});

test('size limit and quota for all families together, also with parallel uploads', async t => {
  const {sql, a, id, person, stored} = await setup(t, {maxFile: 600, quota: 1000}), b = await person('Berta'), other = (await b.ok('POST', '/families', {name: 'Vogel'})).family.id;
  assert.deepEqual(await a.upload(id, 'big', 'x'.repeat(601)), [413, 'too_large']);
  const all = await Promise.all([1, 2, 3, 4, 5].map(i => i % 2 ? a.upload(id, 'f' + i, 'x'.repeat(400)) : b.upload(other, 'f' + i, 'x'.repeat(400))));
  assert.deepEqual(all.map(r => r[0]).sort(), [200, 200, 413, 413, 413]);
  assert.deepEqual(await a.upload(id, 'g', 'x'.repeat(201)), [413, 'quota']); assert.deepEqual(await a.upload(id, 'g', 'x'.repeat(200)), [200]);
  assert.deepEqual([(await a.ok('GET', '/space')).used, (await a.ok('GET', '/space')).max], [1000, 1000]); assert.deepEqual(await a.upload(id, 'g', 'x'.repeat(200)), [200, 'exists']);
  /* When space runs out, files nobody refers to make room, unless they are fresh */
  await sql`UPDATE app.files SET orphaned = now() - interval '2 hours' WHERE id <> 'g'`;
  assert.deepEqual(await a.upload(id, 'h', 'x'.repeat(600)), [200]); assert.deepEqual([stored(id), stored(other)], [['g', 'h'], []]);
  /* An upload that was announced but never came counts for two hours. Asking again for the same file does not count twice. */
  await a.ok('POST', `/families/${id}/uploads`, {files: [{id: 'late', size: 200}]}); await a.ok('POST', `/families/${id}/uploads`, {files: [{id: 'late', size: 200}]}); assert.deepEqual(await a.upload(id, 'i', 'x'), [413, 'quota']);
  await sql`UPDATE app.files SET asked = now() - interval '3 hours'`; assert.deepEqual(await a.upload(id, 'i', 'x'), [200]);
});

test('only creators see how full the site is', async t => {
  const {household, client} = await start(t), {creator, editor, viewer, stranger} = await household();
  assert.equal((await creator.ok('GET', '/space')).max, 950e6); for (const c of [editor, viewer, stranger]) await c.fails(403, 'forbidden', 'GET', '/space'); await client().fails(401, 'signed_out', 'GET', '/space');
});

test('sweeping: only what no item refers to, after seven days', async t => {
  const {sql, a, id, stored, sweep, site} = await setup(t), change = (base, body) => a.ok('POST', `/families/${id}/changes`, {base, ...body}), later = () => sql`UPDATE app.files SET orphaned = orphaned - interval '8 days'`;
  for (const f of ['keep', 'keep-thumb', 'loose']) await a.upload(id, f, 'x');
  await change(1, {put: {items: {keep: item('keep'), late: item('late')}}}); await a.upload(id, 'late', 'x');
  await sweep(); assert.equal(stored(id).length, 4);
  await later(); await sweep(); assert.deepEqual(stored(id), ['keep', 'keep-thumb', 'late']);
  await change(2, {del: {items: ['keep']}}); await sweep(); assert.equal(stored(id).length, 3);
  await change(3, {put: {items: {keep: item('keep')}}}); await later(); await sweep(); assert.equal(stored(id).length, 3, 'undone');
  await change(4, {del: {items: ['keep']}}); await later(); site.broken = true; await sweep(); assert.equal(stored(id).length, 3);
  site.broken = false; await sweep(); assert.deepEqual(stored(id), ['late'], 'made up for later');
  /* Never a file that an item refers to, even if its row is lost */
  await sql`DELETE FROM app.files`; await sweep(); assert.deepEqual(stored(id), ['late']);
  const before = site.calls.length; await a.ok('GET', '/me'); assert.deepEqual(site.calls.slice(before), ['GET /functions/v1/api/me'], 'not with every request');
});

test('deleting a family removes its files, and those that arrive afterwards', async t => {
  const {a, id, stored, sweep, site, person} = await setup(t), b = await person('Berta'), other = (await b.ok('POST', '/families', {name: 'Vogel'})).family.id;
  await a.upload(id, 'pic', 'abc'); await b.upload(other, 'pic', 'abc'); const {urls} = await a.ask(id, ['late', 1]);
  await a.ok('DELETE', `/families/${id}`, {name: 'Blum'}); assert.deepEqual([stored(id), stored(other)], [[], ['pic']]);
  await a.put(urls.late, 'x'); assert.deepEqual(stored(id), ['late']); await sweep(); assert.deepEqual([stored(id), stored(other)], [[], ['pic']]);
  const {family} = await a.ok('POST', '/families', {name: 'Neu'}); await a.upload(family.id, 'x', 'x'); site.broken = true; await a.ok('DELETE', `/families/${family.id}`, {name: 'Neu'}); site.broken = false; await sweep(); assert.deepEqual(stored(family.id), []);
});

test('the database is closed to the roles of the REST API', async t => {
  const {sql, a} = await setup(t); await a.ok('GET', '/me');
  const tables = (await sql`SELECT tablename AS t, rowsecurity AS rls FROM pg_tables WHERE schemaname = 'app'`); assert.equal(tables.length, 10); assert.ok(tables.every(x => x.rls));
  for (const role of ['anon', 'authenticated']) for (const {t: table} of tables) await assert.rejects(sql.begin(async q => { await q.unsafe('SET LOCAL ROLE ' + role); await q.unsafe('SELECT * FROM app.' + table); }), /permission denied/);
  const [bucket] = await sql`SELECT public, file_size_limit::int AS max FROM storage.buckets`; assert.deepEqual({...bucket}, {public: false, max: 50 * 1024 * 1024}); assert.equal((await sql`SELECT 1 FROM pg_policies`).length, 0);
});
