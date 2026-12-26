import {auth} from './auth.js';
import {defaults} from './config.js';
import {connect, limiter} from './db.js';
import {PENDING, families, familyRoutes} from './families.js';
import {fileStore} from './files.js';
import {HttpError, answer, clientAddress, forbidden, notFound, readJson} from './http.js';

const RANK = {viewer: 1, editor: 2, admin: 3, creator: 4};

/* → handler(request) → Response */
export function createApp(options = {}) {
  const config = {...defaults, ...options, limits: {...defaults.limits, ...options.limits}};
  const db = connect(config.dbUrl), limit = limiter(db, config.limits), files = fileStore({config, db}), account = auth({config, db, limit, families});

  /* Route options: open (no session needed), role (lowest role in the family :id), big (body limit of /changes) */
  const routes = Object.entries({...account.routes, ...familyRoutes({config, db, limit, files, confirm: account.confirm}), ...files.routes,
    'GET /health': {open: true, run: async () => { await db.get('SELECT 1'); return {ok: true}; }},
  }).map(([key, route]) => { const [method, pattern] = key.split(' '); return {...route, method, pattern: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`)}; });

  const allowed = origin => config.origins.includes(origin) || (config.dev && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));

  async function run(request) {
    const url = new URL(request.url), path = url.pathname.replace(/^(\/functions\/v1)?\/api(?=\/|$)/, ''), {method, headers} = request, changing = method !== 'GET';
    const route = routes.find(r => r.method === method && r.pattern.test(path));
    if (!route) throw notFound();
    const origin = headers.get('origin');
    if (changing && ((origin !== null && !allowed(origin)) || !/^application\/json\s*(;|$)/i.test(headers.get('content-type') ?? ''))) throw new HttpError(403, 'bad_origin');
    const ctx = {url, params: route.pattern.exec(path).groups ?? {}, ip: clientAddress(headers), token: /^Bearer ([\w-]{43})$/.exec(headers.get('authorization') ?? '')?.[1], body: {}};
    /* Reads session and role from the database. Done again inside every transaction, because either may be gone by then. */
    ctx.allow = async (q = db) => {
      await account.identify(ctx, q);
      if (!route.open && !ctx.user) throw new HttpError(401, 'signed_out');
      if (!route.role) return;
      ctx.family = await q.get(`SELECT f.id, f.name, f.rev, f.code, f.guest, m.role, ${PENDING} AS pending FROM app.members m JOIN app.families f ON f.id = m.family WHERE m.family = $1 AND m.account = $2`, ctx.params.id, ctx.user.id);
      if (!ctx.family) throw notFound();
      ctx.family.runs = RANK[ctx.family.role] >= RANK.admin;
      if (RANK[ctx.family.role] < RANK[route.role]) throw forbidden();
    };
    ctx.locked = fn => db.tx(async q => { await q.get('SELECT 1 FROM app.families WHERE id = $1 FOR UPDATE', ctx.params.id); await ctx.allow(q); return fn(q); });
    if (route.big) await ctx.allow(); /* nobody else may send megabytes */
    if (changing) ctx.body = await readJson(request, route.big ? config.maxChanges : config.maxJson);
    if (!route.big) await ctx.allow();
    const result = await route.run(ctx);
    return Array.isArray(result) ? answer(...result) : answer(200, result);
  }

  function failed(e, request) {
    if (e?.code === '23505') e = new HttpError(409, {users_email: 'email_taken', users_username: 'username_taken'}[e.constraint_name] ?? 'conflict');
    if (e?.code === '23503') e = notFound(); /* the family or account was deleted a moment ago */
    if (e instanceof HttpError) return answer(e.status, {error: e.code, ...e.extra}, e.headers);
    /* Only the kind of error: its details may quote names or emails */
    console.error(`${request.method} failed:`, e?.name, e?.code ?? '', e?.query ? 'database: ' + e.message : e?.stack ?? e);
    return answer(500, {error: 'server'});
  }

  let looked = 0;
  function sweepSoon() {
    if (Date.now() - looked < config.sweepLook * 1000) return;
    looked = Date.now(); config.after(files.sweep().catch(e => console.error('Clean-up failed:', e.message)));
  }

  return async request => {
    const origin = request.headers.get('origin'), ok = origin !== null && allowed(origin);
    const response = request.method === 'OPTIONS' ? answer(ok ? 204 : 403, {error: 'bad_origin'}, ok ? {'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE', 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Max-Age': '86400'} : {})
      : await run(request).catch(e => failed(e, request));
    response.headers.set('Vary', 'Origin');
    if (ok) { response.headers.set('Access-Control-Allow-Origin', origin); response.headers.set('Access-Control-Expose-Headers', 'Retry-After'); }
    sweepSoon();
    return response;
  };
}
