import {randomBytes, scrypt, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {newId, newToken, sha} from './db.js';
import {HttpError, cookie, invalid, line} from './http.js';
import {resetMail} from './mail.js';

const derive = promisify(scrypt), DAY = 86_400_000;
const COMMON = new Set(`1234567890 0123456789 0987654321 12345678910 123456789a 1q2w3e4r5t 1qaz2wsx3edc abcdefghij qwertyuiop qwertzuiop qwerty12345 qwerty123456
  asdfghjkl1 password12 password123 password1234 password12345 passw0rd123 passwort12 passwort123 passwort1234 passwort12345 iloveyou12 iloveyou123
  letmein123 letmein1234 welcome123 welcome1234 willkommen willkommen1 willkommen123 administrator admin12345 changeme123 familienarchiv familyarchive
  family-archive familie123 familie1234 hallo12345 geheim1234 ichliebedich schalke04 sonnenschein`.split(/\s+/));

/* Passwords. scrypt needs 128 MB per run at full cost, hence at most two at a time. That also leaves threads for reading and writing files (Node has four). */
let running = 0; const waiting = [];
async function stretch(password, salt, N, r, p, length = 32) {
  if (running >= 2 && waiting.length >= 100) throw new HttpError(429, 'slow_down', {}, {'Retry-After': 30});
  if (running >= 2) await new Promise(go => waiting.push(go)); else running++;
  try { return await derive(password.normalize('NFKC'), salt, length, {N, r, p, maxmem: 256 * N * r}); }
  finally { const next = waiting.shift(); if (next) next(); else running--; }
}
async function hashPassword(password, N) {
  const salt = randomBytes(16);
  return ['scrypt', N, 8, 1, salt.toString('base64'), (await stretch(password, salt, N, 8, 1)).toString('base64')].join('$');
}
async function verifyPassword(password, stored) {
  const [, N, r, p, salt, hash] = stored.split('$'), want = Buffer.from(hash, 'base64');
  return timingSafeEqual(await stretch(password, Buffer.from(salt, 'base64'), +N, +r, +p, want.length), want);
}
function checkPassword(password, email) {
  if (typeof password !== 'string') throw invalid('password');
  const low = password.normalize('NFKC').toLowerCase();
  if (low.length < 10 || low.length > 200 || COMMON.has(low) || low === email || /^(.)\1*$/su.test(low)) throw new HttpError(400, 'weak_password');
}
const secret = (value, field = 'password') => { if (typeof value !== 'string') throw invalid(field); return value; };
export function cleanEmail(value) {
  if (typeof value !== 'string') throw invalid('email');
  const email = value.normalize('NFC').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s\p{Cc}<>()[\],;:\\"@]+@[^\s\p{Cc}<>()[\],;:\\"@]+$/u.test(email)) throw invalid('email');
  return email;
}
const pub = ({id, email, name}) => ({id, email, name});

/* A one-hour link; also used by the command line */
export function newReset(db, userId, ttl) {
  const token = newToken();
  db.run('INSERT INTO resets (hash, user, expires) VALUES (?, ?, ?)', sha(token), userId, Date.now() + ttl);
  return token;
}

