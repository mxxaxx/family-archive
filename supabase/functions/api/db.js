import postgres from 'npm:postgres@3.4.11';
import {createHash, randomBytes} from 'node:crypto';
import {HttpError} from './http.js';

export const newId = () => randomBytes(10).toString('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const sha = token => createHash('sha256').update(token).digest('hex');

/* get → first row or undefined, all → rows, run → number of rows. Parameters are $1, $2 ...; lists go in as JSON text. */
const wrap = sql => ({
  get: async (text, ...args) => (await sql.unsafe(text, args))[0],
  all: async (text, ...args) => [...await sql.unsafe(text, args)],
  run: async (text, ...args) => (await sql.unsafe(text, args)).count,
});

export function connect(url) {
  /* A small pool, since many copies of the function may run at once. No prepared statements: a pooler in between may not support them. */
  const sql = postgres(url, {max: 3, prepare: false, fetch_types: false, idle_timeout: 20, connect_timeout: 10, onnotice() {}});
  return {
    ...wrap(sql),
    async tx(fn) {
      for (let tries = 0; ; tries++) try { return await sql.begin(t => fn(wrap(t))); }
      catch (e) { if (tries >= 3 || !['40P01', '40001'].includes(e.code)) throw e; } /* deadlock: fn runs again from the start */
    },
    close: () => sql.end({timeout: 1}),
  };
}

/* Fixed windows, counted in the database, because copies of the function come and go. Addresses and emails are stored as hashes only. */
export function limiter(db, limits) {
  const key = (kind, who) => kind + ' ' + sha(who);
  return {
    async take(kind, who) {
      const [max, seconds] = limits[kind];
      const {count, wait} = await db.get(`INSERT INTO app.limits AS l (key, count, until) VALUES ($1, 1, now() + $2::int * interval '1 second')
        ON CONFLICT (key) DO UPDATE SET count = CASE WHEN l.until <= now() THEN 1 ELSE l.count + 1 END, until = CASE WHEN l.until <= now() THEN excluded.until ELSE l.until END
        RETURNING count, greatest(1, ceil(extract(epoch FROM until - now())))::int AS wait`, key(kind, who), seconds);
      if (count > max) throw new HttpError(429, 'slow_down', {}, {'Retry-After': String(wait)});
    },
    forgive: (kind, who) => db.run('UPDATE app.limits SET count = count - 1 WHERE key = $1 AND count > 0', key(kind, who)),
  };
}
