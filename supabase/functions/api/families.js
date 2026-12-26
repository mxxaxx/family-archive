import {newId, newToken, sha} from './db.js';
import {HttpError, forbidden, invalid, line, notFound} from './http.js';
import {KINDS, checkState, cleanChanges} from './state.js';

const SUMMARY = `SELECT f.id, f.name, m.role, (SELECT count(*) FROM app.members WHERE family = f.id)::int AS members,
  (SELECT count(*) FROM app.records WHERE family = f.id AND kind = 'people')::int AS people FROM app.members m JOIN app.families f ON f.id = m.family WHERE m.account = $1`;
export const families = {list: (q, user) => q.all(SUMMARY + ' ORDER BY lower(f.name), f.id', user), one: (q, user, id) => q.get(SUMMARY + ' AND f.id = $2', user, id)};

const stillCreator = () => new HttpError(409, 'still_creator');
const memberRole = role => { if (role !== 'editor' && role !== 'viewer') throw invalid('role'); return role; };
const roleOf = async (q, family, user) => (await q.get('SELECT role FROM app.members WHERE family = $1 AND account = $2', family, user))?.role;

/* ctx.locked(fn): a transaction that holds the family's row, with session and role read again inside. Every change to a family goes through it. */
export function familyRoutes({config, db, limit, files, confirm}) {
  const findInvite = async (q, token) => {
    if (typeof token !== 'string') throw invalid('token');
    const row = await q.get('SELECT i.id, i.family, i.role, f.name FROM app.invites i JOIN app.families f ON f.id = i.family WHERE i.hash = $1 AND i.expires > now()', sha(token));
    if (!row) throw new HttpError(410, 'expired');
    return row;
  };

  return {
    'POST /families': {async run(ctx) {
      const name = line(ctx.body.name, 'name'), id = newId();
      return db.tx(async q => {
        await q.run('INSERT INTO app.families (id, name) VALUES ($1, $2)', id, name);
        await q.run("INSERT INTO app.members (family, account, role) VALUES ($1, $2, 'creator')", id, ctx.user.id);
        return [201, {family: await families.one(q, ctx.user.id, id)}];
      });
    }},
    'PATCH /families/:id': {role: 'creator', run(ctx) {
      const name = line(ctx.body.name, 'name');
      return ctx.locked(async q => {
        await q.run('UPDATE app.families SET name = $1 WHERE id = $2', name, ctx.family.id);
        return {family: await families.one(q, ctx.user.id, ctx.family.id)};
      });
    }},
    'DELETE /families/:id': {role: 'creator', async run(ctx) {
      await ctx.locked(q => {
        if (ctx.body.name !== ctx.family.name) throw invalid('name');
        return q.run('DELETE FROM app.families WHERE id = $1', ctx.family.id);
      });
      /* The family is gone in any case; what could not be deleted now is left to the next sweep */
      await files.dropStrays(ctx.family.id + '/').catch(e => console.error('Files of a deleted family remain for now:', e.message));
      return {};
    }},

    'GET /families/:id/state': {role: 'viewer', async run(ctx) {
      const {id, rev, role} = ctx.family, since = ctx.url.searchParams.get('since'), known = ctx.url.searchParams.get('role');
      if (since === String(rev) && (known === null || known === role)) return [204];
      /* One statement, so that revision and records belong together. The records are JSON already and are joined as text. */
      const rows = await db.all(`SELECT f.name, f.rev, r.kind, r.body FROM app.families f LEFT JOIN
        (SELECT kind, string_agg('"' || id || '":' || json, ',' ORDER BY seq) AS body FROM app.records WHERE family = $1 GROUP BY kind) r ON true WHERE f.id = $1`, id);
      if (!rows.length) throw notFound();
      const body = kind => rows.find(r => r.kind === kind)?.body ?? '';
      return [200, `{"rev":${rows[0].rev},"role":"${role}","state":{"version":1,"name":${JSON.stringify(rows[0].name)},"sample":false,${KINDS.map(k => `"${k}":{${body(k)}}`).join()}}}`];
    }},
    'POST /families/:id/changes': {role: 'editor', big: true, run(ctx) {
      const {base} = ctx.body, {id} = ctx.family;
      if (!Number.isSafeInteger(base)) throw invalid('base');
      const {put, del} = cleanChanges(ctx.body);
      return ctx.locked(async q => {
        const {rev} = ctx.family;
        if (rev !== base) throw new HttpError(409, 'conflict', {rev});
        const state = {}, gone = [], texts = [], all = await q.all('SELECT kind, id, json FROM app.records WHERE family = $1', id); let count = 0, length = 0;
        for (const kind of KINDS) {
          const rows = new Map(); for (const r of all) if (r.kind === kind) rows.set(r.id, r.json);
          for (const key of del[kind]) if (rows.delete(key)) gone.push({kind, id: key}); /* only what is there */
          state[kind] = new Map(Array.from(rows, ([key, json]) => [key, JSON.parse(json)]));
          for (const [key, record] of put[kind]) { const json = JSON.stringify(record); texts.push({kind, id: key, json}); state[kind].set(key, record); rows.set(key, json); }
          count += rows.size; for (const json of rows.values()) length += json.length;
        }
        if (count > config.maxRecords || length > config.maxState) throw new HttpError(413, 'quota');
        checkState(state);
        if (gone.length) await q.run('DELETE FROM app.records r USING json_to_recordset($2::text::json) AS g(kind text, id text) WHERE r.family = $1 AND r.kind = g.kind AND r.id = g.id', id, JSON.stringify(gone));
        if (texts.length) await q.run(`INSERT INTO app.records (family, kind, id, json) SELECT $1, kind, id, json FROM json_to_recordset($2::text::json) AS p(kind text, id text, json text)
          ON CONFLICT (family, kind, id) DO UPDATE SET json = excluded.json`, id, JSON.stringify(texts));
        await files.unlinked(q, id, gone.filter(g => g.kind === 'items').map(g => g.id)); await files.linked(q, id, [...put.items.keys()]);
        return q.get('UPDATE app.families SET rev = rev + 1 WHERE id = $1 RETURNING rev', id);
      });
    }},

    'GET /families/:id/members': {role: 'viewer', async run(ctx) {
      const {id, role} = ctx.family, creator = role === 'creator';
      const members = await db.all(`SELECT u.id, u.name, u.email, m.role, m.joined FROM app.members m JOIN app.users u ON u.id = m.account WHERE m.family = $1
        ORDER BY m.role <> 'creator', lower(u.name), u.id`, id);
      const invites = creator ? await db.all(`SELECT i.id, i.role, i.note, i.created, i.expires, coalesce(u.name, '') AS by FROM app.invites i LEFT JOIN app.users u ON u.id = i.inviter
        WHERE i.family = $1 AND i.expires > now() ORDER BY i.created, i.id`, id) : [];
      return {members: members.map(({email, ...m}) => ({...m, ...creator && {email}})), invites};
    }},
    'PATCH /families/:id/members/:user': {role: 'creator', run(ctx) {
      const role = memberRole(ctx.body.role);
      return ctx.locked(async q => {
        if (ctx.params.user === ctx.user.id) throw stillCreator();
        if (!await q.run('UPDATE app.members SET role = $1 WHERE family = $2 AND account = $3', role, ctx.family.id, ctx.params.user)) throw notFound();
        return {};
      });
    }},
    'DELETE /families/:id/members/:user': {role: 'viewer', run: ctx => ctx.locked(async q => {
      const {id, role} = ctx.family, {user} = ctx.params;
      if (user === ctx.user.id) { if (role === 'creator') throw stillCreator(); }
      else if (role !== 'creator') throw forbidden();
      if (!await q.run('DELETE FROM app.members WHERE family = $1 AND account = $2', id, user)) throw notFound();
      return {};
    })},
    'POST /families/:id/handover': {role: 'creator', async run(ctx) {
      const {userId, password} = ctx.body, {id} = ctx.family;
      if (typeof userId !== 'string' || userId.includes('\0') || userId === ctx.user.id) throw invalid('userId');
      if (!await roleOf(db, id, userId)) throw notFound();
      await confirm(ctx, password);
      return ctx.locked(async q => {
        await q.run("UPDATE app.members SET role = 'editor' WHERE family = $1 AND account = $2", id, ctx.user.id);
        if (!await q.run("UPDATE app.members SET role = 'creator' WHERE family = $1 AND account = $2", id, userId)) throw notFound();
        return {};
      });
    }},

    'POST /families/:id/invites': {role: 'creator', run(ctx) {
      const role = memberRole(ctx.body.role), note = line(ctx.body.note ?? '', 'note', {min: 0, max: 200}), id = newId(), token = newToken();
      return ctx.locked(async q => {
        const {expires} = await q.get(`INSERT INTO app.invites (id, hash, family, role, note, inviter, expires) VALUES ($1, $2, $3, $4, $5, $6, now() + $7::int * interval '1 second')
          RETURNING expires`, id, sha(token), ctx.family.id, role, note, ctx.user.id, config.inviteTtl);
        return [201, {id, token, expires}];
      });
    }},
    'DELETE /families/:id/invites/:invite': {role: 'creator', run: ctx => ctx.locked(async q => {
      if (!await q.run('DELETE FROM app.invites WHERE family = $1 AND id = $2', ctx.family.id, ctx.params.invite)) throw notFound();
      return {};
    })},
    'POST /invites/look': {open: true, async run(ctx) {
      await limit.take('look', ctx.ip);
      const invite = await findInvite(db, ctx.body.token), member = !!ctx.user && !!await roleOf(db, invite.family, ctx.user.id);
      const creator = await db.get("SELECT u.name FROM app.members m JOIN app.users u ON u.id = m.account WHERE m.family = $1 AND m.role = 'creator'", invite.family);
      return {family: invite.name, by: creator?.name ?? '', role: invite.role, member, ...member && {familyId: invite.family}};
    }},
    'POST /invites/accept': {run: ctx => db.tx(async q => {
      const {family} = await findInvite(q, ctx.body.token);
      /* Look again once the family is locked: someone else may have used the link, or the creator withdrawn it */
      await q.get('SELECT 1 FROM app.families WHERE id = $1 FOR UPDATE', family);
      const invite = await findInvite(q, ctx.body.token);
      if (!await roleOf(q, family, ctx.user.id)) {
        await q.run('INSERT INTO app.members (family, account, role) VALUES ($1, $2, $3)', family, ctx.user.id, invite.role);
        await q.run('DELETE FROM app.invites WHERE id = $1', invite.id);
      }
      return {family: await families.one(q, ctx.user.id, family)};
    })},
  };
}
