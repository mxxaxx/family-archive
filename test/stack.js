/* A small Supabase for tests: a temporary Postgres, the function under Deno, and a stand-in for the gateway and Storage that speaks the same
   requests as the real ones (checked against storage-js 2.121). `node test/stack.js` runs it with the page, for the browser tests or to try things out. */
import {createHmac, randomBytes} from 'node:crypto';
import {spawn, execFileSync} from 'node:child_process';
import {chownSync, mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import http from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import postgres from 'postgres';

const root = path.join(import.meta.dirname, '..'), BIN = process.env.PG_BIN || '/usr/lib/postgresql/16/bin', DENO = path.join(root, 'node_modules/.bin/deno');
const listen = server => new Promise(done => server.listen(0, '127.0.0.1', () => done(server.address().port)));
const said = (child, pattern) => new Promise((ok, no) => { let out = ''; const read = d => { out += d; const m = pattern.exec(out); if (m) ok(m); };
  child.stdout.on('data', read); child.stderr.on('data', read); child.on('exit', code => no(new Error(`Ended with ${code}: ${out}`))); });

/* ---------- Postgres ---------- */
const STORAGE = `CREATE SCHEMA storage;
  CREATE TABLE storage.buckets (id text PRIMARY KEY, name text NOT NULL UNIQUE, public boolean DEFAULT false, file_size_limit bigint, allowed_mime_types text[], created_at timestamptz DEFAULT now());
  CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text REFERENCES storage.buckets, name text, metadata jsonb, created_at timestamptz DEFAULT now(), UNIQUE (bucket_id, name));
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY; GRANT USAGE ON SCHEMA storage TO anon, authenticated; GRANT ALL ON ALL TABLES IN SCHEMA storage TO anon, authenticated;`;
export const MIGRATIONS = readdirSync(path.join(root, 'supabase/migrations')).sort(), migration = file => readFileSync(path.join(root, 'supabase/migrations', file), 'utf8');
let cluster;
/* An empty database with the storage schema and nothing of ours, for testing the migrations themselves */
export async function bareDatabase() { const pg = await (cluster ??= startPostgres()), name = 'bare' + ++pg.n; await pg.admin.unsafe(`CREATE DATABASE ${name} TEMPLATE plain`); return connect(pg.url(name)); }
const connect = url => postgres(url, {max: 1, onnotice() {}});
async function startPostgres() {
  const dir = mkdtempSync(path.join(tmpdir(), 'archive-pg-'));
  /* Postgres refuses to run as root */
  const who = process.getuid() === 0 ? {uid: +execFileSync('id', ['-u', 'postgres']), gid: +execFileSync('id', ['-g', 'postgres'])} : {};
  if (who.uid) chownSync(dir, who.uid, who.gid);
  execFileSync(path.join(BIN, 'initdb'), ['-D', dir + '/data', '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8', '-N'], {...who, cwd: dir, stdio: 'pipe'});
  const probe = http.createServer(), port = await listen(probe); await new Promise(done => probe.close(done));
  const child = spawn(path.join(BIN, 'postgres'), ['-D', dir + '/data', '-p', port, '-k', dir, '-c', 'listen_addresses=127.0.0.1', '-c', 'fsync=off', '-c', 'max_connections=200'], {...who, cwd: dir, stdio: 'pipe'});
  process.on('exit', () => { child.kill('SIGKILL'); rmSync(dir, {recursive: true, force: true, maxRetries: 5}); });
  await said(child, /ready to accept connections/); child.stdout.resume(); child.stderr.resume();
  const url = name => `postgresql://postgres@127.0.0.1:${port}/${name}`, admin = connect(url('postgres')); await admin.unsafe('CREATE ROLE anon; CREATE ROLE authenticated').simple(); await admin.unsafe('CREATE DATABASE plain');
  const plain = connect(url('plain')); await plain.unsafe(STORAGE).simple(); await plain.end(); await admin.unsafe('CREATE DATABASE base TEMPLATE plain');
  const base = connect(url('base')); for (const file of MIGRATIONS) await base.unsafe(migration(file)).simple(); await base.end();
  child.unref(); for (const s of [child.stdout, child.stderr]) s.unref();
  return {admin, url, n: 0, async stop() { await admin.end(); await new Promise(done => { child.ref(); child.once('exit', done); child.kill('SIGINT'); }); }};
}

/* ---------- gateway and Storage ---------- */
function gateway(sql, key) {
  let secret = randomBytes(16), functionPort; const files = new Map();
  const sign = o => { const body = Buffer.from(JSON.stringify(o)).toString('base64url'); return body + '.' + createHmac('sha256', secret).update(body).digest('base64url'); };
  const read = token => { const [body] = (token ?? '').split('.'); try { const o = JSON.parse(Buffer.from(body, 'base64url')); return sign(o) === token && o.exp > Date.now() ? o : null; } catch { return null; } };
  const site = {calls: [], files, setPort(port) { functionPort = port; }, expireLinks() { secret = randomBytes(16); }, broken: false};

  async function storage(req, res, url) {
    const cors = {'Access-Control-Allow-Origin': '*'}, body = [];
    if (req.method === 'OPTIONS') return res.writeHead(200, {...cors, 'Access-Control-Allow-Methods': 'GET,HEAD,PUT,PATCH,POST,DELETE', 'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] ?? ''}).end();
    const json = (status, data) => res.writeHead(status, {...cors, 'Content-Type': 'application/json'}).end(JSON.stringify(data)), error = (status, name, message, code = status) => json(status, {statusCode: String(code), error: name, message});
    for await (const chunk of req) body.push(chunk); const data = Buffer.concat(body);
    if (site.broken) return error(500, 'Internal', 'Internal Server Error');
    const [, action, name] = /^\/(upload\/sign|sign)\/files\/(.+)$/.exec(decodeURIComponent(url.pathname)) ?? [], token = url.searchParams.get('token');
    if (action === 'upload/sign' && req.method === 'PUT') {
      if (read(token)?.put !== name) return error(400, 'InvalidJWT', 'invalid signature', 403);
      if (/multipart/.test(req.headers['content-type'] ?? '')) return error(400, 'Test', 'the page sends the bytes themselves');
      const [{file_size_limit: max}] = await sql`SELECT file_size_limit::int FROM storage.buckets WHERE id = 'files'`; if (data.length > max) return error(400, 'Payload too large', 'The object exceeded the maximum allowed size', 413);
      const added = await sql`INSERT INTO storage.objects (bucket_id, name, metadata) VALUES ('files', ${name}, ${sql.json({size: data.length, mimetype: req.headers['content-type']})}) ON CONFLICT DO NOTHING`;
      if (!added.count) return error(400, 'Duplicate', 'The resource already exists', 409);
      files.set(name, {data, type: req.headers['content-type'], cache: req.headers['cache-control']}); return json(200, {Key: 'files/' + name});
    }
    if (action === 'sign' && (req.method === 'GET' || req.method === 'HEAD')) {
      const f = files.get(name); if (read(token)?.get !== name) return error(400, 'InvalidJWT', 'jwt expired'); if (!f) return error(400, 'not_found', 'Object not found', 404);
      const save = url.searchParams.get('download'), headers = {...cors, 'Content-Type': f.type, 'Accept-Ranges': 'bytes', 'Cache-Control': f.cache ?? 'no-cache', ...save !== null && {'Content-Disposition': `attachment; filename=${encodeURIComponent(save)}; filename*=UTF-8''${encodeURIComponent(save)};`}};
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? ''), size = f.data.length, from = range ? +range[1] : 0, to = range?.[2] ? Math.min(+range[2], size - 1) : size - 1;
      res.writeHead(range ? 206 : 200, {...headers, 'Content-Length': to - from + 1, ...range && {'Content-Range': `bytes ${from}-${to}/${size}`}}); return res.end(req.method === 'HEAD' ? undefined : f.data.subarray(from, to + 1));
    }
    if (req.headers.apikey !== key || req.headers.authorization !== 'Bearer ' + key) return error(400, 'Unauthorized', 'Invalid key', 403);
    const input = JSON.parse(data.toString() || '{}');
    if (action === 'upload/sign') { if (files.has(name)) return error(400, 'Duplicate', 'The resource already exists', 409); const token = sign({put: name, exp: Date.now() + 72e5}); return json(200, {url: `/object/upload/sign/files/${name}?token=${token}`, token}); }
    if (url.pathname === '/sign/files') return json(200, input.paths.map(path => files.has(path) ? {error: null, path, signedURL: `/object/sign/files/${path}?token=${sign({get: path, exp: Date.now() + input.expiresIn * 1000})}`} : {error: 'Either the object does not exist or you do not have access to it', path, signedURL: null}));
    if (url.pathname === '/files' && req.method === 'DELETE') { if (!input.prefixes?.length) return error(400, 'Bad request', 'prefixes'); for (const p of input.prefixes) files.delete(p); await sql`DELETE FROM storage.objects WHERE name IN ${sql(input.prefixes)}`; return json(200, []); }
    error(404, 'not_found', 'Route not found');
  }
  site.server = http.createServer((req, res) => {
    const url = new URL('http://x' + req.url); site.calls.push(`${req.method} ${url.pathname}`);
    if (url.pathname.startsWith('/storage/v1/object')) { url.pathname = url.pathname.slice('/storage/v1/object'.length); return storage(req, res, url).catch(e => { console.error(e); res.destroy(); }); }
    if (!/^\/functions\/v1\/api(\/|$)/.test(url.pathname)) return res.writeHead(404).end();
    /* As the real gateway: a cf-connecting-ip from outside is replaced. x-test-ip stands for a caller at another address. */
    const {'x-test-ip': ip = '127.0.0.1', 'cf-connecting-ip': _, ...headers} = req.headers;
    const forward = http.request({host: '127.0.0.1', port: functionPort, method: req.method, path: req.url.replace('/functions/v1', ''), headers: {...headers, 'cf-connecting-ip': ip, 'x-forwarded-for': [headers['x-forwarded-for'], ip].filter(Boolean).join(', ')}},
      r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    forward.on('error', () => { if (!res.headersSent) res.writeHead(502).end(); else res.destroy(); }); req.pipe(forward);
  });
  return site;
}

/* ---------- all together ---------- */
export async function startStack({config = {}, entry = 'test/function.js', env = {}} = {}) {
  cluster ??= startPostgres(); const pg = await cluster, name = 'db' + ++pg.n, key = 'secret-' + randomBytes(8).toString('hex');
  await (pg.queue = Promise.resolve(pg.queue).then(() => pg.admin.unsafe(`CREATE DATABASE ${name} TEMPLATE base`)));
  const sql = connect(pg.url(name)), site = gateway(sql, key), port = await listen(site.server), base = `http://127.0.0.1:${port}`;
  const full = {dbUrl: pg.url(name), storageUrl: base, storageKey: key, scrypt: [1024, 8, 1], ...config};
  const child = spawn(DENO, ['run', '--allow-net', '--allow-env', '--allow-read', '--no-lock', '--node-modules-dir=none', path.join(root, entry)],
    {env: {...process.env, DENO_NO_UPDATE_CHECK: '1', NO_COLOR: '1', CONFIG: JSON.stringify(full), SUPABASE_URL: base, SUPABASE_DB_URL: pg.url(name), SUPABASE_SERVICE_ROLE_KEY: key, ...env}, stdio: 'pipe'});
  const kill = () => child.kill('SIGKILL'); process.on('exit', kill);
  const [, found] = await said(child, /port (\d+)|127\.0\.0\.1:(\d+)\//).then(m => [0, m[1] ?? m[2]]); site.setPort(found);
  site.log = ''; for (const s of [child.stdout, child.stderr]) s.on('data', d => { site.log += d; if (process.env.SHOW_LOG) process.stderr.write(d); });
  return Object.assign(site, {base, api: base + '/functions/v1/api', sql, async stop() { kill(); process.off('exit', kill); site.server.closeAllConnections(); await new Promise(done => site.server.close(done)); await sql.end({timeout: 1}); }});
}
export const stopPostgres = async () => { if (cluster) await (await cluster).stop(); cluster = null; };

const TYPES = {html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json'};
/* The page as on GitHub Pages, below /family-archive/, but talking to the given function */
export function pageServer(api) {
  return http.createServer(async (req, res) => {
    const name = new URL('http://x' + req.url).pathname.replace(/^\/family-archive\/$/, '/family-archive/index.html'), file = path.join(root, 'public', path.normalize(name.replace(/^\/family-archive/, '')));
    let data = name.startsWith('/family-archive/') && await readFile(file).catch(() => null); if (!data) return res.writeHead(404).end();
    if (name.endsWith('/index.html')) data = data.toString().replaceAll('https://*.supabase.co', new URL(api).origin);
    if (name.endsWith('/js/config.js')) data = `window.FA_CONFIG = {api: ${JSON.stringify(api)}};`;
    res.writeHead(200, {'Content-Type': TYPES[path.extname(file).slice(1)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache'}).end(data);
  });
}

if (process.argv[1] === import.meta.filename) {
  const many = Object.fromEntries(['hash', 'login', 'loginEmail', 'password', 'signup', 'reset', 'look', 'link', 'find', 'findIp', 'request', 'requestIp'].map(k => [k, [100000, 60]]));
  const site = await startStack({config: {dev: true, signups: process.env.SIGNUPS || 'invite', limits: many}}), page = pageServer(site.api);
  console.log(`Family archive: http://127.0.0.1:${await listen(page)}/family-archive/ (Supabase stand-in at ${site.base}/)`);
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => process.exit(0));
}
