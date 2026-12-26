import {randomBytes, scrypt, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {newId, newToken, sha} from './db.js';
import {asksOf} from './families.js';
import {HttpError, forbidden, invalid, line, notFound, readUsername} from './http.js';

const derive = promisify(scrypt);
const COMMON = new Set(`1234567890 0123456789 0987654321 12345678910 123456789a 1q2w3e4r5t 1qaz2wsx3edc abcdefghij qwertyuiop qwertzuiop qwerty12345 qwerty123456
  asdfghjkl1 password12 password123 password1234 password12345 passw0rd123 passwort12 passwort123 passwort1234 passwort12345 iloveyou12 iloveyou123
  letmein123 letmein1234 welcome123 welcome1234 willkommen willkommen1 willkommen123 administrator admin12345 changeme123 familienarchiv familyarchive
  family-archive familie123 familie1234 hallo12345 geheim1234 ichliebedich schalke04 sonnenschein`.split(/\s+/));

function checkPassword(password, email) {
  if (typeof password !== 'string') throw invalid('password');
  const low = password.normalize('NFKC').toLowerCase();
  if (low.length < 10 || low.length > 200 || COMMON.has(low) || low === email || /^(.)\1*$/su.test(low)) throw new HttpError(400, 'weak_password');
}
const secret = (value, field = 'password') => { if (typeof value !== 'string') throw invalid(field); return value; };
function cleanEmail(value) {
  if (typeof value !== 'string') throw invalid('email');
  const email = value.normalize('NFC').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s\p{Cc}<>()[\],;:\\"@]+@[^\s\p{Cc}<>()[\],;:\\"@]+$/u.test(email)) throw invalid('email');
  return email;
}
const RESERVED = new Set(`admin administrator root support system help helpdesk info owner creator moderator mod staff team official security service api www mail
  postmaster webmaster hostmaster noreply me you null undefined everyone nobody anonymous guest user family archive familyarchive familienarchiv supabase github`.split(/\s+/));
const taken = () => new HttpError(409, 'username_taken');
function cleanUsername(value) {
  const username = readUsername(value);
  if (!username) throw invalid('username');
  if (RESERVED.has(username.replace(/[._-]/g, ''))) throw taken();
  return username;
}
const pub = ({id, email, username, name, owner}) => ({id, email, username, name, ...owner && {owner: true}});
const expired = () => new HttpError(410, 'expired');

