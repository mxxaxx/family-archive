import test from 'node:test';
import assert from 'node:assert/strict';
import {PASSWORD, human, item, start} from './helper.js';

test('what each role may do', async t => {
  const {sql, household, person, join} = await start(t), home = await household(), {id, creator, stranger} = home, f = `/families/${id}`, roles = ['viewer', 'editor', 'admin', 'creator'];
  const rev = async () => (await sql`SELECT rev FROM app.families WHERE id = ${id}`)[0].rev;
  let n = 0;
  const upload = async c => { const [status, error] = await c.upload(id, 'up' + n++, 'x'); return {status, error}; };
  const asking = async () => { const who = await person('New' + n++); await who.ok('POST', '/requests', {username: 'clara'}); return who.user.id; };
  /* [lowest role, action]. Handing over, leaving and deleting have their own tests. */
  const table = {
    state: ['viewer', c => c.call('GET', f + '/state')], members: ['viewer', c => c.call('GET', f + '/members')],
    download: ['viewer', async c => { await creator.upload(id, 'pic', 'abc'); const r = await c.urls(id, 'pic'); if (r.urls) assert.equal(await (await fetch(r.urls.pic)).text(), 'abc'); return r; }],
    change: ['editor', async c => c.call('POST', f + '/changes', {base: await rev(), put: {people: {['p' + n]: human('p' + n++)}}})], upload: ['editor', upload],
    rename: ['creator', c => c.call('PATCH', f, {name: 'Blum'})], invite: ['admin', c => c.call('POST', f + '/invites', {role: 'viewer'})],
    revoke: ['admin', async c => { const {id: invite} = await creator.ok('POST', f + '/invites', {role: 'viewer'}); return c.call('DELETE', `${f}/invites/${invite}`); }],
    role: ['admin', c => c.call('PATCH', `${f}/members/${home.viewer.user.id}`, {role: 'viewer'})],
    promote: ['creator', c => c.call('PATCH', `${f}/members/${home.admin.user.id}`, {role: 'admin'})], code: ['creator', c => c.call('POST', f + '/code')],
    remove: ['admin', async c => { const {user} = await join(creator, id, await person('New' + n++), 'editor'); return c.call('DELETE', `${f}/members/${user.id}`); }],
    offer: ['admin', async c => { const {user} = await person('New' + n++); return c.call('POST', f + '/offers', {username: user.username, role: 'viewer'}); }],
    'withdraw offer': ['admin', async c => { const {user} = await person('New' + n++); await creator.ok('POST', f + '/offers', {username: user.username, role: 'viewer'}); return c.call('DELETE', `${f}/offers/${user.id}`); }],
    'accept request': ['admin', async c => c.call('POST', `${f}/requests/${await asking()}`, {role: 'viewer'})], 'decline request': ['admin', async c => c.call('DELETE', `${f}/requests/${await asking()}`)],
    handover: ['creator', c => c === creator ? {status: 200} : c.call('POST', f + '/handover', {userId: creator.user.id, password: PASSWORD})],
    destroy: ['creator', c => c === creator ? {status: 200} : c.call('DELETE', f, {name: 'Blum'})],
  };
  for (const [what, [lowest, act]] of Object.entries(table)) {
    const r = await act(stranger); assert.deepEqual([r.status, r.error], [404, 'not_found'], `stranger ${what}`);
    for (const role of roles) {
      const allowed = roles.indexOf(role) >= roles.indexOf(lowest), answer = await act(home[role]);
      if (allowed) assert.ok(answer.status < 300, `${role} ${what}: ${answer.status} ${answer.error}`); else assert.deepEqual([answer.status, answer.error], [403, 'forbidden'], `${role} ${what}`);
    }
  }
  await creator.ok('DELETE', `${f}/members/${home.viewer.user.id}`); await home.viewer.fails(404, 'not_found', 'GET', f + '/state');
});

