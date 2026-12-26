import {randomBytes} from 'node:crypto';
import {newId, newToken, sha} from './db.js';
import {HttpError, forbidden, invalid, line, notFound, readUsername} from './http.js';
import {KINDS, checkState, cleanChanges} from './state.js';

/* Open requests, for those who may answer them. Of families f and memberships m */
export const PENDING = `(CASE WHEN m.role IN ('admin', 'creator') THEN (SELECT count(*) FROM app.asks a WHERE a.family = f.id AND a.kind = 'request' AND a.declined IS NULL)::int END)`;
const SUMMARY = `SELECT f.id, f.name, m.role, (SELECT count(*) FROM app.members WHERE family = f.id)::int AS members,
  (SELECT count(*) FROM app.records WHERE family = f.id AND kind = 'people')::int AS people, ${PENDING} AS pending FROM app.members m JOIN app.families f ON f.id = m.family WHERE m.account = $1`;
const summary = ({pending, ...f}) => ({...f, ...pending !== null && {pending}});
export const families = {list: async (q, user) => (await q.all(SUMMARY + ' ORDER BY lower(f.name), f.id', user)).map(summary), one: async (q, user, id) => summary(await q.get(SUMMARY + ' AND f.id = $2', user, id))};

/* What the person has been offered and has asked for. A declined request still looks open, and never tells which family it went to. */
export const asksOf = async (q, user) => ({
  offers: await q.all(`SELECT a.family, f.name, u.name AS by, a.role, a.created FROM app.asks a JOIN app.families f ON f.id = a.family JOIN app.users u ON u.id = a.inviter
    WHERE a.account = $1 AND a.kind = 'offer' ORDER BY a.created, a.id`, user),
  requests: await q.all("SELECT id, typed AS to, created FROM app.asks WHERE account = $1 AND kind = 'request' AND NOT hidden ORDER BY created, id", user),
});

/* Without look-alikes; 32 characters, so every one is equally likely */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', newCode = () => Array.from(randomBytes(8), b => LETTERS[b % 32]).join(''), showCode = code => code.slice(0, 4) + '-' + code.slice(4);
const readCode = value => { const code = typeof value === 'string' && value.length < 50 ? value.replace(/[\s-]/g, '') : ''; return /^[A-Za-z0-9]{8}$/.test(code) ? code.toUpperCase() : undefined; };

