import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {MIGRATIONS, bareDatabase, migration, stopPostgres} from './stack.js';

after(stopPostgres);
test('0002 keeps the accounts, families and links of a site in use', async () => {
  const sql = await bareDatabase(); await sql.unsafe(migration('0001_init.sql')).simple();
  const people = [['a', 'Jürgen Groß', true], ['b', 'Jürgen Groß', false], ['c', 'Admin', false], ['d', '李', false], ['e', 'x'.repeat(90), false]];
  for (const [i, [id, name, owner]] of people.entries()) await sql`INSERT INTO app.users (id, email, name, pass, owner, created) VALUES (${id}, ${id + '@x.org'}, ${name}, 'p', ${owner}, now() + ${i} * interval '1 minute')`;
  await sql`INSERT INTO app.families (id, name) VALUES ('f', 'F'), ('g', 'G')`; await sql`INSERT INTO app.members (family, account, role) VALUES ('f', 'a', 'creator'), ('g', 'b', 'creator'), ('f', 'c', 'editor')`;
  await sql`INSERT INTO app.invites (id, hash, family, role, note, inviter, expires) VALUES ('i', 'h', 'f', 'viewer', '', 'a', now() + interval '1 day')`;
  await sql`INSERT INTO app.records (family, kind, id, json) VALUES ('f', 'people', 'p', '{}')`;
  for (const file of MIGRATIONS.slice(1)) await sql.unsafe(migration(file)).simple();
  assert.deepEqual((await sql`SELECT username FROM app.users ORDER BY id`).map(r => r.username), ['juergen.gross', 'juergen.gross2', 'memberadmin', 'member', 'x'.repeat(24)]);
  const families = await sql`SELECT * FROM app.families ORDER BY id`; assert.deepEqual(families.map(f => f.guest), [false, true]);
  for (const f of families) assert.match(f.code, /^[A-HJ-NP-Z2-9]{8}$/); assert.notEqual(families[0].code, families[1].code);
  assert.deepEqual([(await sql`SELECT 1 FROM app.members`).length, (await sql`SELECT 1 FROM app.records`).length, (await sql`SELECT 1 FROM app.invites`).length], [3, 1, 1]);
  await sql`UPDATE app.members SET role = 'admin' WHERE account = 'c'`; await assert.rejects(sql`UPDATE app.members SET role = 'boss' WHERE account = 'c'`);
  const locked = await sql`SELECT relrowsecurity FROM pg_class WHERE oid = 'app.asks'::regclass`; assert.equal(locked[0].relrowsecurity, true);
  await sql.end();
});