test('members, roles, leaving, handing over', async t => {
  const {household} = await start(t), {id, creator, editor, viewer, stranger} = await household(), f = `/families/${id}`;
  const seen = await creator.ok('GET', f + '/members');
  assert.deepEqual(seen.members.map(m => [m.name, m.role, m.email]), [['Clara', 'creator', creator.email], ['Adam', 'admin', 'adam@example.org'], ['Emil', 'editor', editor.email], ['Vera', 'viewer', viewer.email]]);
  await creator.ok('POST', f + '/invites', {role: 'viewer', note: 'Aunt'});
  assert.deepEqual((await creator.ok('GET', f + '/members')).invites.map(i => [i.role, i.note, i.by]), [['viewer', 'Aunt', 'Clara']]);
  const limited = await editor.ok('GET', f + '/members');
  assert.deepEqual(limited.invites, []); assert.ok(limited.members.every(m => m.username && !('email' in m))); for (const key of ['code', 'offers', 'requests']) assert.ok(!(key in limited) && key in seen, key);

  await creator.ok('PATCH', `${f}/members/${viewer.user.id}`, {role: 'editor'}); assert.equal((await viewer.ok('GET', '/me')).families[0].role, 'editor');
  await creator.fails(400, 'invalid', 'PATCH', `${f}/members/${viewer.user.id}`, {role: 'creator'});
  await creator.fails(409, 'still_creator', 'PATCH', `${f}/members/${creator.user.id}`, {role: 'viewer'});
  await creator.fails(404, 'not_found', 'PATCH', `${f}/members/${stranger.user.id}`, {role: 'viewer'});
  await creator.fails(409, 'still_creator', 'DELETE', `${f}/members/${creator.user.id}`);
  await viewer.ok('DELETE', `${f}/members/${viewer.user.id}`); assert.deepEqual((await viewer.ok('GET', '/me')).families, []);

  await creator.fails(403, 'wrong_password', 'POST', f + '/handover', {userId: editor.user.id, password: 'wrong wrong'});
  await creator.fails(404, 'not_found', 'POST', f + '/handover', {userId: stranger.user.id, password: PASSWORD});
  await creator.fails(400, 'invalid', 'POST', f + '/handover', {userId: creator.user.id, password: PASSWORD});
  await creator.ok('POST', f + '/handover', {userId: editor.user.id, password: PASSWORD});
  assert.deepEqual((await editor.ok('GET', f + '/members')).members.map(m => [m.name, m.role]), [['Emil', 'creator'], ['Adam', 'admin'], ['Clara', 'admin']]);
  await creator.fails(403, 'forbidden', 'PATCH', f, {name: 'Mine'});
  await creator.ok('DELETE', '/me', {password: PASSWORD});
  assert.deepEqual((await editor.ok('GET', f + '/members')).invites, [], 'links of someone who left');
});

test('families do not see each other', async t => {
  const {household, person, join} = await start(t), {id, creator} = await household(), f = `/families/${id}`;
  await creator.ok('POST', f + '/changes', {base: 1, put: {people: {a: human('a')}, items: {pic: item('pic')}}}); await creator.upload(id, 'pic', 'abc');
  const {id: invite, token} = await creator.ok('POST', f + '/invites', {role: 'editor'});
  /* Someone who is creator of another family, using ids of the first */
  const other = await person('Otto'), own = (await other.ok('POST', '/families', {name: 'Vogel'})).family.id, o = `/families/${own}`;
  for (const name of ['pic', `../${id}/pic`]) { const r = await other.urls(own, name); assert.ok(!r.urls || !Object.keys(r.urls).length, name); }
  await other.fails(404, 'not_found', 'POST', f + '/urls', {ids: ['pic']}); await other.fails(404, 'not_found', 'POST', f + '/uploads', {files: [{id: 'x', size: 1}]});
  await other.fails(404, 'not_found', 'DELETE', `${o}/invites/${invite}`);
  await other.fails(404, 'not_found', 'DELETE', `${o}/members/${creator.user.id}`); await other.fails(404, 'not_found', 'PATCH', `${o}/members/${creator.user.id}`, {role: 'viewer'});
  await other.fails(404, 'not_found', 'POST', `${o}/handover`, {userId: creator.user.id, password: PASSWORD});
  await other.fails(400, 'invalid', 'POST', `${o}/changes`, {base: 1, put: {items: {x: item('x', {people: ['a']})}}});
  await other.ok('POST', `${o}/changes`, {base: 1, put: {people: {a: human('a', {first: 'Other'})}}, del: {items: ['pic']}});
  const {state} = await creator.ok('GET', f + '/state');
  assert.deepEqual([state.people.a.first, Object.keys(state.items)], ['a', ['pic']]); assert.ok((await creator.urls(id, 'pic')).urls.pic);
  await other.ok('POST', '/invites/look', {token});
  await join(other, own, creator, 'viewer');
  assert.deepEqual((await creator.ok('GET', '/me')).families.map(x => [x.name, x.role, x.members, x.people]), [['Blum', 'creator', 4, 1], ['Vogel', 'viewer', 2, 1]]);
  await creator.fails(403, 'forbidden', 'PATCH', o, {name: 'x'});
});

