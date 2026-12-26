import {createHash} from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {ORIGIN, PASSWORD, start, until} from './helper.js';

const JSON_TYPE = {'content-type': 'application/json'};

test('sign up, sign in, sign out', async t => {
  const {client, person, sql} = await start(t), a = client();
  let me = await a.ok('GET', '/me');
  assert.deepEqual([me.user, me.families, me.config], [null, [], {signups: 'open', maxFile: 50e6, quota: 950e6}]);
  assert.equal(me.headers.get('cache-control'), 'no-store');
  await a.fails(401, 'signed_out', 'PATCH', '/me', {name: 'x'});
  const made = await a.ok('POST', '/signup', {name: ' Anna  Blum ', username: ' @Anna.B ', email: ' Anna@Example.org ', password: PASSWORD}), {user} = made;
  assert.deepEqual([made.status, made.headers.get('set-cookie'), user], [201, null, {id: user.id, name: 'Anna Blum', username: 'anna.b', email: 'anna@example.org', owner: true}]); assert.match(made.token, /^[\w-]{43}$/);
  assert.deepEqual((await a.ok('GET', '/me')).user, user);
  assert.equal((await a.ok('PATCH', '/me', {name: 'Änne'})).user.name, 'Änne');
  await a.ok('POST', '/logout'); assert.equal((await a.ok('GET', '/me')).user, null);

  const b = client(), signup = body => ['POST', '/signup', {name: 'B', username: 'bert', email: 'b@example.org', password: PASSWORD, ...body}];
  await b.fails(409, 'email_taken', ...signup({email: 'ANNA@example.org'}));
  for (const password of ['short', 'Password123', 'aaaaaaaaaaaa', 'b@example.org', 'x'.repeat(201)]) await b.fails(400, 'weak_password', ...signup({password}));
  for (const [field, value] of [['email', 'nope'], ['email', 'a@b\r\nBcc: c@d'], ['email', 5], ['name', ' '], ['name', 'x'.repeat(101)], ['name', 'a\0b'], ['password', null]]) assert.equal((await b.fails(400, 'invalid', ...signup({[field]: value}))).field, field);
  await b.fails(401, 'wrong_login', 'POST', '/login', {email: 'anna@example.org', password: 'wrong wrong wrong'});
  await b.fails(401, 'wrong_login', 'POST', '/login', {email: 'nobody@example.org', password: PASSWORD});
  assert.equal((await b.ok('POST', '/login', {email: 'ANNA@example.org', password: PASSWORD})).user.id, user.id);
  assert.equal((await person('Berta')).user.owner, undefined);
  const stored = JSON.stringify([await sql`SELECT * FROM app.users`, await sql`SELECT * FROM app.sessions`, await sql`SELECT * FROM app.limits`]);
  for (const secret of [PASSWORD, b.token, '127.0.0.1']) assert.ok(!stored.includes(secret), secret);
});

test('sessions: renewal, expiry, ending the others, password change', async t => {
  const {sql, sweep, person, client} = await start(t), a = await person('Anna'), b = client(), copy = client(), login = password => ['POST', '/login', {email: a.email, password}];
  const days = async () => (await sql`SELECT extract(epoch FROM expires - now()) / 86400 AS d FROM app.sessions`)[0].d;
  await sql`UPDATE app.sessions SET expires = now() + interval '5 seconds'`;
  assert.ok((await a.ok('GET', '/me')).user); assert.ok(await days() > 59);
  await b.ok(...login(PASSWORD)); await a.ok('POST', '/me/logout-others');
  assert.equal((await b.ok('GET', '/me')).user, null);
  await b.ok(...login(PASSWORD));
  await a.fails(403, 'wrong_password', 'POST', '/me/password', {current: 'wrong wrong', password: 'another good one'});
  await a.fails(400, 'weak_password', 'POST', '/me/password', {current: PASSWORD, password: 'short'});
  copy.token = a.token; await a.ok('POST', '/me/password', {current: PASSWORD, password: 'another good one'});
  assert.notEqual(a.token, copy.token); assert.ok((await a.ok('GET', '/me')).user); for (const c of [b, copy]) assert.equal((await c.ok('GET', '/me')).user, null);
  await b.fails(401, 'wrong_login', ...login(PASSWORD)); await b.ok(...login('another good one'));
  await sql`UPDATE app.sessions SET expires = '2000-01-01'`;
  assert.equal((await a.ok('GET', '/me')).user, null);
  await sweep(); assert.equal((await sql`SELECT 1 FROM app.sessions`).length, 0);
});

