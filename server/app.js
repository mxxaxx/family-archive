import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {auth} from './auth.js';
import {defaults} from './config.js';
import {openDb} from './db.js';
import {familyRoutes, familySummaries} from './families.js';
import {fileStore} from './files.js';
import {HttpError, clientAddress, limiter, notFound, readJson, send} from './http.js';
import {mailer} from './mail.js';
import {staticFiles} from './static.js';

const RANK = {viewer: 1, editor: 2, creator: 3}, MIN = 60_000;

/* → {server, db, sweep(), close()}. The caller calls server.listen(). */
export function createApp(options = {}) {
  const config = {...defaults, ...options, limits: {...defaults.limits, ...options.limits}};
  const db = openDb(config.dataDir), limit = limiter(config.limits), files = fileStore({config, db}), families = familySummaries(db);
  const account = auth({config, db, limit, families, mail: mailer(config)});
  const page = staticFiles(options.publicDir ?? fileURLToPath(new URL('../public', import.meta.url)));

  /* Route options: open (no session needed), role (lowest role in the family :id), raw (no JSON body), big (body limit of /changes), head */
  const routes = Object.entries({...account.routes, ...familyRoutes({config, db, limit, files, families, confirm: account.confirm}), ...files.routes}).map(([key, route]) => {
    const [method, pattern] = key.split(' ');
    return {...route, method, pattern: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`)};
  });

  function sameOrigin({headers}) {
    const {origin, host = '', 'sec-fetch-site': site} = headers;
    if (!host || (site && site !== 'same-origin')) return false;
    if (origin === undefined) return site === 'same-origin';
    return config.publicUrl ? origin === config.publicUrl : URL.parse(origin)?.host === host.toLowerCase();
  }

  async function api(req, res, url) {
    const changing = req.method !== 'GET' && req.method !== 'HEAD';
    let params; const route = routes.find(r => (r.method === req.method || (r.head && req.method === 'HEAD')) && (params = r.pattern.exec(url.pathname)?.groups ?? (r.pattern.test(url.pathname) ? {} : undefined)));
    if (!route) throw notFound();
    const json = /^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '');
    if (changing && (!sameOrigin(req) || (!route.raw && !json))) throw new HttpError(403, 'bad_origin');
    const ctx = {req, res, url, params, ip: clientAddress(req, config.trustProxy), body: {}};
    /* Reads session and role from the database. Called again after every wait, because either may be gone by then. */
    ctx.allow = () => {
      account.identify(ctx);
      if (!route.open && !ctx.user) throw new HttpError(401, 'signed_out');
      if (!route.role) return;
      ctx.family = db.get('SELECT f.id, f.name, f.rev, m.role FROM members m JOIN families f ON f.id = m.family WHERE m.family = ? AND m.user = ?', params.id, ctx.user.id);
      if (!ctx.family) throw notFound();
      if (RANK[ctx.family.role] < RANK[route.role]) throw new HttpError(403, 'forbidden');
    };
    ctx.allow();
    if (changing && !route.raw) {
      const timer = setTimeout(() => req.destroy(), 10 * MIN);
      try { ctx.body = await readJson(req, route.big ? config.maxChanges : config.maxJson); } finally { clearTimeout(timer); }
      ctx.allow();
    }
    const answer = await route.run(ctx);
    if (Array.isArray(answer)) send(res, ...answer); else if (answer) send(res, 200, answer);
  }

  function fail(req, res, e) {
    if (req.destroyed && !req.complete) return res.destroy();
    const known = e instanceof HttpError;
    if (!known) console.error(`${req.method} failed:`, e?.stack ?? e);
    if (res.headersSent) return res.destroy();
    send(res, known ? e.status : 500, {error: known ? e.code : 'server', ...known && e.extra}, known ? e.headers : {});
  }

  /* No limit on the whole request, since uploads may take hours; slow headers and silent connections are cut. */
  const server = http.createServer({requestTimeout: 0, headersTimeout: 30_000, keepAliveTimeout: 65_000}, async (req, res) => {
    /* After an early answer the rest of the body is read and thrown away, or the browser would report a broken connection instead of the answer. Not forever, though. */
    res.once('finish', () => { if (!req.complete) { const timer = setTimeout(() => req.destroy(), config.drain).unref(); req.once('close', () => clearTimeout(timer)); } });
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      if (config.publicUrl.startsWith('https:')) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
      const url = URL.parse('http://x' + req.url);
      if (!url || !req.url.startsWith('/')) throw new HttpError(400, 'invalid', {field: 'url'});
      if (url.pathname === '/healthz') { db.get('SELECT 1'); send(res, 200, 'ok', {'Content-Type': 'text/plain'}); }
      else if (url.pathname === '/api' || url.pathname.startsWith('/api/')) await api(req, res, url);
      else await page(req, res, url.pathname);
    } catch (e) { fail(req, res, e); }
  });
  server.timeout = 5 * MIN;

  async function sweep() {
    const now = Date.now();
    for (const table of ['sessions', 'resets', 'invites']) db.run(`DELETE FROM ${table} WHERE expires <= ?`, now);
    limit.sweep();
    await files.sweep();
  }
  let sweeping = Promise.resolve();
  const sweepSoon = () => { sweeping = sweep().catch(e => console.error('Clean-up failed:', e)); };
  sweepSoon();
  const timer = setInterval(sweepSoon, config.sweepEvery).unref();

  /* Lets running requests finish for a while, then cuts them off */
  async function close(grace = 8000) {
    clearInterval(timer);
    const cut = setTimeout(() => server.closeAllConnections(), grace);
    if (server.listening) await new Promise(done => server.close(done));
    clearTimeout(cut);
    await sweeping;
    db.close();
  }
  return {server, db, config, sweep, close};
}
