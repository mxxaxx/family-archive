export class HttpError extends Error {
  constructor(status, code, extra = {}, headers = {}) { super(code); Object.assign(this, {status, code, extra, headers}); }
}
export const invalid = field => new HttpError(400, 'invalid', {field});
export const notFound = () => new HttpError(404, 'not_found');

export function send(res, status, body, headers = {}) {
  const data = body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {'Cache-Control': 'no-store', ...status !== 204 && {'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(data)}, ...headers});
  res.end(res.req.method === 'HEAD' ? undefined : data);
}

/* Reading stops without closing the connection, so that the client still gets to see the error answer. */
export const chunks = req => req.iterator({destroyOnReturn: false});

export async function readJson(req, max) {
  const tooLarge = () => new HttpError(413, 'too_large');
  if (Number(req.headers['content-length']) > max) throw tooLarge();
  const parts = []; let size = 0;
  for await (const chunk of chunks(req)) { if ((size += chunk.length) > max) throw tooLarge(); parts.push(chunk); }
  if (!size) return {};
  let body; try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { throw invalid('body'); }
  if (!isObject(body)) throw invalid('body');
  return body;
}

export const isObject = v => typeof v === 'object' && v !== null && !Array.isArray(v);

/* One line of text: names, notes */
export function line(value, field, {min = 1, max = 100} = {}) {
  if (typeof value !== 'string') throw invalid(field);
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length < min || text.length > max || /\p{Cc}/u.test(text)) throw invalid(field);
  return text;
}

export function cookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) { const at = part.indexOf('='); if (part.slice(0, at).trim() === name) return part.slice(at + 1).trim(); }
}

export function clientAddress(req, trustProxy) {
  let ip = req.socket.remoteAddress || '';
  const list = (req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
  if (trustProxy && list.length) ip = list[Math.max(0, list.length - trustProxy)];
  /* Some proxies add the port, which would give every connection its own limits */
  ip = ip.replace(/^\[(.*)\](:\d+)?$/, '$1').replace(/^::ffff:(?=\d+\.)/i, '').replace(/^([\d.]+):\d+$/, '$1');
  /* One IPv6 customer usually has a whole /64 */
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::'), a = head.split(':'), b = tail ? tail.split(':') : [];
  return (tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b]).slice(0, 4).join(':');
}

/* Fixed windows in memory; a restart forgets them. */
export function limiter(limits) {
  const seen = new Map();
  return {
    take(kind, who) {
      const [max, span] = limits[kind], key = kind + ' ' + who, now = Date.now();
      let entry = seen.get(key);
      if (!entry || entry.until <= now) seen.set(key, entry = {count: 0, until: now + span});
      if (++entry.count > max) throw new HttpError(429, 'slow_down', {}, {'Retry-After': Math.ceil((entry.until - now) / 1000)});
    },
    forgive(kind, who) { const entry = seen.get(kind + ' ' + who); if (entry) entry.count--; },
    sweep() { const now = Date.now(); for (const [key, entry] of seen) if (entry.until <= now) seen.delete(key); },
  };
}
