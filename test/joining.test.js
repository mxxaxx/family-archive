import test from 'node:test';
import assert from 'node:assert/strict';
import {PASSWORD, start} from './helper.js';

/* A household and shorter ways to say what happens in it */
async function setup(t, options) {
  const site = await start(t, options), h = await site.household(), F = `/families/${h.id}`;
  const list = async (c = h.creator) => { const {code, offers, requests} = await c.ok('GET', F + '/members'); return {code, offers, requests}; };
  const mine = async c => { const {offers, requests, families} = await c.ok('GET', '/me'); return {offers, requests, families}; };
  const roles = async () => Object.fromEntries((await h.creator.ok('GET', F + '/members')).members.map(m => [m.name, m.role]));
  return {...site, ...h, F, list, mine, roles, member: c => `${F}/members/${c.user.id}`, asks: () => site.sql`SELECT * FROM app.asks`};
}
const plain = ({headers, ...r}) => r;

test('usernames: case, @, Unicode, reserved, unique also in a race', async t => {
  const {client, person} = await start(t), anna = await person('Anna'), body = (username, email) => ({name: 'X', username, email: email + '@example.org', password: PASSWORD});
  for (const bad of ['ab', 'x'.repeat(31), '.anna', '-anna', '_anna', 'änne', 'an na', 'anna@home', '@@anna', 'an\nna', 'anna\0', '\u212Aarl', 'аnna', 'ﬁna', '', null, 5, ['anna'], undefined])
    assert.equal((await client().fails(400, 'invalid', 'POST', '/signup', body(bad, 'x'))).field, 'username', String(bad));
  for (const name of ['admin', 'ROOT', '@Support', 'sys.tem', 'ad-min']) await client().fails(409, 'username_taken', 'POST', '/signup', body(name, 'x'));
  for (const name of ['anna', 'ANNA', ' @aNNa ']) await client().fails(409, 'username_taken', 'POST', '/signup', body(name, 'x'));
  assert.deepEqual((await Promise.all([1, 2, 3].map(i => client().call('POST', '/signup', body('Same', 'same' + i))))).map(r => [r.status, r.error]).sort(), [[201, undefined], [409, 'username_taken'], [409, 'username_taken']]);
  const longest = 'x'.repeat(30); assert.equal((await client().ok('POST', '/signup', body(longest, 'long'))).user.username, longest);
  assert.equal((await anna.ok('PATCH', '/me', {username: '@Anna_2.x'})).user.username, 'anna_2.x'); assert.deepEqual([(await anna.ok('GET', '/me')).user.username, (await anna.ok('GET', '/me')).user.name], ['anna_2.x', 'Anna']);
  await anna.fails(409, 'username_taken', 'PATCH', '/me', {username: 'SAME'}); await anna.fails(409, 'username_taken', 'PATCH', '/me', {username: 'root'}); await anna.fails(400, 'invalid', 'PATCH', '/me', {username: 'ä'});
  const both = await Promise.all([anna.ok('PATCH', '/me', {username: 'anna3'}), anna.ok('PATCH', '/me', {name: 'Änne'})]); assert.equal(both.length, 2);
  const {user} = await anna.ok('GET', '/me'); assert.deepEqual([user.username, user.name], ['anna3', 'Änne'], 'neither change undoes the other');
  await person('Anna2', {username: 'anna'}); /* free again */
});