test('invitations', async t => {
  const {sql, client, household} = await start(t), {id, creator, viewer, stranger} = await household(), f = `/families/${id}`, out = client();
  for (const role of ['creator', 'admin']) await creator.fails(400, 'invalid', 'POST', f + '/invites', {role});
  const {token, expires} = await creator.ok('POST', f + '/invites', {role: 'editor'});
  assert.ok(Math.abs(Date.parse(expires) - Date.now() - 14 * 864e5) < 60_000); assert.ok(!JSON.stringify(await sql`SELECT * FROM app.invites`).includes(token));
  const look = async c => { const {status, headers, ...rest} = await c.ok('POST', '/invites/look', {token}); return rest; };
  assert.deepEqual(await look(out), {family: 'Blum', by: 'Clara', role: 'editor', member: false}); assert.deepEqual(await look(viewer), {family: 'Blum', by: 'Clara', role: 'editor', member: true, familyId: id});
  await out.fails(401, 'signed_out', 'POST', '/invites/accept', {token});
  assert.equal((await viewer.ok('POST', '/invites/accept', {token})).family.role, 'viewer');
  assert.deepEqual((await stranger.ok('POST', '/invites/accept', {token})).family, {id, name: 'Blum', role: 'editor', members: 5, people: 0});
  await out.fails(410, 'expired', 'POST', '/invites/look', {token}); await viewer.fails(410, 'expired', 'POST', '/invites/accept', {token});
  const two = await creator.ok('POST', f + '/invites', {role: 'viewer'}); await creator.ok('DELETE', `${f}/invites/${two.id}`); await out.fails(410, 'expired', 'POST', '/invites/look', {token: two.token});
  const three = await creator.ok('POST', f + '/invites', {role: 'viewer'}); await sql`UPDATE app.invites SET expires = '2000-01-01'`;
  await out.fails(410, 'expired', 'POST', '/invites/look', {token: three.token}); assert.deepEqual((await creator.ok('GET', f + '/members')).invites, []);
});

