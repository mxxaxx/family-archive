import test from 'node:test';
import assert from 'node:assert/strict';
import {PASSWORD, start} from './helper.js';

test('sign up, sign in, sign out', async t => {
  const {client, person, app} = await start(t), a = client();
  let me = await a.ok('GET', '/me');
  assert.deepEqual([me.user, me.families, me.config], [null, [], {signups: 'open', mail: false, maxFile: app.config.maxFile}]);
  assert.equal(me.headers.get('cache-control'), 'no-store');
  await a.fails(401, 'signed_out', 'PATCH', '/me', {name: 'x'});
  const res = await a.raw('POST', '/api/signup', {headers: {'content-type': 'application/json'}, body: JSON.stringify({name: ' Anna  Blum ', email: ' Anna@Example.org ', password: PASSWORD})});
  assert.equal(res.status, 201);
  assert.match(res.headers.get('set-cookie'), /^session=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=5184000$/);
  const {user} = await res.json();
  assert.deepEqual([user.name, user.email, Object.keys(user)], ['Anna Blum', 'anna@example.org', ['id', 'email', 'name']]);
  assert.deepEqual((await a.ok('GET', '/me')).user, user);
  assert.equal((await a.ok('PATCH', '/me', {name: 'Änne'})).user.name, 'Änne');
  const old = a.cookie; await a.ok('POST', '/logout');
  a.cookie = old; assert.equal((await a.ok('GET', '/me')).user, null);

  const b = client(), signup = body => ['POST', '/signup', {name: 'B', email: 'b@example.org', password: PASSWORD, ...body}];
  await b.fails(409, 'email_taken', ...signup({email: 'ANNA@example.org'}));
  for (const password of ['short', 'Password123', 'aaaaaaaaaaaa', 'b@example.org', 'x'.repeat(201)]) await b.fails(400, 'weak_password', ...signup({password}));
  for (const [field, value] of [['email', 'nope'], ['email', 'a@b\r\nBcc: c@d'], ['email', 5], ['name', ' '], ['name', 'x'.repeat(101)], ['password', null]]) assert.equal((await b.fails(400, 'invalid', ...signup({[field]: value}))).field, field);
  await b.fails(401, 'wrong_login', 'POST', '/login', {email: 'anna@example.org', password: 'wrong wrong wrong'});
  await b.fails(401, 'wrong_login', 'POST', '/login', {email: 'nobody@example.org', password: PASSWORD});
  assert.equal((await b.ok('POST', '/login', {email: 'ANNA@example.org', password: PASSWORD})).user.id, user.id);
  await person('Berta');
});

test('sessions: renewal, expiry, ending the others, password change', async t => {
  const {app, person, client} = await start(t), a = await person('Anna'), b = client(), login = password => ['POST', '/login', {email: a.email, password}];
  assert.equal((await a.ok('GET', '/me')).headers.get('set-cookie'), null);
  app.db.run('UPDATE sessions SET expires = ?', Date.now() + 5000);
  assert.ok((await a.ok('GET', '/me')).headers.get('set-cookie'));
  assert.ok(app.db.get('SELECT expires FROM sessions').expires > Date.now() + 59 * 864e5);
  await b.ok(...login(PASSWORD)); await a.ok('POST', '/me/logout-others');
  assert.equal((await b.ok('GET', '/me')).user, null);
  await b.ok(...login(PASSWORD));
  await a.fails(403, 'wrong_password', 'POST', '/me/password', {current: 'wrong wrong', password: 'another good one'});
  await a.fails(400, 'weak_password', 'POST', '/me/password', {current: PASSWORD, password: 'short'});
  await a.ok('POST', '/me/password', {current: PASSWORD, password: 'another good one'});
  assert.ok((await a.ok('GET', '/me')).user); assert.equal((await b.ok('GET', '/me')).user, null);
  await b.fails(401, 'wrong_login', ...login(PASSWORD)); await b.ok(...login('another good one'));
  app.db.run('UPDATE sessions SET expires = 1');
  assert.equal((await a.ok('GET', '/me')).user, null);
  await app.sweep(); assert.equal(app.db.get('SELECT count(*) AS n FROM sessions').n, 0);
  assert.ok(!JSON.stringify(app.db.all('SELECT * FROM users')).includes(PASSWORD));
});