test('only the page may ask from a browser', async t => {
  const {person, api, sql} = await start(t), a = await person('Anna'), auth = {authorization: 'Bearer ' + a.token};
  const post = headers => fetch(api + '/families', {method: 'POST', body: '{"name":"X"}', headers: {...auth, ...headers}});
  let r = await post({...JSON_TYPE, origin: ORIGIN}); assert.deepEqual([r.status, r.headers.get('access-control-allow-origin'), r.headers.get('vary')], [201, ORIGIN, 'Origin']);
  assert.equal((await post(JSON_TYPE)).status, 201, 'outside a browser there is no origin');
  for (const headers of [{...JSON_TYPE, origin: 'https://evil.example'}, {...JSON_TYPE, origin: 'null'}, {...JSON_TYPE, origin: 'http://localhost:8080'}, {...JSON_TYPE, origin: ORIGIN + '.evil.example'}, {origin: ORIGIN, 'content-type': 'text/plain'}]) assert.equal((await post(headers)).status, 403, JSON.stringify(headers));
  assert.equal((await sql`SELECT 1 FROM app.families`).length, 2);
  const preflight = origin => fetch(api + '/me', {method: 'OPTIONS', headers: {origin, 'access-control-request-method': 'PATCH', 'access-control-request-headers': 'authorization,content-type'}});
  r = await preflight(ORIGIN); assert.deepEqual([r.status, r.headers.get('access-control-allow-origin'), r.headers.get('access-control-allow-headers')], [204, ORIGIN, 'authorization, content-type']); assert.equal(r.headers.get('access-control-allow-credentials'), null);
  r = await preflight('https://evil.example'); assert.deepEqual([r.status, r.headers.get('access-control-allow-origin')], [403, null]);
  r = await fetch(api + '/me', {headers: {...auth, origin: 'https://evil.example'}}); assert.equal(r.headers.get('access-control-allow-origin'), null);
});

test('the function as it is deployed: settings from the environment', async t => {
  const {client, api, log} = await start(t, {}, {entry: 'supabase/functions/api/index.ts', env: {ALLOWED_ORIGINS: '', DEV: '', SIGNUPS: 'invite', SUPABASE_SERVICE_ROLE_KEY: '', SUPABASE_SECRET_KEYS: '{"default":"sb_secret_x"}', DENO_SERVE_ADDRESS: 'tcp:127.0.0.1:' + (20000 + process.pid % 30000)}}), a = client();
  assert.deepEqual(await (await fetch(api + '/health')).json(), {ok: true}, log);
  await a.ok('POST', '/signup', {name: 'Anna', username: 'anna', email: 'anna@example.org', password: PASSWORD}); /* at full cost */
  await client().fails(403, 'signups_closed', 'POST', '/signup', {name: 'B', username: 'bert', email: 'b@example.org', password: PASSWORD});
});

test('sign-up by invitation, after the very first account', async t => {
  const {client, sql} = await start(t, {signups: 'invite'}), all = ['a', 'b', 'c'].map(n => ({c: client(), body: {name: n, username: 'user-' + n, email: n + '@example.org', password: PASSWORD}}));
  assert.equal((await all[0].c.ok('GET', '/me')).config.signups, 'open');
  assert.deepEqual((await Promise.all(all.map(({c, body}) => c.call('POST', '/signup', body)))).map(r => r.status).sort(), [201, 403, 403], 'three at once');
  assert.equal((await sql`SELECT 1 FROM app.users WHERE owner`).length, 1);
  const a = all.find(x => x.c.token).c, {c, body} = all.find(x => !x.c.token);
  assert.equal((await c.ok('GET', '/me')).config.signups, 'invite');
  await c.fails(403, 'signups_closed', 'POST', '/signup', {...body, invite: 'nonsense'});
  const {family} = await a.ok('POST', '/families', {name: 'Blum'}), {token} = await a.ok('POST', `/families/${family.id}/invites`, {role: 'viewer'});
  await c.ok('POST', '/signup', {...body, invite: token});
  assert.deepEqual((await c.ok('GET', '/me')).families, []);
  assert.equal((await c.ok('POST', '/invites/accept', {token})).family.role, 'viewer');
});