test('changes: revisions, conflicts, all or nothing', async t => {
  const {household} = await start(t), {id, creator, editor, viewer} = await household(), f = `/families/${id}`;
  const first = await viewer.ok('GET', f + '/state');
  assert.deepEqual([first.rev, first.role, first.state], [1, 'viewer', {version: 1, name: 'Blum', sample: false, people: {}, families: {}, items: {}}]);
  const put = {people: {a: human('a', {bio: {en: 'Hi', de: 'Hallo'}}), b: human('b'), c: {id: 'c'}}, families: {f: {id: 'f', partners: ['a', 'b'], children: ['c']}}, items: {i: item('i', {people: ['a'], ratio: 1.5})}};
  assert.equal((await editor.ok('POST', f + '/changes', {base: 1, put})).rev, 2);
  const {state} = await viewer.ok('GET', f + '/state?since=1');
  assert.deepEqual(state, {version: 1, name: 'Blum', sample: false, ...put, people: {...put.people, c: human('c', {first: ''})}});
  assert.equal((await creator.fails(409, 'conflict', 'POST', f + '/changes', {base: 1, del: {items: ['i']}})).rev, 2);
  assert.equal((await viewer.call('GET', f + '/state?since=2')).status, 204); assert.equal((await viewer.call('GET', f + '/state?since=2&role=viewer')).status, 204);
  assert.equal((await viewer.call('GET', f + '/state?since=2&role=editor')).status, 200);
  await editor.fails(400, 'invalid', 'POST', f + '/changes', {base: 2, put: {people: {d: human('d')}}, del: {people: ['a']}});
  assert.deepEqual((await viewer.ok('GET', f + '/state')).state, state);
  const both = await Promise.all([creator, editor].map((c, i) => c.call('POST', f + '/changes', {base: 2, put: {people: {['x' + i]: human('x' + i)}}})));
  assert.deepEqual(both.map(r => r.status).sort(), [200, 409]);
  await editor.ok('POST', f + '/changes', {base: 3, del: {people: ['a', 'b', 'c', 'x0', 'x1'], families: ['f'], items: ['i']}});
  assert.deepEqual((await viewer.ok('GET', f + '/state')).state.people, {});
  assert.equal((await creator.ok('PATCH', f, {name: 'Vogel'})).family.name, 'Vogel'); assert.equal((await viewer.ok('GET', f + '/state')).state.name, 'Vogel');
});

test('education and career', async t => {
  const {sql, household} = await start(t), {id, editor, viewer} = await household(), f = `/families/${id}`;
  const entry = more => ({id: 'e1', what: '', where: '', from: '', to: '', notes: '', ...more});
  const education = [entry({what: {en: 'Carpenter', de: 'Tischlerin'}, from: 'ca. 1965', notes: 'x'.repeat(5000)})], career = Array.from({length: 50}, (_, i) => entry({id: 'c' + i, where: 'x'.repeat(500)}));
  await editor.ok('POST', f + '/changes', {base: 1, put: {people: {a: human('a', {education, career}), b: human('b', {career: [{id: 'e1', what: 'Baker'}]})}}});
  const {people} = (await viewer.ok('GET', f + '/state')).state;
  assert.deepEqual([people.a.education, people.a.career, people.b.education, people.b.career], [education, career, [], [entry({what: 'Baker'})]]);
  /* A record from before there were lists stays readable, and gets them with its next change */
  const {education: e, career: c, ...old} = human('old'); await sql`INSERT INTO app.records (family, kind, id, json) VALUES (${id}, 'people', 'old', ${JSON.stringify(old)})`;
  assert.deepEqual((await viewer.ok('GET', f + '/state')).state.people.old, old);
  await editor.ok('POST', f + '/changes', {base: 2, put: {people: {old}}}); assert.deepEqual((await viewer.ok('GET', f + '/state')).state.people.old, human('old'));
});