test('requests from other sites are refused', async t => {
  const {person, base} = await start(t), a = await person('Anna'), json = {'content-type': 'application/json'};
  const post = async headers => (await fetch(base + '/api/families', {method: 'POST', body: '{"name":"X"}', headers: {cookie: a.cookie, ...headers}})).status;
  assert.equal(await post({...json, origin: base}), 201);
  assert.equal(await post({...json, 'sec-fetch-site': 'same-origin'}), 201);
  for (const headers of [json, {...json, origin: 'https://evil.example'}, {...json, origin: 'null'}, {...json, origin: base, 'sec-fetch-site': 'cross-site'}, {...json, 'sec-fetch-site': 'same-site'}, {origin: base, 'content-type': 'text/plain'}]) assert.equal(await post(headers), 403, JSON.stringify(headers));
  assert.equal((await fetch(base + '/api/families/x/files/y', {method: 'PUT', body: 'x', headers: {cookie: a.cookie}})).status, 403);
});

test('https address: secure cookie, fixed origin, HSTS', async t => {
  const {person, base} = await start(t, {publicUrl: 'https://archive.example.org'}), a = await person('Anna');
  assert.match(a.cookie, /^__Host-session=/);
  const res = await fetch(base + '/api/logout', {method: 'POST', body: '{}', headers: {origin: base, 'content-type': 'application/json'}});
  assert.equal(res.status, 403); assert.ok(res.headers.get('strict-transport-security'));
});

test('signups=invite', async t => {
  const {client, person} = await start(t, {signups: 'invite'}), c = client();
  assert.equal((await c.ok('GET', '/me')).config.signups, 'open');
  const a = await person('Anna'), body = {name: 'B', email: 'b@example.org', password: PASSWORD};
  assert.equal((await c.ok('GET', '/me')).config.signups, 'invite');
  await c.fails(403, 'signups_closed', 'POST', '/signup', body);
  await c.fails(403, 'signups_closed', 'POST', '/signup', {...body, invite: 'nonsense'});
  const {family} = await a.ok('POST', '/families', {name: 'Blum'}), {token} = await a.ok('POST', `/families/${family.id}/invites`, {role: 'viewer'});
  await c.ok('POST', '/signup', {...body, invite: token});
  assert.deepEqual((await c.ok('GET', '/me')).families, []);
  assert.equal((await c.ok('POST', '/invites/accept', {token})).family.role, 'viewer');
});

test('forgotten password', async t => {
  const sent = [], mailer = {sendMail: async m => { sent.push(m); }};
  const {app, client, person} = await start(t, {mailer, publicUrl: 'https://archive.example.org', limits: {forgotEmail: [2, 60_000]}}), a = await person('Anna'), c = client();
  assert.equal((await c.ok('GET', '/me')).config.mail, true);
  await c.ok('POST', '/forgot', {email: 'nobody@example.org', lang: 'en'}); assert.equal(sent.length, 0);
  await c.ok('POST', '/forgot', {email: 'ANNA@example.org', lang: 'de'});
  assert.equal(sent[0].to.address, a.email); assert.match(sent[0].subject, /Passwort/);
  const token = m => /https:\/\/archive\.example\.org\/#reset-([\w-]{43})/.exec(m.text)[1], one = token(sent[0]);
  assert.ok(!JSON.stringify(app.db.all('SELECT * FROM resets')).includes(one));
  await c.fails(410, 'expired', 'POST', '/reset', {token: 'x', password: 'brand new password'});
  await c.fails(400, 'weak_password', 'POST', '/reset', {token: one, password: 'short'});
  assert.equal((await c.ok('POST', '/reset', {token: one, password: 'brand new password'})).user.id, a.user.id);
  assert.ok((await c.ok('GET', '/me')).user); assert.equal((await a.ok('GET', '/me')).user, null);
  await c.fails(410, 'expired', 'POST', '/reset', {token: one, password: 'brand new password'});
  await c.ok('POST', '/forgot', {email: a.email, lang: 'en'}); assert.match(sent[1].subject, /password/);
  app.db.run('UPDATE resets SET expires = 1');
  await c.fails(410, 'expired', 'POST', '/reset', {token: token(sent[1]), password: 'brand new password'});
  await c.ok('POST', '/forgot', {email: a.email}); assert.equal(sent.length, 2, 'no more than two mails, silently');
});