test('the owner of the site opens and closes sign-up', async t => {
  const {client, household} = await start(t), {owner, creator} = await household(), body = n => ({name: n, username: 'user-' + n, email: n + '@example.org', password: PASSWORD});
  await creator.fails(403, 'forbidden', 'PATCH', '/site', {signups: 'invite'}); await owner.fails(400, 'invalid', 'PATCH', '/site', {signups: 'x'});
  await owner.ok('PATCH', '/site', {signups: 'invite'}); assert.equal((await client().ok('GET', '/me')).config.signups, 'invite');
  await client().fails(403, 'signups_closed', 'POST', '/signup', body('x')); await owner.ok('PATCH', '/site', {signups: 'open'}); await client().ok('POST', '/signup', body('x'));
});

const useSetup = async (sql, token = 'a'.repeat(43)) => { await sql`UPDATE app.meta SET setup = ${createHash('sha256').update(token).digest('hex')}`; return token; };
const someone = (n, more) => ({name: n, username: 'user-' + n, email: n + '@example.org', password: PASSWORD, ...more});

test('others sign up before the owner, and only the set-up link makes an owner', async t => {
  const {sql, client} = await start(t), setup = await useSetup(sql), a = client(), b = client(), owners = async () => (await sql`SELECT name FROM app.users WHERE owner`).map(u => u.name);
  assert.equal((await a.ok('GET', '/me')).config.signups, 'open');
  assert.equal((await a.ok('POST', '/signup', someone('a', {owner: true}))).user.owner, undefined); await a.ok('POST', '/families', {name: 'Vogel'});
  assert.equal((await b.ok('POST', '/signup', someone('b', {invite: 'b'.repeat(43)}))).user.owner, undefined);
  await a.fails(403, 'forbidden', 'PATCH', '/site', {signups: 'invite'}); assert.deepEqual(await owners(), []);
  for (const wrong of ['b'.repeat(43), '', null, 5]) await client().fails(410, 'expired', 'POST', '/signup', someone('c', {setup: wrong}));
  /* Twice at once: one owner. The page of the first version sends the link as "invite". */
  const both = await Promise.all([client().call('POST', '/signup', someone('d', {setup})), client().call('POST', '/signup', someone('e', {setup}))]);
  assert.deepEqual(both.map(r => r.status).sort(), [201, 410]); assert.equal(both.find(r => r.status === 201).user.owner, true); assert.equal((await owners()).length, 1);
  await client().fails(410, 'expired', 'POST', '/signup', someone('f', {setup})); assert.equal((await client().ok('POST', '/signup', someone('g', {invite: setup}))).user.owner, undefined);
  await a.fails(410, 'expired', 'POST', '/site/owner', {token: setup}); assert.equal((await owners()).length, 1);
});

test('the set-up link as the first version of the page sends it, also while sign-up is closed', async t => {
  const {sql, client} = await start(t, {signups: 'invite'}), setup = await useSetup(sql);
  assert.equal((await client().ok('GET', '/me')).config.signups, 'invite'); await client().fails(403, 'signups_closed', 'POST', '/signup', someone('a'));
  assert.equal((await client().ok('POST', '/signup', someone('b', {invite: setup}))).user.owner, true); await client().fails(403, 'signups_closed', 'POST', '/signup', someone('c', {invite: setup}));
});

