import {mkdirSync, renameSync, rmSync} from 'node:fs';
import {open, readdir, rm} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import path from 'node:path';
import {newId} from './db.js';
import {HttpError, chunks, invalid, notFound} from './http.js';
import {validId} from './state.js';

const INLINE = /^(image\/(png|jpeg|gif|webp|avif|bmp|heic|heif|tiff|svg\+xml|x-icon|vnd\.microsoft\.icon)|(audio|video)\/[a-z0-9.-]+|application\/pdf)$/;
const itemOf = fileId => fileId.replace(/-thumb$/, '');
const HOUR = 3_600_000;

export function fileStore({config, db}) {
  const root = path.resolve(config.dataDir, 'files'), tmp = path.resolve(config.dataDir, 'tmp');
  rmSync(tmp, {recursive: true, force: true});
  for (const dir of [root, tmp]) mkdirSync(dir, {recursive: true, mode: 0o700});
  const place = (family, disk) => path.join(root, family, disk);
  const reserved = new Map(); /* family → bytes of uploads under way */

  /* Rows first: a file without a row is found by the next sweep, a row without a file would be a broken picture. */
  async function drop(rows) {
    db.tx(() => { for (const f of rows) db.run('DELETE FROM files WHERE family = ? AND id = ? AND disk = ?', f.family, f.id, f.disk); });
    for (const f of rows) await rm(place(f.family, f.disk), {force: true});
  }
  const hasRoom = (family, size) => db.get('SELECT coalesce(sum(size), 0) AS used FROM files WHERE family = ?', family).used + (reserved.get(family) ?? 0) + size <= config.quota;

  async function put(ctx) {
    const {req, family: {id: family}, params: {file: id}} = ctx, header = req.headers['content-length'], size = Number(header);
    if (!validId(itemOf(id))) throw invalid('fileId');
    if (!/^\d+$/.test(header ?? '')) throw invalid('Content-Length');
    if (size > config.maxFile) throw new HttpError(413, 'too_large');
    const exists = () => { if (db.get('SELECT 1 FROM files WHERE family = ? AND id = ?', family, id)) throw new HttpError(409, 'exists'); };
    exists();
    if (!hasRoom(family, size)) await drop(db.all('SELECT family, id, disk FROM files WHERE family = ? AND orphaned < ?', family, Date.now() - HOUR));
    /* No await between this check and the reservation */
    if (!hasRoom(family, size)) throw new HttpError(413, 'quota');
    reserved.set(family, (reserved.get(family) ?? 0) + size);
    const disk = newId(), temp = path.join(tmp, disk);
    try {
      const handle = await open(temp, 'wx', 0o600); let got = 0, checked = Date.now();
      try {
        for await (const chunk of chunks(req)) { 
          if ((got += chunk.length) > size) break;
          /* Someone who was removed must not go on filling the disk for hours */
          if (Date.now() - checked >= 1000) { ctx.allow(); checked = Date.now(); }
          await handle.appendFile(chunk);
        }
        if (got !== size) throw invalid('Content-Length');
        await handle.sync();
      } finally { await handle.close(); }
      const type = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
      /* Synchronous from here on, so the sweep never sees the file without its row */
      db.tx(() => {
        ctx.allow(); exists();
        const linked = db.get("SELECT 1 FROM records WHERE family = ? AND kind = 'items' AND id = ?", family, itemOf(id));
        db.run('INSERT INTO files (family, id, disk, type, size, orphaned) VALUES (?, ?, ?, ?, ?, ?)', family, id, disk, INLINE.test(type) ? type : 'application/octet-stream', size, linked ? null : Date.now());
        mkdirSync(path.join(root, family), {recursive: true, mode: 0o700});
        renameSync(temp, place(family, disk));
      });
      return [201, {size}];
    } catch (e) { await rm(temp, {force: true}); throw e; }
    finally {
      const left = reserved.get(family) - size;
      if (left) reserved.set(family, left); else reserved.delete(family);
    }
  }

  async function get(ctx) {
    const {req, res, family, params, url} = ctx, row = db.get('SELECT disk, type, size FROM files WHERE family = ? AND id = ?', family.id, params.file);
    if (!row) throw notFound();
    const {size} = row, etag = `"${row.disk}"`, name = url.searchParams.get('download');
    const headers = {'Cache-Control': 'private, max-age=31536000, immutable', ETag: etag, 'Accept-Ranges': 'bytes', 'Content-Type': row.type,
      'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'", 'Cross-Origin-Resource-Policy': 'same-origin'};
    if (name !== null || !INLINE.test(row.type)) headers['Content-Disposition'] = 'attachment' + (name ? `; filename="${name.replace(/[^\x20-\x7e]|["\\%]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}` : '');
    if ((req.headers['if-none-match'] ?? '').split(',').some(t => t.trim().replace(/^W\//, '') === etag || t.trim() === '*')) { res.writeHead(304, headers).end(); return; }

    let start = 0, end = size - 1, status = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
    if (range && (range[1] || range[2]) && (req.headers['if-range'] ?? etag) === etag) {
      const [from, to] = [range[1], range[2]].map(s => s === '' ? null : Number(s));
      if (from === null) start = Math.max(0, size - to); else { start = from; if (to !== null) end = Math.min(end, to); }
      if (from === null || to === null || to >= from) {
        if (start >= size) { res.writeHead(416, {'Content-Range': `bytes */${size}`, 'Cache-Control': 'no-store'}).end(); return; }
        status = 206; headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
      } else { start = 0; end = size - 1; }
    }
    headers['Content-Length'] = end - start + 1;
    const handle = await open(place(family.id, row.disk)).catch(e => { if (e.code === 'ENOENT') throw notFound(); throw e; });
    if (req.method === 'HEAD' || !size) { await handle.close(); res.writeHead(status, headers).end(); return; }
    res.writeHead(status, headers);
    /* The reader closing the page or seeking in a video is normal */
    await pipeline(handle.createReadStream({start, end}), res).catch(() => res.destroy());
  }

  const mark = (sql, args, ids) => { for (const id of ids) db.run(`UPDATE files SET ${sql} AND family = ? AND id IN (?, ?)`, ...args, id, id + '-thumb'); };
  return {
    routes: {'PUT /api/families/:id/files/:file': {role: 'editor', raw: true, run: put}, 'GET /api/families/:id/files/:file': {role: 'viewer', head: true, run: get}},
    unlinked: (family, ids) => mark('orphaned = ? WHERE orphaned IS NULL', [Date.now(), family], ids),
    linked: (family, ids) => mark('orphaned = NULL WHERE orphaned IS NOT NULL', [family], ids),
    removeFamily: family => rm(path.join(root, family), {recursive: true, force: true}),
    async sweep() {
      await drop(db.all('SELECT family, id, disk FROM files WHERE orphaned < ?', Date.now() - config.orphanTtl));
      /* Leftovers of a crash or of a folder that could not be removed */
      for (const family of await readdir(root)) {
        for (const disk of await readdir(path.join(root, family)).catch(() => [])) if (!db.get('SELECT 1 FROM files WHERE family = ? AND disk = ?', family, disk)) await rm(place(family, disk), {recursive: true, force: true});
        if (!db.get('SELECT 1 FROM families WHERE id = ?', family)) await rm(path.join(root, family), {recursive: true, force: true});
      }
    },
  };
}
