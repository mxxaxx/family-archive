import test from 'node:test';
import assert from 'node:assert/strict';
import {PASSWORD, human, item, start} from './helper.js';

const JSON_TYPE = {'content-type': 'application/json'};

test('every method on every family address: nothing beyond the role', async t => {
  const h = await (await start(t)).household(), F = `/families/${h.id}`, {id: invite} = await h.creator.ok('POST', F + '/invites', {role: 'viewer'});
  await h.creator.upload(h.id, 'pic', 'abc');
  const body = JSON.stringify({name: 'Blum', role: 'editor', base: 1, userId: h.editor.user.id, password: PASSWORD, ids: ['pic'], files: [{id: 'new', size: 1}]});
  const read = ['GET /state', 'GET /members', 'POST /urls'], write = [...read, 'POST /changes', 'POST /uploads'];
  /* The admin on the creator and with made-up ids: only what is really theirs answers */
  const allowed = {owner: [], stranger: [], viewer: read, editor: write, admin: [...write, 'POST /invites', 'DELETE /invites/' + invite, 'POST /requests/' + h.stranger.user.id]};
  for (const who of Object.keys(allowed)) {
    const done = [];
    for (const at of ['', '/', '/state', '/changes', '/members', '/handover', '/invites', '/invites/' + invite, '/members/' + h.creator.user.id, '/code', '/offers', '/offers/' + h.stranger.user.id, '/requests', '/requests/' + h.stranger.user.id, '/uploads', '/urls', '/files/pic', '%2Fstate', '/state/', '//state', '/x/../state%00'])
      for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE']) {
        const r = await h[who].raw(method, F + at, method === 'GET' || method === 'HEAD' ? {} : {body, headers: JSON_TYPE}); await r.arrayBuffer();
        if (![403, 404].includes(r.status)) done.push(`${method} ${at}`);
        if (!allowed[who].length) assert.equal(r.status, 404, method + at);
      }
    assert.deepEqual(done.sort(), [...allowed[who]].sort(), who);
  }
});

test('races: one invitation, one creator, no change after removal', async t => {
  const site = await start(t), h = await site.household(), F = `/families/${h.id}`, other = await site.person('Otto'), {token} = await h.creator.ok('POST', F + '/invites', {role: 'editor'});
  assert.deepEqual((await Promise.all([h.stranger, other].map(c => c.call('POST', '/invites/accept', {token})))).map(r => r.status).sort(), [200, 410]);
  assert.deepEqual((await Promise.all([1, 2, 3].map(() => h.creator.call('POST', '/families', {name: 'Neu'})))).map(r => r.status).sort(), [201, 201, 409], 'three families at most, and there is one');
  const all = await Promise.all([h.editor, h.viewer].map(c => h.creator.call('POST', F + '/handover', {userId: c.user.id, password: PASSWORD})));
  assert.deepEqual(all.map(r => r.status).sort(), [200, 403]); assert.equal((await site.sql`SELECT 1 FROM app.members WHERE role = 'creator' AND family = ${h.id}`).length, 1);
  /* The family is held while someone is removed: a change that waits for it must notice */
  const boss = (await h.editor.ok('GET', '/me')).families[0].role === 'creator' ? h.viewer : h.editor; await site.sql`UPDATE app.members SET role = 'editor' WHERE account = ${boss.user.id}`;
  let waiting; await site.sql.begin(async q => { await q`SELECT 1 FROM app.families WHERE id = ${h.id} FOR UPDATE`; waiting = boss.call('POST', F + '/changes', {base: 1, put: {people: {a: human('a')}}}); await new Promise(ok => setTimeout(ok, 200)); await q`DELETE FROM app.members WHERE account = ${boss.user.id}`; });
  assert.equal((await waiting).status, 404); assert.equal((await site.sql`SELECT 1 FROM app.records`).length, 0);
});

test('a family cannot grow without end, and made-up ids cost little', async t => {
  const {person} = await start(t, {maxRecords: 3, maxState: 5000}), a = await person('Anna'), {family: {id}} = await a.ok('POST', '/families', {name: 'Blum'}), change = body => a.call('POST', `/families/${id}/changes`, body);
  assert.equal((await change({base: 1, put: {people: {a: human('a'), b: human('b'), c: human('c')}}})).rev, 2);
  let r = await change({base: 2, put: {people: {d: human('d')}}}); assert.deepEqual([r.status, r.error], [413, 'quota']);
  r = await change({base: 2, put: {people: {a: human('a', {bio: 'x'.repeat(5000)})}}}); assert.deepEqual([r.status, r.error], [413, 'quota']);
  assert.equal((await change({base: 2, put: {people: {d: human('d')}}, del: {people: ['a', ...Array.from({length: 100_000}, (_, i) => 'no' + i)]}})).rev, 3);
});

test('odd characters survive, and dates that only some browsers can read are refused', async t => {
  const {person} = await start(t), a = await person('Anna'), {family: {id}} = await a.ok('POST', '/families', {name: 'O\'Blum "\\'}), odd = 'a\0b \ud800 \u2028 \\u0000 "}\' $1 😀';
  for (const added of ['(x) 5', '5', '2026-13-01']) await a.fails(400, 'invalid', 'POST', `/families/${id}/changes`, {base: 1, put: {items: {i: item('i', {added})}}});
  await a.ok('POST', `/families/${id}/changes`, {base: 1, put: {people: {a: human('a', {bio: odd})}, items: {i: item('i'), j: item('j', {added: '2026-01-02'})}}});
  const {state} = await a.ok('GET', `/families/${id}/state`); assert.equal(state.people.a.bio, odd); assert.equal(state.name, 'O\'Blum "\\');
});
