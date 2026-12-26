import {readFile, stat} from 'node:fs/promises';
import path from 'node:path';

const TYPES = {html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json',
  webmanifest: 'application/manifest+json', map: 'application/json', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  avif: 'image/avif', gif: 'image/gif', ico: 'image/x-icon', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', wasm: 'application/wasm', pdf: 'application/pdf', bcmap: 'application/octet-stream'};
const CSP = "default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

export const staticFiles = root => async (req, res, pathname) => {
  const plain = (status, text, extra) => { res.writeHead(status, {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra}); res.end(req.method === 'HEAD' ? undefined : text); };
  if (req.method !== 'GET' && req.method !== 'HEAD') return plain(405, 'Method not allowed', {Allow: 'GET, HEAD'});
  let name; try { name = decodeURIComponent(pathname); } catch { return plain(400, 'Bad request'); }
  if (name.endsWith('/')) name += 'index.html';
  const file = path.join(root, name), rest = path.relative(root, file);
  if (/[\0\\]/.test(name) || path.isAbsolute(rest) || rest.split(path.sep).some(part => part.startsWith('.'))) return plain(404, 'Not found');
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return plain(404, 'Not found');
  const etag = `W/"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"`;
  const headers = {'Content-Type': TYPES[path.extname(file).slice(1).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag, 'Content-Security-Policy': CSP};
  if ((req.headers['if-none-match'] ?? '').split(',').some(t => t.trim() === etag)) return res.writeHead(304, headers).end();
  const data = await readFile(file);
  res.writeHead(200, {...headers, 'Content-Length': data.length}).end(req.method === 'HEAD' ? undefined : data);
};
