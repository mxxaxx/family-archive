export class HttpError extends Error {
  constructor(status, code, extra = {}, headers = {}) { super(code); Object.assign(this, {status, code, extra, headers}); }
}
export const invalid = field => new HttpError(400, 'invalid', {field});
export const notFound = () => new HttpError(404, 'not_found');
export const forbidden = () => new HttpError(403, 'forbidden');

export const answer = (status, body, headers = {}) => new Response(status === 204 ? null : typeof body === 'string' ? body : JSON.stringify(body),
  {status, headers: {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...status !== 204 && {'Content-Type': 'application/json; charset=utf-8'}, ...headers}});

export async function readJson(request, max) {
  const tooLarge = () => new HttpError(413, 'too_large');
  if (Number(request.headers.get('content-length')) > max) throw tooLarge();
  const parts = []; let size = 0;
  if (request.body) for await (const chunk of request.body) { if ((size += chunk.length) > max) throw tooLarge(); parts.push(chunk); }
  if (!size) return {};
  let body; try { body = JSON.parse(await new Blob(parts).text()); } catch { throw invalid('body'); }
  if (!isObject(body)) throw invalid('body');
  return body;
}

export const isObject = v => typeof v === 'object' && v !== null && !Array.isArray(v);

/* One line of text: names, notes. Strangers' names are shown to others, so without marks that turn the text around them, and never invisible */
const TURNS = /[\u202A-\u202E\u2066-\u2069]/g, VISIBLE = /[^\p{C}\p{Z}\p{M}\u115F\u1160\u2800\u3164\uFFA0]/u;
export function line(value, field, {min = 1, max = 100} = {}) {
  if (typeof value !== 'string') throw invalid(field);
  const text = value.replace(TURNS, '').replace(/\s+/g, ' ').trim();
  if (text.length < min || text.length > max || /\p{Cc}/u.test(text) || (text && !VISIBLE.test(text))) throw invalid(field);
  return text;
}

/* Typed with or without @, in any case. Only ASCII: some other letters turn into ASCII ones in lower case. undefined: cannot be a username */
export const readUsername = value => typeof value === 'string' && /^\s*@?[A-Za-z0-9][A-Za-z0-9._-]{2,29}\s*$/.test(value) ? value.trim().replace(/^@/, '').toLowerCase() : undefined;

/* Assumption: every request reaches the function through Cloudflare, which overwrites cf-connecting-ip, whatever the caller sent.
   Without it, the last entry of x-forwarded-for counts: proxies append, so earlier entries can be made up by the caller. If a later proxy
   appended its own address, everybody shares one limit, which is a nuisance but not a hole. */
export function clientAddress(headers) {
  let ip = headers.get('cf-connecting-ip') || (headers.get('x-forwarded-for') ?? '').split(',').map(s => s.trim()).filter(Boolean).at(-1) || 'unknown';
  /* Some proxies add the port, which would give every connection its own limits */
  ip = ip.replace(/^\[(.*)\](:\d+)?$/, '$1').replace(/^::ffff:(?=\d+\.)/i, '').replace(/^([\d.]+):\d+$/, '$1');
  /* One IPv6 customer usually has a whole /64 */
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::'), a = head.split(':'), b = tail ? tail.split(':') : [];
  return (tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b]).slice(0, 4).join(':');
}