test('no mail without SMTP', async t => { const {client} = await start(t); await client().fails(501, 'no_mail', 'POST', '/forgot', {email: 'a@b.c'}); });

test('too many tries', async t => {
  const {client, person, base} = await start(t, {trustProxy: 1, limits: {loginEmail: [2, 60_000], login: [4, 60_000], password: [1, 60_000]}}), a = await person('Anna');
  const from = async (forwarded, email, password = 'wrong wrong') => fetch(base + '/api/login', {method: 'POST', body: JSON.stringify({email, password}), headers: {origin: base, 'content-type': 'application/json', 'x-forwarded-for': forwarded}});
  for (let i = 0; i < 5; i++) assert.equal((await from('9.9.9.9', a.email, PASSWORD)).status, 200, 'successes do not count');
  assert.equal((await from('9.9.9.9', a.email)).status, 401); assert.equal((await from('9.9.9.9', a.email)).status, 401);
  const res = await from('6.6.6.6, 9.9.9.9', a.email, PASSWORD);
  assert.deepEqual([res.status, (await res.json()).error, Number(res.headers.get('retry-after')) > 0], [429, 'slow_down', true]);
  assert.equal((await from('8.8.8.8', a.email, PASSWORD)).status, 200);
  for (const status of [401, 429]) assert.equal((await from('9.9.9.9', 'other@example.org')).status, status);
  await a.fails(403, 'wrong_password', 'DELETE', '/me', {password: 'x'}); await a.fails(429, 'slow_down', 'DELETE', '/me', {password: PASSWORD});
});

test('bad bodies and unknown addresses', async t => {
  const {person} = await start(t), a = await person('Anna'), post = body => a.raw('POST', '/api/families', {body, headers: {'content-type': 'application/json'}});
  for (const body of ['{', '[]', 'null', '{}', '{"name":["x"]}']) assert.equal((await post(body)).status, 400, body);
  assert.equal((await post(JSON.stringify({name: 'x'.repeat(70_000)}))).status, 413);
  assert.equal((await post(new Blob(['x'.repeat(70_000)]).stream())).status, 413);
  await a.fails(404, 'not_found', 'GET', '/nothing');
  const res = await a.raw('GET', '/healthz'); assert.equal(await res.text(), 'ok');
});

test('deleting an account', async t => {
  const {app, household} = await start(t), {id, creator, editor} = await household();
  await editor.fails(403, 'wrong_password', 'DELETE', '/me', {password: 'wrong wrong'});
  assert.deepEqual((await creator.fails(409, 'still_creator', 'DELETE', '/me', {password: PASSWORD})).families, ['Blum']);
  await editor.ok('DELETE', '/me', {password: PASSWORD});
  assert.equal(editor.cookie, '');
  await editor.fails(401, 'wrong_login', 'POST', '/login', {email: editor.email, password: PASSWORD});
  assert.equal((await creator.ok('GET', `/families/${id}/members`)).members.length, 2);
  assert.equal(app.db.get('SELECT count(*) AS n FROM sessions WHERE user = ?', editor.user.id).n, 0);
});