test('looking for people: exact, little told, limited', async t => {
  const {client, stranger, viewer} = await setup(t);
  for (const typed of ['clara', 'CLARA', '@Clara', '%40clara']) assert.deepEqual(plain(await stranger.ok('GET', '/users/' + typed)), {status: 200, username: 'clara', name: 'Clara'});
  for (const typed of ['clar', 'clara%25', 'c_ara', '%25', 'clara@example.org', '%C3%A4', '%', '%00clara', 'nobody']) await stranger.fails(404, 'not_found', 'GET', '/users/' + typed);
  await client().fails(401, 'signed_out', 'GET', '/users/clara'); await viewer.ok('GET', '/users/stefan');
  const site = await start(t, {limits: {find: [3, 60], findIp: [7, 60]}}), [a, b, c] = [await site.person('Anna'), await site.person('Berta'), await site.person('Carl')], {family: {id}} = await a.ok('POST', '/families', {name: 'Blum'});
  await a.ok('GET', '/users/berta'); await a.fails(404, 'not_found', 'GET', '/users/nobody'); await a.fails(404, 'no_account', 'POST', `/families/${id}/offers`, {username: 'nobody', role: 'viewer'});
  await a.fails(429, 'slow_down', 'GET', '/users/berta'); await a.fails(429, 'slow_down', 'POST', `/families/${id}/offers`, {username: 'berta', role: 'viewer'}); await a.fails(429, 'slow_down', 'PATCH', '/me', {username: 'berta'});
  await a.ok('PATCH', '/me', {username: 'anna', name: 'A'});
  /* Several accounts at the same address share a limit too */
  const all = []; for (const who of [b, b, b, c, c, c]) all.push((await who.call('GET', '/users/anna')).status); assert.ok(all.includes(200) && all.at(-1) === 429, all.join());
});

