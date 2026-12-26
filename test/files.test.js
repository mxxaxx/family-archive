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
  const {sql, a, id, person, stored} = await setup(t, {maxFile: 600, quota: 1000, guestQuota: 1000, guestsQuota: 1000}), b = await person('Berta'), other = (await b.ok('POST', '/families', {name: 'Vogel'})).family.id;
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

test('only creators see how full their family is, only the owner the site', async t => {
  const {household, client} = await start(t), {id, owner, creator, admin, editor, viewer, stranger} = await household(), url = '/space?family=' + id;
  assert.equal((await creator.ok('GET', url)).max, 100e6); for (const at of ['/space', url]) assert.equal((await owner.ok('GET', at)).max, 950e6);
  for (const c of [admin, editor, viewer, stranger]) await c.fails(403, 'forbidden', 'GET', url); await creator.fails(403, 'forbidden', 'GET', '/space'); await client().fails(401, 'signed_out', 'GET', '/space');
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
  const tables = (await sql`SELECT tablename AS t, rowsecurity AS rls FROM pg_tables WHERE schemaname = 'app'`); assert.equal(tables.length, 11); assert.ok(tables.every(x => x.rls));
  for (const role of ['anon', 'authenticated']) for (const {t: table} of tables) await assert.rejects(sql.begin(async q => { await q.unsafe('SET LOCAL ROLE ' + role); await q.unsafe('SELECT * FROM app.' + table); }), /permission denied/);
  const [bucket] = await sql`SELECT public, file_size_limit::int AS max FROM storage.buckets`; assert.deepEqual({...bucket}, {public: false, max: 50 * 1024 * 1024}); assert.equal((await sql`SELECT 1 FROM pg_policies`).length, 0);
});

test('families of other people than the owner have a share of the space', async t => {
  const {a, id, person} = await setup(t, {maxFile: 600, quota: 5000, guestQuota: 500, guestsQuota: 800, guestFamilies: 2}), make = async (c, name) => (await c.ok('POST', '/families', {name})).family.id;
  const [b, c] = [await person('Berta'), await person('Carl')], [one, two] = [await make(b, 'B'), await make(c, 'C')];
  assert.deepEqual(await b.upload(one, 'f', 'x'.repeat(501)), [413, 'quota']); assert.deepEqual(await b.upload(one, 'f', 'x'.repeat(500)), [200]);
  const third = await make(b, 'B2'); await b.fails(409, 'too_many_families', 'POST', '/families', {name: 'B3'});
  assert.deepEqual(await c.upload(two, 'f', 'x'.repeat(301)), [413, 'quota']); assert.deepEqual(await c.upload(two, 'f', 'x'.repeat(300)), [200]); assert.deepEqual(await b.upload(third, 'f', 'x'), [413, 'quota']);
  assert.deepEqual(await a.upload(id, 'f', 'x'.repeat(600)), [200]);
  const space = await b.ok('GET', '/space?family=' + one); assert.deepEqual([space.used, space.max], [500, 500]); await b.fails(403, 'forbidden', 'GET', '/space?family=' + two);
});

test('shares: files are counted as stored, room is made only where it is short, handing over changes nothing', async t => {
  const {sql, a, id, person, join, stored} = await setup(t, {maxFile: 600, quota: 1500, guestQuota: 500, guestsQuota: 800, guestFamilies: 1}), make = async (c, name) => (await c.ok('POST', '/families', {name})).family.id;
  const [b, c] = [await person('Berta'), await person('Carl')], [one, two] = [await make(b, 'B'), await make(c, 'C')], age = () => sql`UPDATE app.files SET orphaned = now() - interval '2 hours'`;
  /* Announcing a file again that is there, with another size, takes nothing from others */
  assert.deepEqual(await b.upload(one, 'f', 'x'.repeat(100)), [200]); assert.deepEqual((await b.ask(one, ['f', 600])).urls, {f: null});
  assert.deepEqual(await c.upload(two, 'f', 'x'.repeat(500)), [200]); assert.deepEqual(await b.upload(one, 'g', 'x'.repeat(200)), [200]);
  assert.deepEqual(await a.upload(id, 'f', 'x'.repeat(100)), [200]);
  /* Announced but not arrived counts for the family and for all guests */
  assert.deepEqual(await b.upload(one, 'h', 'x'), [413, 'quota']); await sql`DELETE FROM storage.objects WHERE name = ${two + '/f'}`; assert.deepEqual(await b.upload(one, 'h', 'x'), [413, 'quota']);
  await sql`UPDATE app.files SET asked = now() - interval '3 hours' WHERE family = ${two}`; assert.deepEqual(await b.upload(one, 'h', 'x'), [200]);
  /* Own share full: only own files make room. All guests full: never those of the owner. */
  await c.upload(two, 'k', 'x'.repeat(50)); await age(); assert.deepEqual(await b.upload(one, 'big', 'x'.repeat(400)), [200]); assert.deepEqual([stored(one), stored(id)], [['big'], ['f']]); assert.ok(stored(two).includes('k'));
  await age(); assert.deepEqual(await c.upload(two, 'l', 'x'.repeat(450)), [200]); assert.ok(!stored(one).length && !stored(two).includes('k')); assert.deepEqual(stored(id), ['f']);
  /* A guest cannot get more space by handing a family to the owner; one given away by the owner keeps the room it had */
  const over = (c, family, who) => c.call('POST', `/families/${family}/handover`, {userId: who.user.id, password: PASSWORD}).then(r => [r.status, r.error]);
  await join(b, one, a, 'viewer'); assert.deepEqual(await over(b, one, a), [200, undefined]); assert.deepEqual(await a.upload(one, 'x', 'x'.repeat(501)), [413, 'quota']); assert.equal((await a.ok('GET', '/space?family=' + one)).max, 500);
  await join(a, id, b, 'viewer'); assert.deepEqual(await over(a, id, b), [200, undefined]); assert.deepEqual(await b.upload(id, 'x', 'x'.repeat(501)), [200]);
  /* Nobody gets more families than they may have, also not two at once; the owner may have any number */
  await b.fails(409, 'too_many_families', 'POST', '/families', {name: 'More'}); assert.deepEqual(await over(a, one, b), [409, 'too_many_families']); assert.equal((await a.ok('GET', `/families/${one}/members`)).members.find(m => m.role === 'creator').name, 'Anna');
  const d = await person('Dora'), three = await make(a, 'D'); for (const f of [one, three]) await join(a, f, d, 'editor');
  assert.deepEqual((await Promise.all([over(a, one, d), over(a, three, d), d.call('POST', '/families', {name: 'More'}).then(r => [r.status])])).map(r => r[0]).sort().slice(1), [409, 409]);
});
