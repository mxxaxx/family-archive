import {newId, newToken, sha} from './db.js';
import {HttpError, invalid, line, notFound} from './http.js';
import {KINDS, checkState, cleanChanges} from './state.js';

const SUMMARY = `SELECT f.id, f.name, m.role, (SELECT count(*) FROM members WHERE family = f.id) AS members,
  (SELECT count(*) FROM records WHERE family = f.id AND kind = 'people') AS people FROM members m JOIN families f ON f.id = m.family WHERE m.user = ?`;
const stillCreator = () => new HttpError(409, 'still_creator');
const memberRole = role => { if (role !== 'editor' && role !== 'viewer') throw invalid('role'); return role; };
const iso = ms => new Date(ms).toISOString();

export function familySummaries(db) {
  return {list: user => db.all(SUMMARY + ' ORDER BY f.name COLLATE NOCASE, f.id', user), one: (user, id) => db.get(SUMMARY + ' AND f.id = ?', user, id)};
}

export function familyRoutes({config, db, limit, files, families, confirm}) {
  const roleOf = (family, user) => db.get('SELECT role FROM members WHERE family = ? AND user = ?', family, user)?.role;
  const findInvite = token => {
    if (typeof token !== 'string') throw invalid('token');
    const row = db.get('SELECT i.id, i.family, i.role, f.name FROM invites i JOIN families f ON f.id = i.family WHERE i.hash = ? AND i.expires > ?', sha(token), Date.now());
    if (!row) throw new HttpError(410, 'expired');
    return row;
  };

  return {
    'POST /api/families': {run(ctx) {
      const name = line(ctx.body.name, 'name'), id = newId(), now = Date.now();
      db.tx(() => {
        db.run('INSERT INTO families (id, name, created) VALUES (?, ?, ?)', id, name, now);
        db.run("INSERT INTO members (family, user, role, joined) VALUES (?, ?, 'creator', ?)", id, ctx.user.id, now);
      });
      return [201, {family: families.one(ctx.user.id, id)}];
    }},
    'PATCH /api/families/:id': {role: 'creator', run(ctx) {
      db.run('UPDATE families SET name = ? WHERE id = ?', line(ctx.body.name, 'name'), ctx.family.id);
      return {family: families.one(ctx.user.id, ctx.family.id)};
    }},
    'DELETE /api/families/:id': {role: 'creator', async run(ctx) {
      if (ctx.body.name !== ctx.family.name) throw invalid('name');
      db.run('DELETE FROM families WHERE id = ?', ctx.family.id);
      await files.removeFamily(ctx.family.id);
      return {};
    }},

    'GET /api/families/:id/state': {role: 'viewer', run(ctx) {
      const {id, name, rev, role} = ctx.family, since = ctx.url.searchParams.get('since'), known = ctx.url.searchParams.get('role');
      if (since === String(rev) && (known === null || known === role)) return [204];
      /* The rows are JSON already, so they are joined as text */
      const all = kind => `{${db.all('SELECT id, json FROM records WHERE family = ? AND kind = ? ORDER BY rowid', id, kind).map(r => `"${r.id}":${r.json}`).join()}}`;
      return [200, `{"rev":${rev},"role":"${role}","state":{"version":1,"name":${JSON.stringify(name)},"sample":false,${KINDS.map(k => `"${k}":${all(k)}`).join()}}}`];
    }},
    'POST /api/families/:id/changes': {role: 'editor', big: true, run(ctx) {
      const {base} = ctx.body, {id} = ctx.family;
      if (!Number.isSafeInteger(base)) throw invalid('base');
      const {put, del} = cleanChanges(ctx.body);
      return db.tx(() => {
        const {rev} = db.get('SELECT rev FROM families WHERE id = ?', id) ?? {};
        if (rev !== base) throw new HttpError(409, 'conflict', {rev});
        const state = {}, texts = {}; let count = 0, length = 0;
        for (const kind of KINDS) {
          const rows = new Map(db.all('SELECT id, json FROM records WHERE family = ? AND kind = ?', id, kind).map(r => [r.id, r.json]));
          state[kind] = new Map(Array.from(rows, ([key, json]) => [key, JSON.parse(json)]));
          /* Only what is there: a list of millions of made-up ids would block everyone else */
          del[kind] = del[kind].filter(gone => state[kind].delete(gone));
          texts[kind] = new Map(Array.from(put[kind], ([key, record]) => [key, JSON.stringify(record)]));
          for (const gone of del[kind]) rows.delete(gone);
          for (const [key, record] of put[kind]) { state[kind].set(key, record); rows.set(key, texts[kind].get(key)); }
          count += rows.size; for (const json of rows.values()) length += json.length;
        }
        if (count > config.maxRecords || length > config.maxState) throw new HttpError(413, 'quota');
        checkState(state);
        for (const kind of KINDS) {
          for (const gone of del[kind]) db.run('DELETE FROM records WHERE family = ? AND kind = ? AND id = ?', id, kind, gone);
          for (const [key, json] of texts[kind]) db.run('INSERT INTO records (family, kind, id, json) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET json = excluded.json', id, kind, key, json);
        }
        files.unlinked(id, del.items); files.linked(id, put.items.keys());
        db.run('UPDATE families SET rev = rev + 1 WHERE id = ?', id);
        return {rev: rev + 1};
      });
    }},

    'GET /api/families/:id/members': {role: 'viewer', run(ctx) {
      const {id, role} = ctx.family, creator = role === 'creator';
      const members = db.all(`SELECT u.id, u.name, u.email, m.role, m.joined FROM members m JOIN users u ON u.id = m.user WHERE m.family = ?
        ORDER BY m.role <> 'creator', u.name COLLATE NOCASE, u.id`, id);
      const invites = creator ? db.all(`SELECT i.id, i.role, i.note, i.created, i.expires, coalesce(u.name, '') AS by FROM invites i LEFT JOIN users u ON u.id = i.by
        WHERE i.family = ? AND i.expires > ? ORDER BY i.created, i.rowid`, id, Date.now()) : [];
      return {members: members.map(({email, joined, ...m}) => ({...m, ...creator && {email}, joined: iso(joined)})),
        invites: invites.map(i => ({...i, created: iso(i.created), expires: iso(i.expires)}))};
    }},
    'PATCH /api/families/:id/members/:user': {role: 'creator', run(ctx) {
      const role = memberRole(ctx.body.role);
      if (ctx.params.user === ctx.user.id) throw stillCreator();
      if (!db.run('UPDATE members SET role = ? WHERE family = ? AND user = ?', role, ctx.family.id, ctx.params.user)) throw notFound();
      return {};
    }},
    'DELETE /api/families/:id/members/:user': {role: 'viewer', run(ctx) {
      const {id, role} = ctx.family, {user} = ctx.params;
      if (user === ctx.user.id) { if (role === 'creator') throw stillCreator(); }
      else if (role !== 'creator') throw new HttpError(403, 'forbidden');
      if (!db.run('DELETE FROM members WHERE family = ? AND user = ?', id, user)) throw notFound();
      return {};
    }},
    'POST /api/families/:id/handover': {role: 'creator', async run(ctx) {
      const {userId, password} = ctx.body, {id} = ctx.family;
      if (typeof userId !== 'string' || userId === ctx.user.id) throw invalid('userId');
      if (!roleOf(id, userId)) throw notFound();
      await confirm(ctx, password);
      db.tx(() => {
        db.run("UPDATE members SET role = 'editor' WHERE family = ? AND user = ?", id, ctx.user.id);
        if (!db.run("UPDATE members SET role = 'creator' WHERE family = ? AND user = ?", id, userId)) throw notFound();
      });
      return {};
    }},

    'POST /api/families/:id/invites': {role: 'creator', run(ctx) {
      const role = memberRole(ctx.body.role), note = line(ctx.body.note ?? '', 'note', {min: 0, max: 200});
      const id = newId(), token = newToken(), now = Date.now(), expires = now + config.inviteTtl;
      db.run('INSERT INTO invites (id, hash, family, role, note, by, created, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, sha(token), ctx.family.id, role, note, ctx.user.id, now, expires);
      return [201, {id, token, expires: iso(expires)}];
    }},
    'DELETE /api/families/:id/invites/:invite': {role: 'creator', run(ctx) {
      if (!db.run('DELETE FROM invites WHERE family = ? AND id = ?', ctx.family.id, ctx.params.invite)) throw notFound();
      return {};
    }},
    'POST /api/invites/look': {open: true, run(ctx) {
      limit.take('look', ctx.ip);
      const invite = findInvite(ctx.body.token), member = !!ctx.user && !!roleOf(invite.family, ctx.user.id);
      const {name: by} = db.get("SELECT u.name FROM members m JOIN users u ON u.id = m.user WHERE m.family = ? AND m.role = 'creator'", invite.family);
      return {family: invite.name, by, role: invite.role, member, ...member && {familyId: invite.family}};
    }},
    'POST /api/invites/accept': {run(ctx) {
      return db.tx(() => {
        const invite = findInvite(ctx.body.token);
        if (!roleOf(invite.family, ctx.user.id)) {
          db.run('INSERT INTO members (family, user, role, joined) VALUES (?, ?, ?, ?)', invite.family, ctx.user.id, invite.role, Date.now());
          db.run('DELETE FROM invites WHERE id = ?', invite.id);
        }
        return {family: families.one(ctx.user.id, invite.family)};
      });
    }},
  };
}