test('an account that is there already becomes the owner with the set-up link', async t => {
  const {sql, client, person} = await start(t), a = await person('Anna'); assert.equal(a.user.owner, true); await sql`UPDATE app.users SET owner = false`;
  await a.fails(410, 'expired', 'POST', '/site/owner', {token: 'x'}); /* no set-up link in the database */
  const token = await useSetup(sql), b = await person('Berta'), {family} = await b.ok('POST', '/families', {name: 'Vogel'}), other = (await a.ok('POST', '/families', {name: 'Blum'})).family;
  await client().fails(401, 'signed_out', 'POST', '/site/owner', {token}); await b.fails(410, 'expired', 'POST', '/site/owner', {token: 'b'.repeat(43)}); await b.fails(400, 'invalid', 'POST', '/site/owner', {});
  assert.equal((await b.ok('POST', '/site/owner', {token})).user.owner, true); assert.equal((await b.ok('GET', '/me')).user.owner, true);
  assert.deepEqual((await sql`SELECT id, guest FROM app.families`).filter(f => !f.guest).map(f => f.id), [family.id]); assert.ok(other.id);
  await a.fails(410, 'expired', 'POST', '/site/owner', {token}); assert.equal((await a.ok('GET', '/me')).user.owner, undefined);
});

test('password links from the owner of the site', async t => {
  const {sql, client, household} = await start(t), {owner, creator, editor, viewer, stranger} = await household(), c = client(), link = email => owner.ok('POST', '/reset-links', {email});
  for (const who of [creator, editor, viewer, stranger]) await who.fails(403, 'forbidden', 'POST', '/reset-links', {email: owner.email});
  await c.fails(401, 'signed_out', 'POST', '/reset-links', {email: owner.email}); assert.equal((await sql`SELECT 1 FROM app.resets`).length, 0);
  await owner.fails(404, 'not_found', 'POST', '/reset-links', {email: 'nobody@example.org'}); await owner.fails(400, 'invalid', 'POST', '/reset-links', {email: 'x'});
  const first = await link(editor.email), {token, expires} = await link('EMIL@example.org'); assert.ok(Math.abs(Date.parse(expires) - Date.now() - 36e5) < 60_000);
  assert.ok(!JSON.stringify(await sql`SELECT * FROM app.resets`).includes(token));
  for (const t of ['x', first.token]) await c.fails(410, 'expired', 'POST', '/reset', {token: t, password: 'brand new password'});
  await c.fails(400, 'weak_password', 'POST', '/reset', {token, password: 'short'});
  const all = await Promise.all([c, client()].map(x => x.call('POST', '/reset', {token, password: 'brand new password'}))); assert.deepEqual(all.map(r => r.status).sort(), [200, 410]);
  assert.equal(all.find(r => r.user).user.id, editor.user.id); assert.equal((await editor.ok('GET', '/me')).user, null);
  await c.ok('POST', '/login', {email: editor.email, password: 'brand new password'});
  const late = await link(editor.email); await sql`UPDATE app.resets SET expires = '2000-01-01'`; await c.fails(410, 'expired', 'POST', '/reset', {token: late.token, password: 'brand new password'});
});

test('too many tries, whatever address the caller claims', async t => {
  const {client, person} = await start(t, {limits: {loginEmail: [2, 60], login: [4, 60], password: [1, 60]}}), a = await person('Anna'), c = client();
  const from = (ip, email, password = 'wrong wrong', more = {}) => c.raw('POST', '/login', {body: JSON.stringify({email, password}), headers: {...JSON_TYPE, 'x-test-ip': ip, ...more}});
  for (let i = 0; i < 5; i++) assert.equal((await from('9.9.9.9', a.email, PASSWORD)).status, 200, 'successes do not count');
  assert.deepEqual((await Promise.all([1, 2].map(() => from('9.9.9.9', a.email)))).map(r => r.status), [401, 401]);
  const res = await from('9.9.9.9', a.email, PASSWORD, {'x-forwarded-for': '6.6.6.6', 'cf-connecting-ip': '6.6.6.6'});
  assert.deepEqual([res.status, (await res.json()).error, Number(res.headers.get('retry-after')) > 0, res.headers.get('access-control-expose-headers')], [429, 'slow_down', true, 'Retry-After']);
  assert.equal((await from('8.8.8.8', a.email, PASSWORD)).status, 200);
  for (const status of [401, 429]) assert.equal((await from('9.9.9.9', 'other@example.org')).status, status);
  await a.fails(403, 'wrong_password', 'DELETE', '/me', {password: 'x'}); await a.fails(429, 'slow_down', 'DELETE', '/me', {password: PASSWORD});
});