export function auth({config, db, limit, mail, families}) {
  const secure = config.publicUrl.startsWith('https:'), name = secure ? '__Host-session' : 'session';
  const setCookie = (ctx, value, age) => ctx.res.setHeader('Set-Cookie', `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`);
  const endOthers = ctx => db.run('DELETE FROM sessions WHERE user = ? AND hash <> ?', ctx.user.id, ctx.session);
  const noUsers = () => !db.get('SELECT 1 FROM users LIMIT 1');
  /* A stand-in, so that unknown emails cost as much time as known ones */
  const nobody = ['scrypt', config.scryptN, 8, 1, randomBytes(16).toString('base64'), randomBytes(32).toString('base64')].join('$');

  function signIn(ctx, userId) {
    const token = newToken(), old = cookie(ctx.req, name);
    if (old) db.run('DELETE FROM sessions WHERE hash = ?', sha(old));
    db.run('INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)', sha(token), userId, Date.now() + config.sessionTtl);
    setCookie(ctx, token, Math.floor(config.sessionTtl / 1000));
  }
  /* Fills ctx.user and ctx.session, or leaves them null */
  function identify(ctx) {
    ctx.user = ctx.session = null;
    const token = cookie(ctx.req, name); if (!token) return;
    const hash = sha(token), now = Date.now();
    const row = db.get('SELECT u.id, u.email, u.name, s.expires FROM sessions s JOIN users u ON u.id = s.user WHERE s.hash = ? AND s.expires > ?', hash, now);
    if (!row) return;
    if (row.expires < now + config.sessionTtl - DAY) {
      db.run('UPDATE sessions SET expires = ? WHERE hash = ?', now + config.sessionTtl, hash);
      setCookie(ctx, token, Math.floor(config.sessionTtl / 1000));
    }
    ctx.user = pub(row); ctx.session = hash;
  }
  /* The signed-in person proves again who they are; afterwards their session and role are read afresh. */
  async function confirm(ctx, password) {
    secret(password);
    limit.take('hash', ctx.ip); limit.take('password', ctx.user.id);
    const {pass} = db.get('SELECT pass FROM users WHERE id = ?', ctx.user.id);
    if (!await verifyPassword(password, pass)) throw new HttpError(403, 'wrong_password');
    limit.forgive('password', ctx.user.id);
    ctx.allow();
  }

  const routes = {
    'GET /api/me': {open: true, run: ctx => ({
      user: ctx.user, families: ctx.user ? families.list(ctx.user.id) : [],
      config: {signups: noUsers() ? 'open' : config.signups, mail: mail.on, maxFile: config.maxFile},
    })},
    'POST /api/signup': {open: true, async run(ctx) {
      const {body} = ctx, who = line(body.name, 'name'), email = cleanEmail(body.email);
      checkPassword(body.password, email);
      limit.take('signup', ctx.ip);
      const check = () => {
        const invited = typeof body.invite === 'string' && db.get('SELECT 1 FROM invites WHERE hash = ? AND expires > ?', sha(body.invite), Date.now());
        if (config.signups !== 'open' && !invited && !noUsers()) throw new HttpError(403, 'signups_closed');
        if (db.get('SELECT 1 FROM users WHERE email = ?', email)) throw new HttpError(409, 'email_taken');
      };
      check();
      const pass = await hashPassword(body.password, config.scryptN), user = {id: newId(), email, name: who};
      db.tx(() => {
        check();
        db.run('INSERT INTO users (id, email, name, pass, created) VALUES (?, ?, ?, ?, ?)', user.id, email, who, pass, Date.now());
        signIn(ctx, user.id);
      });
      return [201, {user}];
    }},
    'POST /api/login': {open: true, async run(ctx) {
      const email = cleanEmail(ctx.body.email), password = secret(ctx.body.password), both = ctx.ip + ' ' + email;
      limit.take('hash', ctx.ip); limit.take('login', ctx.ip); limit.take('loginEmail', both);
      const find = () => db.get('SELECT * FROM users WHERE email = ?', email), user = find();
      const right = await verifyPassword(password, user?.pass ?? nobody);
      /* The password may have been changed while we were checking the old one */
      if (!right || !user || find()?.pass !== user.pass) throw new HttpError(401, 'wrong_login');
      limit.forgive('login', ctx.ip); limit.forgive('loginEmail', both);
      signIn(ctx, user.id);
      return {user: pub(user)};
    }},
    'POST /api/logout': {open: true, run(ctx) {
      if (ctx.session) db.run('DELETE FROM sessions WHERE hash = ?', ctx.session);
      setCookie(ctx, '', 0);
      return {};
    }},
    'PATCH /api/me': {run(ctx) {
      if (ctx.body.name !== undefined) { ctx.user.name = line(ctx.body.name, 'name'); db.run('UPDATE users SET name = ? WHERE id = ?', ctx.user.name, ctx.user.id); }
      return {user: ctx.user};
    }},
    'POST /api/me/password': {async run(ctx) {
      const {current, password} = ctx.body;
      secret(current, 'current'); checkPassword(password, ctx.user.email);
      await confirm(ctx, current);
      const pass = await hashPassword(password, config.scryptN);
      ctx.allow();
      db.tx(() => {
        db.run('UPDATE users SET pass = ? WHERE id = ?', pass, ctx.user.id);
        db.run('DELETE FROM resets WHERE user = ?', ctx.user.id);
        endOthers(ctx);
        signIn(ctx, ctx.user.id); /* a new cookie, in case someone has a copy of the old one */
      });
      return {};
    }},
    'POST /api/me/logout-others': {run(ctx) { endOthers(ctx); return {}; }},
    'DELETE /api/me': {async run(ctx) {
      await confirm(ctx, ctx.body.password);
      db.tx(() => {
        const own = db.all("SELECT f.name FROM members m JOIN families f ON f.id = m.family WHERE m.user = ? AND m.role = 'creator' ORDER BY f.name", ctx.user.id);
        if (own.length) throw new HttpError(409, 'still_creator', {families: own.map(f => f.name)});
        db.run('DELETE FROM users WHERE id = ?', ctx.user.id);
      });
      setCookie(ctx, '', 0);
      return {};
    }},
    'POST /api/forgot': {open: true, run(ctx) {
      if (!mail.on) throw new HttpError(501, 'no_mail');
      const email = cleanEmail(ctx.body.email);
      limit.take('forgot', ctx.ip);
      const user = db.get('SELECT id, name FROM users WHERE email = ?', email);
      /* Neither the answer nor its timing tells whether the account exists: the link is made after the answer has left */
      if (user) ctx.res.once('close', () => { try {
        limit.take('forgotEmail', email);
        mail.send({to: {name: user.name, address: email}, ...resetMail(ctx.body.lang, user.name, `${config.publicUrl}/#reset-${newReset(db, user.id, config.resetTtl)}`)});
      } catch (e) { if (!(e instanceof HttpError)) console.error('Reset link failed:', e.code || e.name); } });
      return {};
    }},
    'POST /api/reset': {open: true, async run(ctx) {
      const hash = sha(secret(ctx.body.token, 'token'));
      limit.take('reset', ctx.ip);
      const find = () => {
        const user = db.get('SELECT u.id, u.email, u.name FROM resets r JOIN users u ON u.id = r.user WHERE r.hash = ? AND r.expires > ?', hash, Date.now());
        if (!user) throw new HttpError(410, 'expired');
        return user;
      };
      checkPassword(ctx.body.password, find().email);
      const pass = await hashPassword(ctx.body.password, config.scryptN);
      return db.tx(() => {
        const user = find();
        db.run('UPDATE users SET pass = ? WHERE id = ?', pass, user.id);
        db.run('DELETE FROM resets WHERE user = ?', user.id);
        db.run('DELETE FROM sessions WHERE user = ?', user.id);
        signIn(ctx, user.id);
        return {user: pub(user)};
      });
    }},
  };
  return {routes, identify, confirm};
}