test('admins: everything about editors and viewers, nothing about admins and the creator', async t => {
  const {creator, admin, editor, viewer, member, roles, person, join, id, F, list, mine, stranger} = await setup(t), second = await join(creator, id, await person('Ada'), 'viewer');
  await creator.ok('PATCH', member(second), {role: 'admin'});
  for (const role of ['editor', 'viewer', 'admin']) for (const who of [creator, second]) await admin.fails(403, 'forbidden', 'PATCH', member(who), {role});
  for (const who of [creator, second]) await admin.fails(403, 'forbidden', 'DELETE', member(who));
  for (const who of [editor, viewer, admin]) await admin.fails(403, 'forbidden', 'PATCH', member(who), {role: 'admin'}); await admin.fails(403, 'forbidden', 'PATCH', member(admin), {role: 'editor'});
  await admin.fails(400, 'invalid', 'PATCH', member(editor), {role: 'creator'}); await admin.fails(404, 'not_found', 'PATCH', member(stranger), {role: 'viewer'}); await admin.fails(404, 'not_found', 'DELETE', member(stranger));
  for (const role of ['admin', 'creator', undefined]) { await admin.fails(400, 'invalid', 'POST', F + '/invites', {role}); await admin.fails(400, 'invalid', 'POST', F + '/offers', {username: 'stefan', role}); }
  assert.deepEqual(await roles(), {Clara: 'creator', Ada: 'admin', Adam: 'admin', Emil: 'editor', Vera: 'viewer'});
  await admin.ok('PATCH', member(viewer), {role: 'editor'}); await admin.ok('PATCH', member(editor), {role: 'viewer'}); await admin.ok('DELETE', member(viewer));
  assert.deepEqual(await roles(), {Clara: 'creator', Ada: 'admin', Adam: 'admin', Emil: 'viewer'});
  const seen = await admin.ok('GET', F + '/members'); assert.ok(seen.members.every(m => m.email)); assert.match(seen.code, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  /* Who is no admin any more cannot return, or let others in, through what they prepared */
  const {token} = await admin.ok('POST', F + '/invites', {role: 'editor'}), kept = await second.ok('POST', F + '/invites', {role: 'editor'}); await admin.ok('POST', F + '/offers', {username: 'stefan', role: 'editor'});
  await creator.ok('PATCH', member(admin), {role: 'viewer'}); await stranger.fails(410, 'expired', 'POST', '/invites/accept', {token}); await stranger.fails(410, 'expired', 'POST', '/offers/' + id); assert.deepEqual((await mine(stranger)).offers, []);
  assert.equal((await admin.ok('GET', F + '/members')).code, undefined);
  await stranger.ok('POST', '/invites/look', {token: kept.token}); await second.ok('DELETE', member(second)); await stranger.fails(410, 'expired', 'POST', '/invites/look', {token: kept.token}); assert.equal((await roles()).Ada, undefined);
  /* Creator removes an admin; an old admin's change that arrives after that is refused */
  await creator.ok('PATCH', member(admin), {role: 'admin'}); await creator.ok('DELETE', member(admin)); await admin.fails(404, 'not_found', 'GET', F + '/members'); await list();
});

test('offers: accept, decline, withdraw', async t => {
  const {creator, admin, editor, stranger, owner, F, id, mine, list, asks, roles} = await setup(t), offer = (who, username, role = 'viewer') => ['POST', F + '/offers', {username, role}];
  for (const username of ['nobody', 'ä', null, 5, undefined]) await admin.fails(404, 'no_account', ...offer(admin, username));
  for (const username of ['clara', 'adam', '@Emil']) await admin.fails(409, 'already_member', ...offer(admin, username));
  assert.deepEqual(plain(await admin.ok(...offer(admin, '@STEFAN'))), {status: 201, joined: false}); assert.deepEqual(plain(await creator.ok(...offer(creator, 'stefan', 'editor'))), {status: 201, joined: false});
  const {offers: [o], ...more} = await mine(stranger); assert.deepEqual([o, more], [{family: id, name: 'Blum', by: 'Clara', role: 'editor', created: o.created}, {requests: [], families: []}], 'repeating changes the role');
  assert.deepEqual((await list(admin)).offers, [{id: stranger.user.id, username: 'stefan', name: 'Stefan', role: 'editor', created: o.created}]);
  await stranger.fails(404, 'not_found', 'GET', F + '/state'); assert.equal((await roles()).Stefan, undefined, 'not a member before agreeing');
  await owner.fails(410, 'expired', 'POST', '/offers/' + id); assert.equal((await asks()).length, 1);
  await owner.ok('DELETE', '/offers/' + id); assert.equal((await asks()).length, 1, 'only the own offer');
  await stranger.ok('DELETE', '/offers/' + id); assert.deepEqual([(await mine(stranger)).offers, (await list()).offers], [[], []]); await stranger.fails(410, 'expired', 'POST', '/offers/' + id); await stranger.ok('DELETE', '/offers/nothing');
  await admin.ok(...offer(admin, 'stefan')); await creator.ok('DELETE', `${F}/offers/${stranger.user.id}`); await creator.fails(404, 'not_found', 'DELETE', `${F}/offers/${stranger.user.id}`); await stranger.fails(410, 'expired', 'POST', '/offers/' + id);
  await admin.ok(...offer(admin, 'stefan', 'editor')); assert.deepEqual((await stranger.ok('POST', '/offers/' + id)).family, {id, name: 'Blum', role: 'editor', members: 5, people: 0}); await stranger.ok('GET', F + '/state'); assert.equal((await asks()).length, 0);
  await editor.fails(403, 'forbidden', ...offer(editor, 'olga'));
});

test('requests: by code or creator, accepted, declined, withdrawn', async t => {
  const {creator, admin, editor, viewer, stranger, owner, person, F, id, mine, list, asks, roles, sql, sweep} = await setup(t), ask = body => ['POST', '/requests', body], {code} = await list(), at = `${F}/requests/${stranger.user.id}`;
  /* The same for everything that leads nowhere */
  const nowhere = []; for (const body of [{code: 'ABCD-EFGH'}, {code: 'x'}, {code: ''}, {username: 'nobody'}, {username: 'olga'}, {username: 'adam'}, {username: 'emil'}, {username: 'ä'}]) nowhere.push(JSON.stringify(plain(await stranger.fails(404, 'no_family', ...ask(body))))); assert.equal(new Set(nowhere).size, 1);
  for (const body of [{}, {code, username: 'clara'}, {code: 5}, {username: null}]) await stranger.fails(400, 'invalid', ...ask(body));
  for (const c of [creator, admin, editor, viewer]) await c.fails(409, 'already_member', ...ask({code}));
  const sent = plain(await stranger.ok(...ask({code: ` ${code.replace('-', ' ').toLowerCase()} `}))); assert.deepEqual(sent, {status: 201, joined: false}, 'nothing about the family');
  const {requests: [r], offers} = await mine(stranger); assert.deepEqual([r, offers], [{id: r.id, to: code, created: r.created}, []]);
  assert.deepEqual(plain(await stranger.ok(...ask({username: '@CLARA'}))), sent); assert.deepEqual((await mine(stranger)).requests, [r], 'one row');
  assert.deepEqual((await list(admin)).requests, [{id: stranger.user.id, username: 'stefan', name: 'Stefan', created: r.created}]);
  await owner.fails(404, 'not_found', 'DELETE', '/requests/' + r.id); await stranger.fails(404, 'not_found', 'POST', at, {role: 'viewer'}); await stranger.fails(410, 'expired', 'POST', '/offers/' + id);
  for (const role of ['admin', 'creator', undefined]) await creator.fails(400, 'invalid', 'POST', at, {role});

  /* pending: for those who may answer */
  const pending = async c => (await mine(c)).families[0].pending; assert.deepEqual([await pending(creator), await pending(admin), await pending(editor), await pending(viewer)], [1, 1, undefined, undefined]);
  const state = async (c, query) => { const x = await c.call('GET', F + '/state?since=1&' + query); return [x.status, x.pending]; };
  assert.deepEqual([await state(admin, 'pending=0'), await state(admin, 'pending=1'), await state(admin, ''), await state(editor, 'pending=0')], [[200, 1], [204, undefined], [204, undefined], [204, undefined]]); assert.ok(!('pending' in await viewer.ok('GET', F + '/state')));

  /* Declined: nothing the person can see changes, whatever they do */
  const before = plain(await stranger.ok('GET', '/me')); await admin.ok('DELETE', at); assert.deepEqual(plain(await stranger.ok('GET', '/me')), before);
  await admin.fails(404, 'not_found', 'DELETE', at); await admin.fails(410, 'expired', 'POST', at, {role: 'viewer'}); assert.deepEqual([(await list()).requests, await pending(creator)], [[], 0]);
  assert.deepEqual(plain(await stranger.ok(...ask({code}))), sent); assert.deepEqual((await mine(stranger)).requests, [r]);
  await stranger.ok('DELETE', '/requests/' + r.id); await stranger.fails(404, 'not_found', 'DELETE', '/requests/' + r.id); assert.deepEqual((await mine(stranger)).requests, []);
  assert.deepEqual(plain(await stranger.ok(...ask({code}))), sent); const again = (await mine(stranger)).requests[0]; assert.notEqual(again.id, r.id); assert.deepEqual((await list()).requests, [], 'withdrawing does not get around it');
  await sql`UPDATE app.asks SET declined = now() - interval '8 days'`; assert.deepEqual((await list()).requests, []); await stranger.ok(...ask({code})); assert.equal((await list()).requests.length, 1, 'after a week');
  await admin.ok('DELETE', at); await stranger.ok('DELETE', '/requests/' + again.id); await sweep(); assert.equal((await asks()).length, 1); await sql`UPDATE app.asks SET declined = now() - interval '8 days'`; await sweep(); assert.equal((await asks()).length, 0);

  /* Withdrawn, then accepted */
  await stranger.ok(...ask({username: 'clara'})); await stranger.ok('DELETE', '/requests/' + (await mine(stranger)).requests[0].id); await admin.fails(410, 'expired', 'POST', at, {role: 'viewer'});
  await stranger.ok(...ask({username: 'clara'})); await admin.ok('POST', at, {role: 'editor'}); assert.equal((await roles()).Stefan, 'editor'); assert.equal((await asks()).length, 0);
  /* A new code: the old one leads nowhere */
  const fresh = (await creator.ok('POST', F + '/code')).code; assert.notEqual(fresh, code); assert.equal((await list(admin)).code, fresh); await owner.fails(404, 'no_family', ...ask({code}));
  await creator.ok('POST', '/families', {name: 'Zwei'}); await owner.fails(409, 'need_code', ...ask({username: 'clara'})); await owner.ok(...ask({code: fresh})); await person('Last');
});

test('an offer and a request that meet, in either order', async t => {
  const {creator, admin, stranger, owner, person, F, id, mine, list, asks, roles} = await setup(t), {code} = await list(), other = await person('Otto');
  await admin.ok('POST', F + '/offers', {username: 'stefan', role: 'editor'}); assert.deepEqual(plain(await stranger.ok('POST', '/requests', {code})), {status: 201, joined: true, familyId: id});
  await owner.ok('POST', '/requests', {username: 'clara'}); assert.deepEqual(plain(await admin.ok('POST', F + '/offers', {username: 'olga', role: 'viewer'})), {status: 201, joined: true});
  /* Also after it was declined, unless the person has taken it back */
  await other.ok('POST', '/requests', {code}); await admin.ok('DELETE', `${F}/requests/${other.user.id}`); await other.ok('DELETE', '/requests/' + (await mine(other)).requests[0].id);
  assert.equal((await admin.ok('POST', F + '/offers', {username: 'otto', role: 'viewer'})).joined, false); await other.ok('DELETE', '/offers/' + id);
  await other.ok('POST', '/requests', {code}); await admin.ok('DELETE', `${F}/requests/${other.user.id}`); assert.equal((await admin.ok('POST', F + '/offers', {username: 'otto', role: 'viewer'})).joined, true);
  const all = await roles(); assert.deepEqual([all.Stefan, all.Olga, all.Otto], ['editor', 'viewer', 'viewer']); assert.equal((await asks()).length, 0);
  /* Joining by link clears an offer or request too */
  const [x, y] = [await person('Xaver'), await person('Yara')]; await admin.ok('POST', F + '/offers', {username: 'xaver', role: 'viewer'}); await y.ok('POST', '/requests', {code});
  for (const c of [x, y]) await c.ok('POST', '/invites/accept', {token: (await creator.ok('POST', F + '/invites', {role: 'editor'})).token}); assert.equal((await asks()).length, 0);
});

test('requests are limited: open at a time, and per day', async t => {
  const site = await setup(t, {maxRequests: 2}), {stranger, person, mine} = site, codes = [];
  for (const name of ['Anna', 'Berta', 'Carl', 'Dora']) { const c = await person(name), {family} = await c.ok('POST', '/families', {name}); codes.push([(await c.ok('GET', `/families/${family.id}/members`)).code, c, family.id]); }
  const [[one, anna, first]] = codes; await stranger.ok('POST', '/requests', {code: one}); await anna.ok('DELETE', `/families/${first}/requests/${stranger.user.id}`);
  assert.deepEqual((await Promise.all(codes.slice(1).map(([code]) => stranger.call('POST', '/requests', {code})))).map(r => [r.status, r.error]).sort(), [[201, undefined], [409, 'too_many_requests'], [409, 'too_many_requests']], 'a declined one counts as open');
  await stranger.ok('POST', '/requests', {code: one}); assert.equal((await mine(stranger)).requests.length, 2);
  const two = await start(t, {limits: {request: [2, 60], requestIp: [3, 60]}}), a = await two.person('Anna'), b = await two.person('Berta'), wrong = ['POST', '/requests', {code: 'ABCD2345'}];
  for (let i = 0; i < 2; i++) await a.fails(404, 'no_family', ...wrong); await a.fails(429, 'slow_down', ...wrong); await b.call(...wrong); await b.fails(429, 'slow_down', ...wrong);
});

test('races: accept against withdraw and decline, two admins, promotion against removal', async t => {
  const {creator, admin, stranger, owner, F, id, mine, list, asks, roles, sql, member, editor} = await setup(t), {code} = await list(), at = `${F}/requests/${stranger.user.id}`, isMember = async () => 'Stefan' in await roles();
  const out = async () => { if (await isMember()) await creator.ok('DELETE', member(stranger)); await sql`DELETE FROM app.asks`; };
  for (let i = 0; i < 6; i++) {
    await out(); await stranger.ok('POST', '/requests', {code}); const {id: request} = (await mine(stranger)).requests[0];
    let [yes, no] = await Promise.all([admin.call('POST', at, {role: 'viewer'}), stranger.call('DELETE', '/requests/' + request)]); assert.deepEqual([yes.status, no.status], await isMember() ? [200, 404] : [410, 200]);
    await out(); await stranger.ok('POST', '/requests', {code}); [yes, no] = await Promise.all([admin.call('POST', at, {role: 'viewer'}), creator.call('DELETE', at)]); assert.deepEqual([yes.status, no.status], await isMember() ? [200, 404] : [410, 200]);
    await out(); await admin.ok('POST', F + '/offers', {username: 'stefan', role: 'viewer'}); [yes, no] = await Promise.all([stranger.call('POST', '/offers/' + id), admin.call('DELETE', `${F}/offers/${stranger.user.id}`)]); assert.deepEqual([yes.status, no.status], await isMember() ? [200, 404] : [410, 200]);
    await out(); const both = await Promise.all([admin.call('POST', F + '/offers', {username: 'stefan', role: 'editor'}), stranger.call('POST', '/requests', {code})]); assert.deepEqual(both.map(r => r.status), [201, 201]); assert.equal(both.filter(r => r.joined).length, 1); assert.equal((await roles()).Stefan, 'editor'); assert.equal((await asks()).length, 0);
    await out(); await stranger.ok('POST', '/requests', {code}); const twice = await Promise.all([admin, creator].map(c => c.call('POST', at, {role: 'viewer'}))); assert.deepEqual(twice.map(r => r.status).sort(), [200, 410]);
  }
  /* An admin who acts while the creator takes the role away: whichever comes first, no offer of theirs is left */
  await out(); await Promise.all([creator.ok('PATCH', member(admin), {role: 'viewer'}), admin.call('POST', F + '/offers', {username: 'olga', role: 'editor'})]); assert.equal((await asks()).length, 0); await owner.fails(410, 'expired', 'POST', '/offers/' + id);
  /* One creator, whatever happens at once: handed over twice while the first of them leaves and the old creator deletes the account */
  await creator.ok('PATCH', member(admin), {role: 'admin'});
  const over = c => creator.call('POST', F + '/handover', {userId: c.user.id, password: PASSWORD}); await Promise.all([over(admin), over(editor), admin.call('DELETE', member(admin)), editor.call('DELETE', '/me', {password: PASSWORD}), creator.call('DELETE', '/me', {password: PASSWORD})]);
  assert.equal((await sql`SELECT 1 FROM app.members WHERE family = ${id} AND role = 'creator'`).length, 1); await assert.rejects(sql`UPDATE app.members SET role = 'creator' WHERE family = ${id}`, /one_creator/);
});

test('rows of a family that is handed over, renamed or deleted, and of deleted accounts', async t => {
  const {creator, admin, stranger, owner, person, F, id, mine, list, asks, roles} = await setup(t), other = await person('Otto'), {code} = await list();
  await stranger.ok('POST', '/requests', {username: 'clara'}); await creator.ok('POST', F + '/offers', {username: 'olga', role: 'viewer'}); await admin.ok('POST', F + '/offers', {username: 'otto', role: 'viewer'});
  await creator.ok('POST', F + '/handover', {userId: admin.user.id, password: PASSWORD}); assert.deepEqual([(await roles()).Clara, (await roles()).Adam], ['admin', 'creator']);
  const now = await list(admin); assert.deepEqual([now.requests.length, now.offers.length, now.code], [1, 2, code]); assert.equal((await mine(stranger)).requests[0].to, '@clara');
  const late = await person('Lena'); await late.fails(404, 'no_family', 'POST', '/requests', {username: 'clara'}); await late.ok('POST', '/requests', {username: 'adam'});
  await admin.ok('PATCH', F, {name: 'Neuname'}); assert.ok(!JSON.stringify(plain(await late.ok('GET', '/me'))).match(/Neuname|Blum/)); assert.equal((await mine(other)).offers[0].name, 'Neuname');
  /* The one who made an offer deletes the account: the offer goes. The one who asked does: the request goes. */
  await creator.ok('DELETE', '/me', {password: PASSWORD}); assert.deepEqual((await mine(owner)).offers, []); await late.ok('DELETE', '/me', {password: PASSWORD}); assert.deepEqual((await list(admin)).requests.map(r => r.username), ['stefan']);
  await admin.ok('DELETE', F, {name: 'Neuname'}); assert.equal((await asks()).length, 0); assert.deepEqual([(await mine(stranger)).requests, (await mine(other)).offers], [[], []]); await other.fails(410, 'expired', 'POST', '/offers/' + id); await other.fails(404, 'no_family', 'POST', '/requests', {code}); await other.ok('DELETE', '/offers/' + id);
});