test('the address of the caller', async () => {
  const {clientAddress} = await import('../supabase/functions/api/http.js'), of = h => clientAddress(new Headers(h));
  for (const [headers, address] of [[{'cf-connecting-ip': '7.7.7.7', 'x-forwarded-for': '1.1.1.1'}, '7.7.7.7'], [{'x-forwarded-for': '1.1.1.1, 7.7.7.7'}, '7.7.7.7'], [{'x-forwarded-for': '7.7.7.7:4001'}, '7.7.7.7'],
    [{'x-forwarded-for': '[2001:db8::1]:4001'}, '2001:db8:0:0'], [{'cf-connecting-ip': '2001:db8:0:0:5::1'}, '2001:db8:0:0'], [{}, 'unknown']]) assert.equal(of(headers), address);
});

test('password checks: right ones count too, and the queue has an end', async t => {
  const one = await start(t, {limits: {hash: [3, 60]}}), a = await one.person('Anna'), login = () => a.call('POST', '/login', {email: a.email, password: PASSWORD}).then(r => r.status);
  assert.deepEqual([await login(), await login(), await login(), await login()], [200, 200, 200, 429]);
  const two = await start(t, {scrypt: [2 ** 14, 8, 1], maxWaiting: 2, limits: {hash: [1000, 60]}}), c = two.client(), all = await Promise.all(Array.from({length: 30}, (_, i) => c.call('POST', '/login', {email: `x${i}@example.org`, password: 'x'}).then(r => r.status)));
  assert.ok(all.includes(401) && all.includes(429), all.join()); assert.equal((await c.call('POST', '/login', {email: 'x@example.org', password: 'x'})).status, 401);
});

test('bad bodies and unknown addresses', async t => {
  const {person, api} = await start(t), a = await person('Anna'), post = body => a.raw('POST', '/families', {body, headers: JSON_TYPE});
  for (const body of ['{', '[]', 'null', '{}', '{"name":["x"]}']) assert.equal((await post(body)).status, 400, body);
  assert.equal((await post(JSON.stringify({name: 'x'.repeat(70_000)}))).status, 413);
  assert.equal((await post(new Blob(['x'.repeat(70_000)]).stream())).status, 413);
  await a.fails(404, 'not_found', 'GET', '/nothing'); await a.fails(404, 'not_found', 'POST', '/forgot', {email: a.email});
  for (const authorization of ['Bearer x', 'Bearer ' + 'x'.repeat(43), 'Basic ' + a.token, a.token]) assert.equal((await fetch(api + '/me', {method: 'PATCH', body: '{}', headers: {...JSON_TYPE, authorization}})).status, 401, authorization);
});

test('deleting an account', async t => {
  const {sql, household} = await start(t), {id, owner, creator, editor} = await household();
  await editor.fails(403, 'wrong_password', 'DELETE', '/me', {password: 'wrong wrong'});
  assert.deepEqual((await creator.fails(409, 'still_creator', 'DELETE', '/me', {password: PASSWORD})).families, ['Blum']);
  await owner.fails(409, 'still_owner', 'DELETE', '/me', {password: PASSWORD});
  await editor.ok('DELETE', '/me', {password: PASSWORD});
  assert.equal((await editor.ok('GET', '/me')).user, null);
  await editor.fails(401, 'wrong_login', 'POST', '/login', {email: editor.email, password: PASSWORD});
  assert.equal((await creator.ok('GET', `/families/${id}/members`)).members.length, 3);
  await sql`DELETE FROM app.families`; await sql`DELETE FROM app.users WHERE NOT owner`; await owner.ok('DELETE', '/me', {password: PASSWORD}); assert.equal((await owner.ok('GET', '/me')).config.signups, 'open');
});

test('nothing about people reaches the log', async t => {
  const site = await start(t), a = await site.person('Anna'); site.broken = true; const {family: {id}} = await a.ok('POST', '/families', {name: 'Geheim'});
  assert.equal((await a.ask(id, ['oma-elfriede', 5])).status, 500); await until(() => site.log.includes('failed'), 'log'); assert.doesNotMatch(site.log, /elfriede|anna|geheim/i);
});