test('the state must be valid', async t => {
  const {person} = await start(t), a = await person('Anna'), {family} = await a.ok('POST', '/families', {name: 'Blum'}), url = `/families/${family.id}/changes`;
  const people = Object.fromEntries(['a', 'b', 'c'].map(x => [x, human(x)])), couple = (id, partners, children) => ({[id]: {id, partners, children}});
  const bad = {
    'dangling portrait': {people: {a: human('a', {portrait: 'none'})}}, 'dangling partner': {families: couple('f', ['z'], [])}, 'dangling child': {families: couple('f', [], ['z'])},
    'dangling tag': {items: {i: item('i', {people: ['z']})}}, 'two parents couples': {families: {...couple('f', ['a'], ['c']), ...couple('g', ['b'], ['c'])}},
    'own parent': {families: couple('f', ['a'], ['a'])}, 'own ancestor': {families: {...couple('f', ['a'], ['b']), ...couple('g', ['b'], ['c']), ...couple('h', ['c'], ['a'])}},
    'three partners': {families: couple('f', ['a', 'b', 'c'], [])}, 'twice': {families: couple('f', [], ['a', 'a'])}, 'unknown field': {people: {a: human('a', {html: 'x'})}},
    'wrong id': {people: {a: human('b')}}, 'bad id': {people: {'a b': human('a b')}}, 'constructor': {people: {constructor: human('constructor')}}, 'thumb id': {items: {'i-thumb': item('i-thumb')}},
    'long name': {people: {a: human('a', {first: 'x'.repeat(501)})}}, 'long bio': {people: {a: human('a', {bio: {en: 'x'.repeat(50_001)}})}}, 'language': {people: {a: human('a', {bio: {fr: 'x'}})}},
    'number': {people: {a: human('a', {born: 1921})}}, 'kind': {items: {i: item('i', {kind: 'exe'})}}, 'size': {items: {i: item('i', {size: -1})}}, 'date': {items: {i: item('i', {added: 'soon'})}}, 'ratio': {items: {i: item('i', {ratio: 0})}},
    'entries': {people: {a: human('a', {career: {}})}}, 'entry': {people: {a: human('a', {career: ['x']})}}, 'entry without id': {people: {a: human('a', {career: [{what: 'x'}]})}}, 'entry id': {people: {a: human('a', {career: [{id: '__proto__'}]})}},
    'entry field': {people: {a: human('a', {education: [{id: 'e', html: 'x'}]})}}, 'entry text': {people: {a: human('a', {education: [{id: 'e', what: 1}]})}}, 'entry null': {people: {a: human('a', {education: [{id: 'e', to: null}]})}},
    'long entry': {people: {a: human('a', {career: [{id: 'e', what: 'x'.repeat(501)}]})}}, 'long entry notes': {people: {a: human('a', {career: [{id: 'e', notes: {de: 'x'.repeat(5001)}}]})}},
    'many entries': {people: {a: human('a', {career: Array.from({length: 51}, (_, i) => ({id: 'e' + i}))})}}, 'same entry twice': {people: {a: human('a', {education: [{id: 'e'}], career: [{id: 'e'}]})}},
    'unknown kind': {pets: {}}, 'list': {people: []}, 'null': {people: {a: null}},
  };
  for (const [what, put] of Object.entries(bad)) { const r = await a.call('POST', url, {base: 1, put: {...put, people: put.people ?? people}}); assert.deepEqual([r.status, r.error, typeof r.field], [400, 'invalid', 'string'], what); }
  const proto = await a.raw('POST', url, {headers: {'content-type': 'application/json'}, body: '{"base":1,"put":{"people":{"__proto__":{"id":"__proto__"}}}}'}); assert.equal(proto.status, 400);
  await a.fails(400, 'invalid', 'POST', url, {base: '1'}); await a.fails(400, 'invalid', 'POST', url, {base: 1, del: {people: 'a'}});
  /* Cousins who marry: two ways to the same ancestor are no circle. And a line of 5000 generations. */
  const line = Array.from({length: 5000}, (_, i) => 'n' + i);
  await a.ok('POST', url, {base: 1, put: {people: Object.fromEntries([...'abcdefg', ...line].map(x => [x, human(x)])),
    families: {...couple('f1', ['a'], ['b', 'c']), ...couple('f2', ['b'], ['d']), ...couple('f3', ['c'], ['e']), ...couple('f4', ['d', 'e'], ['g']), ...Object.assign({}, ...line.slice(1).map((x, i) => couple('l' + i, [line[i]], [x])))}}});
  await a.fails(400, 'invalid', 'POST', url, {base: 2, put: {families: couple('loop', [line.at(-1)], [line[0]])}});
});

test('deleting a family needs its name', async t => {
  const {household} = await start(t), {id, creator, editor} = await household();
  await creator.fails(400, 'invalid', 'DELETE', `/families/${id}`, {name: 'blum'});
  await creator.ok('DELETE', `/families/${id}`, {name: 'Blum'});
  await editor.fails(404, 'not_found', 'GET', `/families/${id}/state`); assert.deepEqual((await creator.ok('GET', '/me')).families, []);
});
