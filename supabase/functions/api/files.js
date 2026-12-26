import {HttpError, forbidden, invalid, isObject} from './http.js';
import {validId} from './state.js';

/* The files are objects "<family>/<file id>" in the private bucket "files". They never pass through this function: the page gets signed
   addresses and talks to Supabase Storage itself. app.files has a row for every file that was asked for; storage.objects tells what arrived. */
const BUCKET = 'files', itemOf = id => id.replace(/-thumb$/, ''), fileId = id => typeof id === 'string' && validId(itemOf(id));
const LIST = '(SELECT json_array_elements_text($2::text::json))', FULL = 'pg_advisory_xact_lock(7102)';
/* What is really stored */
const USED = `(SELECT coalesce(sum((metadata->>'size')::bigint), 0) FROM storage.objects WHERE bucket_id = '${BUCKET}')`;

export function fileStore({config, db}) {
  async function storage(method, path, body) {
    const key = config.storageKey, r = await fetch(`${config.storageUrl}/storage/v1/object${path}`, {method, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000),
      headers: {apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'}});
    const data = await r.json().catch(() => null);
    if (r.ok) return data;
    if (String(data?.statusCode) === '409' || r.status === 409) return null; /* already there */
    throw new Error(`Storage answered ${method} ${path.split('/').slice(0, 3).join('/')} with ${r.status} ${data?.error ?? ''}`);
  }
  const address = signed => `${config.storageUrl}/storage/v1${signed}`;

  /* Objects without a row in app.files: of deleted families, or given up below. Also catches what an earlier run could not delete. */
  async function dropStrays(prefix = '') {
    for (let round = 0; round < 10; round++) {
      const names = (await db.all(`SELECT o.name FROM storage.objects o WHERE o.bucket_id = '${BUCKET}' AND starts_with(o.name, $1)
        AND NOT EXISTS (SELECT 1 FROM app.files f WHERE f.family = split_part(o.name, '/', 1) AND f.id = split_part(o.name, '/', 2))
        AND NOT EXISTS (SELECT 1 FROM app.records r WHERE r.family = split_part(o.name, '/', 1) AND r.kind = 'items' AND r.id = regexp_replace(split_part(o.name, '/', 2), '-thumb$', '')) LIMIT 500`, prefix)).map(o => o.name);
      if (names.length) await storage('DELETE', '/' + BUCKET, {prefixes: names});
      if (names.length < 500) return;
    }
  }
  /* Only where space is short, so that guests cannot cut short the time for Undo of others */
  const short = {family: 'family = $2', guests: '$2::text IS NOT NULL AND family IN (SELECT id FROM app.families WHERE guest)', site: '$2::text IS NOT NULL'};
  const dropOrphans = async (where, family) => { await db.run(`DELETE FROM app.files WHERE orphaned < now() - $1::int * interval '1 second' AND ${short[where]}`, config.orphanMin, family); await dropStrays(); };

  /* {files: [{id, size, type}]} → {urls: {id: address for PUT, or null if the file is already there}} */
  async function uploads(ctx) {
    const {files} = ctx.body, {id: family} = ctx.family;
    if (!Array.isArray(files) || !files.length || files.length > 20 || !files.every(f => isObject(f) && fileId(f.id) && Number.isSafeInteger(f.size) && f.size >= 0 && typeof (f.type ?? '') === 'string')
      || new Set(files.map(f => f.id)).size < files.length) throw invalid('files');
    if (files.some(f => f.size > config.maxFile)) throw new HttpError(413, 'too_large');
    const wanted = JSON.stringify(files.map(f => f.id));
    const reserve = () => ctx.locked(async q => {
      /* One at a time, or two uploads could both get the last free space */
      await q.run('SELECT ' + FULL);
      const there = new Set((await q.all(`SELECT split_part(name, '/', 2) AS id FROM storage.objects WHERE bucket_id = '${BUCKET}' AND name IN (SELECT $1 || '/' || json_array_elements_text($2::text::json))`, family, wanted)).map(r => r.id));
      const missing = files.filter(f => !there.has(f.id)), size = missing.reduce((n, f) => n + f.size, 0);
      /* Uploads that may still be under way count with the size they were announced with */
      const {taken} = await q.get(`SELECT (${USED} + (SELECT coalesce(sum(size), 0) FROM app.files f WHERE asked > now() - $3::int * interval '1 second' AND NOT (family = $1 AND id IN ${LIST})
        AND NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = '${BUCKET}' AND o.name = f.family || '/' || f.id)))::float8 AS taken`, family, wanted, config.uploadTtl);
      if (missing.length && taken + size > config.quota) return 'site';
      /* Families that the owner of the site did not create: what is stored, or announced and perhaps under way. Files that arrived after
         their family was deleted count for all guests until they are gone, or deleting families would be a way around the share. */
      if (missing.length && ctx.family.guest) {
        const guest = await q.get(`SELECT coalesce(sum(n) FILTER (WHERE family = $1), 0)::float8 AS own, coalesce(sum(n), 0)::float8 AS every FROM (
          SELECT split_part(o.name, '/', 1) AS family, (o.metadata->>'size')::bigint AS n FROM storage.objects o LEFT JOIN app.families g ON g.id = split_part(o.name, '/', 1) WHERE o.bucket_id = '${BUCKET}' AND g.guest IS NOT FALSE
          UNION ALL SELECT f.family, f.size FROM app.files f JOIN app.families g ON g.guest AND g.id = f.family WHERE f.asked > now() - $3::int * interval '1 second' AND NOT (f.family = $1 AND f.id IN ${LIST})
            AND NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = '${BUCKET}' AND o.name = f.family || '/' || f.id)) x`, family, wanted, config.uploadTtl);
        if (guest.own + size > config.guestQuota) return 'family';
        if (guest.every + size > config.guestsQuota) return 'guests';
      }
      await q.run(`INSERT INTO app.files (family, id, size, orphaned) SELECT $1, w.id, w.size, CASE WHEN EXISTS (SELECT 1 FROM app.records r WHERE r.family = $1 AND r.kind = 'items' AND r.id = regexp_replace(w.id, '-thumb$', '')) THEN NULL ELSE now() END
        FROM json_to_recordset($2::text::json) AS w(id text, size bigint) ON CONFLICT (family, id) DO UPDATE SET size = excluded.size, asked = now(), orphaned = excluded.orphaned`, family, JSON.stringify(files.map(({id, size}) => ({id, size}))));
      return missing;
    });
    let missing = await reserve();
    /* The name of the limit that was hit instead of a list. Making room for one may show the next. */
    for (let tries = 0; tries < 3 && !Array.isArray(missing); tries++) { await dropOrphans(missing, family); missing = await reserve(); }
    if (!Array.isArray(missing)) throw new HttpError(413, 'quota');
    const urls = Object.fromEntries(files.map(f => [f.id, null]));
    await Promise.all(missing.map(async f => { const r = await storage('POST', `/upload/sign/${BUCKET}/${family}/${f.id}`, {}); if (r) urls[f.id] = address(r.url); }));
    return {urls};
  }

  /* {ids} → {urls: {id: address}, seconds}. Files that do not exist are left out. */
  async function urls(ctx) {
    const {ids} = ctx.body, {id: family} = ctx.family;
    if (!Array.isArray(ids) || ids.length > 200 || !ids.every(fileId)) throw invalid('ids');
    const names = (await db.all(`SELECT name FROM storage.objects WHERE bucket_id = '${BUCKET}' AND name IN (SELECT $1 || '/' || json_array_elements_text($2::text::json))`, family, JSON.stringify(ids))).map(r => r.name);
    const signed = names.length ? await storage('POST', '/sign/' + BUCKET, {expiresIn: config.urlTtl, paths: names}) : [];
    return {urls: Object.fromEntries((signed ?? []).filter(s => s.signedURL).map(s => [s.path.split('/')[1], address(s.signedURL)])), seconds: config.urlTtl};
  }

  const mark = (value, was) => (q, family, ids) => ids.length ? q.run(`UPDATE app.files SET orphaned = ${value} WHERE family = $1 AND orphaned IS ${was} NULL AND regexp_replace(id, '-thumb$', '') IN ${LIST}`, family, JSON.stringify(ids)) : 0;
  return {
    routes: {
      'POST /families/:id/uploads': {role: 'editor', run: uploads},
      'POST /families/:id/urls': {role: 'viewer', run: urls},
      'GET /space': {async run(ctx) {
        const id = (ctx.url.searchParams.get('family') ?? '').replaceAll('\0', ''), own = await db.get("SELECT f.guest FROM app.members m JOIN app.families f ON f.id = m.family WHERE m.account = $1 AND m.role = 'creator' AND m.family = $2", ctx.user.id, id);
        if (ctx.user.owner && !own?.guest) return {used: (await db.get(`SELECT ${USED}::float8 AS used`)).used, max: config.quota};
        if (!own) throw forbidden();
        return {used: (await db.get(`SELECT coalesce(sum((metadata->>'size')::bigint), 0)::float8 AS used FROM storage.objects WHERE bucket_id = '${BUCKET}' AND starts_with(name, $1)`, id + '/')).used, max: own.guest ? config.guestQuota : config.quota};
      }},
    },
    unlinked: mark('now()', ''), linked: mark('NULL', 'NOT'), dropStrays,
    /* At most once an hour, whichever copy of the function comes first */
    async sweep() {
      if (!await db.run("UPDATE app.meta SET swept = now() WHERE swept <= now() - $1::int * interval '1 second'", config.sweepEvery)) return;
      for (const table of ['sessions', 'resets', 'invites']) await db.run(`DELETE FROM app.${table} WHERE expires <= now()`);
      await db.run("DELETE FROM app.asks WHERE hidden AND declined < now() - $1::int * interval '1 second'", config.declineTtl);
      await db.run('DELETE FROM app.limits WHERE until <= now()');
      await db.run("DELETE FROM app.files WHERE orphaned < now() - $1::int * interval '1 second'", config.orphanTtl);
      await dropStrays();
    },
  };
}