/* Everything about who belongs to a family happens while its row is held, so that no two answers can cross. */
const hold = (q, family) => q.get('SELECT 1 FROM app.families WHERE id = $1 FOR UPDATE', family);
const askOf = (q, family, account) => q.get('SELECT * FROM app.asks WHERE family = $1 AND account = $2', family, account);
async function join(q, family, account, role) {
  await q.run('INSERT INTO app.members (family, account, role) VALUES ($1, $2, $3)', family, account, role);
  await q.run('DELETE FROM app.asks WHERE family = $1 AND account = $2', family, account);
}
/* Whoever stops being an admin must not come back through a link or an offer they made */
const takeBack = async (q, family, account) => { for (const table of ['invites', 'asks']) await q.run(`DELETE FROM app.${table} WHERE family = $1 AND inviter = $2`, family, account); };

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

  const isFull = async (q, user) => (await q.get("SELECT count(*)::int AS n FROM app.members WHERE account = $1 AND role = 'creator'", user)).n >= config.guestFamilies;
  const tooMany = () => new HttpError(409, 'too_many_families', {max: config.guestFamilies});
  const searching = async ctx => { await limit.take('find', ctx.user.id); await limit.take('findIp', ctx.ip); };

  return {
    'POST /families': {async run(ctx) {
      const name = line(ctx.body.name, 'name'), id = newId();
      return db.tx(async q => {
        /* Sign-up is open to strangers, and every family has its own share of the space */
        await q.get('SELECT 1 FROM app.users WHERE id = $1 FOR UPDATE', ctx.user.id);
        if (!ctx.user.owner && await isFull(q, ctx.user.id)) throw tooMany();
        await q.run('INSERT INTO app.families (id, name, code, guest) VALUES ($1, $2, $3, $4)', id, name, newCode(), !ctx.user.owner);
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
      const {id, rev, role, runs, pending} = ctx.family, asked = ctx.url.searchParams, same = (name, value) => !asked.has(name) || asked.get(name) === String(value);
      if (asked.has('since') && same('since', rev) && same('role', role) && (!runs || same('pending', pending))) return [204];
      /* One statement, so that revision and records belong together. The records are JSON already and are joined as text. */
      const rows = await db.all(`SELECT f.name, f.rev, r.kind, r.body FROM app.families f LEFT JOIN
        (SELECT kind, string_agg('"' || id || '":' || json, ',' ORDER BY seq) AS body FROM app.records WHERE family = $1 GROUP BY kind) r ON true WHERE f.id = $1`, id);
      if (!rows.length) throw notFound();
      const body = kind => rows.find(r => r.kind === kind)?.body ?? '';
      return [200, `{"rev":${rows[0].rev},"role":"${role}",${runs ? `"pending":${pending},` : ''}"state":{"version":1,"name":${JSON.stringify(rows[0].name)},"sample":false,${KINDS.map(k => `"${k}":{${body(k)}}`).join()}}}`];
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
      const {id, runs, code} = ctx.family;
      const members = await db.all(`SELECT u.id, u.username, u.name, u.email, m.role, m.joined FROM app.members m JOIN app.users u ON u.id = m.account WHERE m.family = $1
        ORDER BY CASE m.role WHEN 'creator' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, lower(u.name), u.id`, id);
      if (!runs) return {members: members.map(({email, ...m}) => m), invites: []};
      const invites = await db.all(`SELECT i.id, i.role, i.note, i.created, i.expires, u.name AS by FROM app.invites i JOIN app.users u ON u.id = i.inviter
        WHERE i.family = $1 AND i.expires > now() ORDER BY i.created, i.id`, id);
      const asks = await db.all(`SELECT a.kind, u.id, u.username, u.name, a.role, a.created FROM app.asks a JOIN app.users u ON u.id = a.account
        WHERE a.family = $1 AND a.declined IS NULL ORDER BY a.created, a.id`, id);
      return {members, invites, code: showCode(code), offers: asks.filter(a => a.kind === 'offer').map(({kind, ...a}) => a), requests: asks.filter(a => a.kind === 'request').map(({kind, role, ...a}) => a)};
    }},
    /* Admins decide about editors and viewers only; about admins the creator alone */
    'PATCH /families/:id/members/:user': {role: 'admin', run(ctx) {
      const role = ctx.body.role === 'admin' ? 'admin' : memberRole(ctx.body.role), {user} = ctx.params;
      return ctx.locked(async q => {
        const creator = ctx.family.role === 'creator';
        if (creator && user === ctx.user.id) throw stillCreator();
        if (!creator && role === 'admin') throw forbidden();
        const now = await roleOf(q, ctx.family.id, user);
        if (!now) throw notFound();
        if (!creator && !['editor', 'viewer'].includes(now)) throw forbidden();
        await q.run('UPDATE app.members SET role = $1 WHERE family = $2 AND account = $3', role, ctx.family.id, user);
        if (now === 'admin' && role !== 'admin') await takeBack(q, ctx.family.id, user);
        return {};
      });
    }},
    'DELETE /families/:id/members/:user': {role: 'viewer', run: ctx => ctx.locked(async q => {
      const {id, role, runs} = ctx.family, {user} = ctx.params, self = user === ctx.user.id;
      if (self && role === 'creator') throw stillCreator();
      if (!self && !runs) throw forbidden();
      const now = await roleOf(q, id, user);
      if (!now) throw notFound();
      if (!self && role !== 'creator' && !['editor', 'viewer'].includes(now)) throw forbidden();
      await q.run('DELETE FROM app.members WHERE family = $1 AND account = $2', id, user);
      await takeBack(q, id, user);
      return {};
    })},
    'POST /families/:id/handover': {role: 'creator', async run(ctx) {
      const {userId, password} = ctx.body, {id} = ctx.family;
      if (typeof userId !== 'string' || userId.includes('\0') || userId === ctx.user.id) throw invalid('userId');
      if (!await roleOf(db, id, userId)) throw notFound();
      await confirm(ctx, password);
      return ctx.locked(async q => {
        /* Holding the account too: it must not be deleted, or become creator of too many families, at the same moment */
        const next = await q.get('SELECT owner FROM app.users WHERE id = $1 FOR UPDATE', userId);
        if (!next) throw notFound();
        if (!next.owner && await isFull(q, userId)) throw tooMany();
        await q.run("UPDATE app.members SET role = 'admin' WHERE family = $1 AND account = $2", id, ctx.user.id);
        if (!await q.run("UPDATE app.members SET role = 'creator' WHERE family = $1 AND account = $2", id, userId)) throw notFound();
        return {};
      });
    }},

    'POST /families/:id/code': {role: 'creator', run: ctx => ctx.locked(async q => {
      const code = newCode();
      await q.run('UPDATE app.families SET code = $1 WHERE id = $2', code, ctx.family.id);
      return {code: showCode(code)};
    })},

    'GET /users/:username': {async run(ctx) {
      await searching(ctx);
      let username; try { username = readUsername(decodeURIComponent(ctx.params.username)); } catch {}
      const user = username && await db.get('SELECT username, name FROM app.users WHERE username = $1', username);
      if (!user) throw notFound();
      return user;
    }},

    /* Offers: the family has agreed, the person not yet */
    'POST /families/:id/offers': {role: 'admin', async run(ctx) {
      const role = memberRole(ctx.body.role), username = readUsername(ctx.body.username), {id} = ctx.family;
      await searching(ctx);
      return ctx.locked(async q => {
        const user = username && await q.get('SELECT id FROM app.users WHERE username = $1', username);
        if (!user) throw new HttpError(404, 'no_account');
        if (await roleOf(q, id, user.id)) throw new HttpError(409, 'already_member');
        const ask = await askOf(q, id, user.id);
        /* A request that was declined counts too: the person still wants to join and has not heard otherwise */
        if (ask?.kind === 'request' && !ask.hidden) { await join(q, id, user.id, role); return [201, {joined: true}]; }
        await q.run(`INSERT INTO app.asks AS a (family, account, id, kind, role, inviter) VALUES ($1, $2, $3, 'offer', $4, $5) ON CONFLICT (family, account) DO UPDATE
          SET kind = 'offer', role = excluded.role, inviter = excluded.inviter, typed = NULL, declined = NULL, hidden = false, created = CASE a.kind WHEN 'offer' THEN a.created ELSE now() END`, id, user.id, newId(), role, ctx.user.id);
        return [201, {joined: false}];
      });
    }},
    'DELETE /families/:id/offers/:user': {role: 'admin', run: ctx => ctx.locked(async q => {
      if (!await q.run("DELETE FROM app.asks WHERE family = $1 AND account = $2 AND kind = 'offer'", ctx.family.id, ctx.params.user)) throw notFound();
      return {};
    })},
    'POST /offers/:family': {run: ctx => db.tx(async q => {
      const {family} = ctx.params;
      await hold(q, family); await ctx.allow(q);
      const ask = await askOf(q, family, ctx.user.id);
      if (ask?.kind !== 'offer') throw new HttpError(410, 'expired');
      await join(q, family, ctx.user.id, ask.role);
      return {family: await families.one(q, ctx.user.id, family)};
    })},
    /* Always the same answer, which tells nothing about other families */
    'DELETE /offers/:family': {run: ctx => db.tx(async q => {
      await hold(q, ctx.params.family);
      await q.run("DELETE FROM app.asks WHERE family = $1 AND account = $2 AND kind = 'offer'", ctx.params.family, ctx.user.id);
      return {};
    })},

    /* Requests: the person has agreed, the family not yet */
    'POST /requests': {async run(ctx) {
      const {code, username} = ctx.body;
      if ((code === undefined) === (username === undefined)) throw invalid('code');
      if (typeof (code ?? username) !== 'string') throw invalid(code === undefined ? 'username' : 'code');
      await limit.take('request', ctx.user.id); await limit.take('requestIp', ctx.ip);
      const wanted = code === undefined ? readUsername(username) : readCode(code), typed = code === undefined ? '@' + wanted : wanted && showCode(wanted);
      const find = async q => {
        const found = !wanted ? [] : code === undefined
          ? await q.all("SELECT m.family AS id FROM app.members m JOIN app.users u ON u.id = m.account WHERE u.username = $1 AND m.role = 'creator' LIMIT 2", wanted)
          : await q.all('SELECT id FROM app.families WHERE code = $1', wanted);
        if (!found.length) throw new HttpError(404, 'no_family');
        if (found.length > 1) throw new HttpError(409, 'need_code');
        return found[0].id;
      };
      return db.tx(async q => {
        const id = await find(q), me = ctx.user.id;
        await hold(q, id);
        if (await find(q) !== id) throw new HttpError(404, 'no_family'); /* handed over or renewed a moment ago */
        await q.get('SELECT 1 FROM app.users WHERE id = $1 FOR UPDATE', me); /* one request at a time, for the count below */
        await ctx.allow(q);
        if (await roleOf(q, id, me)) throw new HttpError(409, 'already_member');
        const ask = await askOf(q, id, me);
        if (ask?.kind === 'offer') { await join(q, id, me, ask.role); return [201, {joined: true, familyId: id}]; }
        const {n} = await q.get("SELECT count(*)::int AS n FROM app.asks WHERE account = $1 AND kind = 'request' AND NOT hidden", me);
        if ((!ask || ask.hidden) && n >= config.maxRequests) throw new HttpError(409, 'too_many_requests', {max: config.maxRequests});
        /* Exactly the same for a declined request, except that the family does not see it until the time is up */
        await q.run(`INSERT INTO app.asks AS a (family, account, id, kind, typed) VALUES ($1, $2, $3, 'request', $4) ON CONFLICT (family, account) DO UPDATE SET
          id = CASE WHEN a.hidden THEN excluded.id ELSE a.id END, typed = CASE WHEN a.hidden THEN excluded.typed ELSE a.typed END, created = CASE WHEN a.hidden THEN now() ELSE a.created END,
          declined = CASE WHEN a.declined > now() - $5::int * interval '1 second' THEN a.declined END, hidden = false`, id, me, newId(), typed, config.declineTtl);
        return [201, {joined: false}];
      });
    }},
    'DELETE /requests/:id': {run: ctx => db.tx(async q => {
      const mine = () => q.get("SELECT family, declined FROM app.asks WHERE id = $1 AND account = $2 AND kind = 'request' AND NOT hidden", ctx.params.id, ctx.user.id);
      const first = await mine();
      if (first) await hold(q, first.family);
      const ask = first && await mine();
      if (!ask) throw notFound();
      /* Asking again must not get around a "no" */
      await q.run(ask.declined ? 'UPDATE app.asks SET hidden = true WHERE id = $1' : 'DELETE FROM app.asks WHERE id = $1', ctx.params.id);
      return {};
    })},
    'POST /families/:id/requests/:user': {role: 'admin', run(ctx) {
      const role = memberRole(ctx.body.role);
      return ctx.locked(async q => {
        const ask = await askOf(q, ctx.family.id, ctx.params.user);
        if (ask?.kind !== 'request' || ask.declined) throw new HttpError(410, 'expired');
        await join(q, ctx.family.id, ctx.params.user, role);
        return {};
      });
    }},
    'DELETE /families/:id/requests/:user': {role: 'admin', run: ctx => ctx.locked(async q => {
      if (!await q.run("UPDATE app.asks SET declined = now() WHERE family = $1 AND account = $2 AND kind = 'request' AND declined IS NULL", ctx.family.id, ctx.params.user)) throw notFound();
      return {};
    })},

    'POST /families/:id/invites': {role: 'admin', run(ctx) {
      const role = memberRole(ctx.body.role), note = line(ctx.body.note ?? '', 'note', {min: 0, max: 200}), id = newId(), token = newToken();
      return ctx.locked(async q => {
        const {expires} = await q.get(`INSERT INTO app.invites (id, hash, family, role, note, inviter, expires) VALUES ($1, $2, $3, $4, $5, $6, now() + $7::int * interval '1 second')
          RETURNING expires`, id, sha(token), ctx.family.id, role, note, ctx.user.id, config.inviteTtl);
        return [201, {id, token, expires}];
      });
    }},
    'DELETE /families/:id/invites/:invite': {role: 'admin', run: ctx => ctx.locked(async q => {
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
      await hold(q, family);
      const invite = await findInvite(q, ctx.body.token);
      if (!await roleOf(q, family, ctx.user.id)) {
        await join(q, family, ctx.user.id, invite.role);
        await q.run('DELETE FROM app.invites WHERE id = $1', invite.id);
      }
      return {family: await families.one(q, ctx.user.id, family)};
    })},
  };
}