export function auth({config, db, limit, families}) {
  /* scrypt needs 32 MB per run and most of the computing time that a request may have, hence one at a time. */
  let busy = false; const waiting = [];
  async function stretch(password, salt, N, r, p, length = 32) {
    if (busy && waiting.length >= config.maxWaiting) throw new HttpError(429, 'slow_down', {}, {'Retry-After': '10'});
    if (busy) await new Promise(go => waiting.push(go)); else busy = true;
    try { return await derive(password.normalize('NFKC'), salt, length, {N, r, p, maxmem: 256 * N * r}); }
    finally { const next = waiting.shift(); if (next) next(); else busy = false; }
  }
  const [N, r, p] = config.scrypt, pack = (salt, hash) => ['scrypt', N, r, p, salt.toString('base64'), hash.toString('base64')].join('$');
  const hashPassword = async password => { const salt = randomBytes(16); return pack(salt, await stretch(password, salt, N, r, p)); };
  async function verifyPassword(password, stored) {
    const [, n, r, p, salt, hash] = stored.split('$'), want = Buffer.from(hash, 'base64');
    return timingSafeEqual(await stretch(password, Buffer.from(salt, 'base64'), +n, +r, +p, want.length), want);
  }
  /* A stand-in, so that unknown emails cost as much time as known ones */
  const nobody = pack(randomBytes(16), randomBytes(32));

  const endOthers = (q, ctx) => q.run('DELETE FROM app.sessions WHERE account = $1 AND hash <> $2', ctx.user.id, ctx.session);
  /* May this sign-up own the site? With a set-up link in app.meta, only that link, whenever it is used; without one, the very first account. */
  async function ownership(q, link) {
    const {setup, owned, used} = await q.get('SELECT setup, EXISTS (SELECT 1 FROM app.users WHERE owner) AS owned, EXISTS (SELECT 1 FROM app.users) AS used FROM app.meta');
    return setup ? !owned && typeof link === 'string' && sha(link) === setup : !used;
  }
  /* What the owner of the site chose, or the default */
  const signups = async q => (await q.get('SELECT signups FROM app.meta')).signups ?? config.signups;
  /* → the token, which the page keeps and sends as "Authorization: Bearer <token>" */
  async function signIn(q, ctx, user) {
    const token = newToken();
    if (ctx.session) await q.run('DELETE FROM app.sessions WHERE hash = $1', ctx.session);
    await q.run("INSERT INTO app.sessions (hash, account, expires) VALUES ($1, $2, now() + $3::int * interval '1 second')", sha(token), user, config.sessionTtl);
    return token;
  }
  /* Fills ctx.user and ctx.session, or leaves them null */
  async function identify(ctx, q = db) {
    ctx.user = ctx.session = null;
    if (!ctx.token) return;
    const hash = sha(ctx.token);
    const row = await q.get(`SELECT u.id, u.email, u.username, u.name, u.owner, s.expires < now() + ($2::int - 86400) * interval '1 second' AS aging
      FROM app.sessions s JOIN app.users u ON u.id = s.account WHERE s.hash = $1 AND s.expires > now()`, hash, config.sessionTtl);
    if (!row) return;
    if (row.aging) await q.run("UPDATE app.sessions SET expires = now() + $2::int * interval '1 second' WHERE hash = $1", hash, config.sessionTtl);
    ctx.user = pub(row); ctx.session = hash;
  }
  /* The signed-in person proves again who they are. The caller then reads session and role afresh (ctx.allow or ctx.locked). */
  async function confirm(ctx, password) {
    secret(password);
    await limit.take('hash', ctx.ip); await limit.take('password', ctx.user.id);
    const row = await db.get('SELECT pass FROM app.users WHERE id = $1', ctx.user.id);
    if (!row || !await verifyPassword(password, row.pass)) throw new HttpError(403, 'wrong_password');
    await limit.forgive('password', ctx.user.id);
  }

  const routes = {
    'GET /me': {open: true, async run(ctx) {
      return {user: ctx.user, families: ctx.user ? await families.list(db, ctx.user.id) : [], ...ctx.user && await asksOf(db, ctx.user.id),
        config: {signups: await ownership(db) ? 'open' : await signups(db), maxFile: config.maxFile, quota: config.quota}};
    }},
    'POST /signup': {open: true, async run(ctx) {
      const {body} = ctx, name = line(body.name, 'name'), username = cleanUsername(body.username), email = cleanEmail(body.email);
      checkPassword(body.password, email);
      await limit.take('signup', ctx.ip);
      const check = async q => {
        const owns = await ownership(q, body.setup ?? body.invite);
        /* Never an ordinary account for someone who believes to be setting up the site */
        if (body.setup !== undefined && !owns) throw expired();
        const invited = typeof body.invite === 'string' && await q.get('SELECT 1 FROM app.invites WHERE hash = $1 AND expires > now()', sha(body.invite));
        if (!invited && !owns && await signups(q) !== 'open') throw new HttpError(403, 'signups_closed');
        if (await q.get('SELECT 1 FROM app.users WHERE email = $1', email)) throw new HttpError(409, 'email_taken');
        if (await q.get('SELECT 1 FROM app.users WHERE username = $1', username)) throw taken();
        return owns;
      };
      await check(db);
      const pass = await hashPassword(body.password), user = {id: newId(), email, username, name};
      return db.tx(async q => {
        /* One sign-up at a time: the site has only one owner */
        await q.run('SELECT pg_advisory_xact_lock(7101)');
        user.owner = await check(q);
        await q.run('INSERT INTO app.users (id, email, username, name, pass, owner) VALUES ($1, $2, $3, $4, $5, $6)', user.id, email, username, name, pass, user.owner);
        return [201, {user: pub(user), token: await signIn(q, ctx, user.id)}];
      });
    }},
    'POST /login': {open: true, async run(ctx) {
      const email = cleanEmail(ctx.body.email), password = secret(ctx.body.password), both = ctx.ip + ' ' + email;
      await limit.take('hash', ctx.ip); await limit.take('login', ctx.ip); await limit.take('loginEmail', both);
      const user = await db.get('SELECT * FROM app.users WHERE email = $1', email);
      const right = await verifyPassword(password, user?.pass ?? nobody), wrong = () => new HttpError(401, 'wrong_login');
      if (!right || !user) throw wrong();
      const token = await db.tx(async q => {
        /* The password may have been changed while we were checking the old one */
        if (!await q.get('SELECT 1 FROM app.users WHERE id = $1 AND pass = $2 FOR UPDATE', user.id, user.pass)) throw wrong();
        return signIn(q, ctx, user.id);
      });
      await limit.forgive('login', ctx.ip); await limit.forgive('loginEmail', both);
      return {user: pub(user), token};
    }},
    'POST /logout': {open: true, async run(ctx) {
      if (ctx.session) await db.run('DELETE FROM app.sessions WHERE hash = $1', ctx.session);
      return {};
    }},
    'PATCH /me': {async run(ctx) {
      const {user, body} = ctx;
      const name = body.name === undefined ? null : line(body.name, 'name'), username = body.username === undefined ? null : cleanUsername(body.username);
      /* "Taken" tells that an account exists, so this is limited like looking for people */
      if (username && username !== user.username) { await limit.take('find', user.id); await limit.take('findIp', ctx.ip); }
      const now = await db.get('UPDATE app.users SET name = coalesce($1, name), username = coalesce($2, username) WHERE id = $3 RETURNING id, email, username, name, owner', name, username, user.id);
      if (!now) throw new HttpError(401, 'signed_out');
      return {user: pub(now)};
    }},
    'POST /me/password': {async run(ctx) {
      const {current, password} = ctx.body;
      secret(current, 'current'); checkPassword(password, ctx.user.email);
      await confirm(ctx, current);
      const pass = await hashPassword(password);
      return db.tx(async q => {
        await q.get('SELECT 1 FROM app.users WHERE id = $1 FOR UPDATE', ctx.user.id);
        await ctx.allow(q);
        await q.run('UPDATE app.users SET pass = $1 WHERE id = $2', pass, ctx.user.id);
        await q.run('DELETE FROM app.resets WHERE account = $1', ctx.user.id);
        await endOthers(q, ctx);
        return {token: await signIn(q, ctx, ctx.user.id)}; /* a new one, in case someone has a copy of the old */
      });
    }},
    'POST /me/logout-others': {async run(ctx) { await endOthers(db, ctx); return {}; }},
    'DELETE /me': {async run(ctx) {
      await confirm(ctx, ctx.body.password);
      return db.tx(async q => {
        await q.run('SELECT pg_advisory_xact_lock(7101)');
        await q.get('SELECT 1 FROM app.users WHERE id = $1 FOR UPDATE', ctx.user.id);
        await ctx.allow(q);
        const own = await q.all("SELECT f.name FROM app.members m JOIN app.families f ON f.id = m.family WHERE m.account = $1 AND m.role = 'creator' ORDER BY f.name", ctx.user.id);
        if (own.length) throw new HttpError(409, 'still_creator', {families: own.map(f => f.name)});
        /* Nobody else could help the others sign in again */
        if (ctx.user.owner && await q.get('SELECT 1 FROM app.users WHERE NOT owner LIMIT 1')) throw new HttpError(409, 'still_owner');
        await q.run('DELETE FROM app.users WHERE id = $1', ctx.user.id);
        return {};
      });
    }},
    /* The set-up link, used by someone who has an account already */
    'POST /site/owner': {async run(ctx) {
      const token = secret(ctx.body.token, 'token');
      await limit.take('reset', ctx.ip);
      return db.tx(async q => {
        await q.run('SELECT pg_advisory_xact_lock(7101)');
        await ctx.allow(q);
        const {setup} = await q.get('SELECT setup FROM app.meta');
        if (!setup || !await ownership(q, token)) throw expired();
        const user = await q.get('UPDATE app.users SET owner = true WHERE id = $1 RETURNING id, email, username, name, owner', ctx.user.id);
        await q.run("UPDATE app.families f SET guest = false FROM app.members m WHERE m.family = f.id AND m.account = $1 AND m.role = 'creator'", ctx.user.id);
        return {user: pub(user)};
      });
    }},
    'PATCH /site': {async run(ctx) {
      if (!ctx.user.owner) throw forbidden();
      if (!['open', 'invite'].includes(ctx.body.signups)) throw invalid('signups');
      await db.run('UPDATE app.meta SET signups = $1', ctx.body.signups);
      return {signups: ctx.body.signups};
    }},
    /* Instead of a mail: the owner of the site passes the link on */
    'POST /reset-links': {async run(ctx) {
      if (!ctx.user.owner) throw forbidden();
      const email = cleanEmail(ctx.body.email), token = newToken();
      await limit.take('link', ctx.user.id);
      const user = await db.get('SELECT id FROM app.users WHERE email = $1', email);
      if (!user) throw notFound();
      const {expires} = await db.tx(async q => {
        await q.run('DELETE FROM app.resets WHERE account = $1', user.id);
        return q.get("INSERT INTO app.resets (hash, account, expires) VALUES ($1, $2, now() + $3::int * interval '1 second') RETURNING expires", sha(token), user.id, config.resetTtl);
      });
      return [201, {token, expires}];
    }},
    'POST /reset': {open: true, async run(ctx) {
      const hash = sha(secret(ctx.body.token, 'token'));
      await limit.take('reset', ctx.ip);
      const found = await db.get('SELECT u.email FROM app.resets r JOIN app.users u ON u.id = r.account WHERE r.hash = $1 AND r.expires > now()', hash);
      if (!found) throw expired();
      checkPassword(ctx.body.password, found.email);
      const pass = await hashPassword(ctx.body.password);
      return db.tx(async q => {
        const used = await q.get('DELETE FROM app.resets WHERE hash = $1 AND expires > now() RETURNING account', hash);
        if (!used) throw expired();
        const user = await q.get('UPDATE app.users SET pass = $1 WHERE id = $2 RETURNING id, email, username, name, owner', pass, used.account);
        await q.run('DELETE FROM app.resets WHERE account = $1', user.id);
        await q.run('DELETE FROM app.sessions WHERE account = $1', user.id);
        return {user: pub(user), token: await signIn(q, ctx, user.id)};
      });
    }},
  };
  return {routes, identify, confirm};
}
