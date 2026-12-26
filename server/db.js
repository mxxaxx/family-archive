import {DatabaseSync} from 'node:sqlite';
import {createHash, randomBytes} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import path from 'node:path';

export const newId = () => randomBytes(10).toString('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const sha = token => createHash('sha256').update(token).digest('hex');

/* One entry per schema version; append, never edit. user_version counts the ones already applied. */
const migrations = [`
  CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pass TEXT NOT NULL, created INTEGER NOT NULL) STRICT;
  CREATE TABLE sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL) STRICT;
  CREATE INDEX sessions_user ON sessions (user);
  CREATE TABLE resets (hash TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL) STRICT;
  CREATE INDEX resets_user ON resets (user);
  CREATE TABLE families (id TEXT PRIMARY KEY, name TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL) STRICT;
  CREATE TABLE members (family TEXT NOT NULL REFERENCES families ON DELETE CASCADE, user TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('viewer', 'editor', 'creator')), joined INTEGER NOT NULL, PRIMARY KEY (family, user)) STRICT;
  CREATE INDEX members_user ON members (user);
  CREATE UNIQUE INDEX one_creator ON members (family) WHERE role = 'creator';
  CREATE TABLE invites (id TEXT PRIMARY KEY, hash TEXT NOT NULL UNIQUE, family TEXT NOT NULL REFERENCES families ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('viewer', 'editor')), note TEXT NOT NULL, by TEXT REFERENCES users ON DELETE SET NULL,
    created INTEGER NOT NULL, expires INTEGER NOT NULL) STRICT;
  CREATE INDEX invites_family ON invites (family);
  CREATE INDEX invites_by ON invites (by);
  CREATE TABLE records (family TEXT NOT NULL REFERENCES families ON DELETE CASCADE, kind TEXT NOT NULL CHECK (kind IN ('people', 'families', 'items')),
    id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (family, kind, id)) STRICT;
  -- disk: random name inside files/<family>/, so names never clash on case-insensitive disks and work as ETags
  -- orphaned: since when no item refers to the file
  CREATE TABLE files (family TEXT NOT NULL REFERENCES families ON DELETE CASCADE, id TEXT NOT NULL, disk TEXT NOT NULL, type TEXT NOT NULL,
    size INTEGER NOT NULL, orphaned INTEGER, PRIMARY KEY (family, id)) STRICT;
`];

export function openDb(dataDir) {
  mkdirSync(dataDir, {recursive: true, mode: 0o700});
  const db = new DatabaseSync(path.join(dataDir, 'archive.db'));
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON');
  const cache = new Map();
  const statement = sql => { let s = cache.get(sql); if (!s) cache.set(sql, s = db.prepare(sql)); return s; };
  const api = {
    get: (sql, ...args) => statement(sql).get(...args),
    all: (sql, ...args) => statement(sql).all(...args),
    run: (sql, ...args) => statement(sql).run(...args).changes,
    /* fn must be synchronous: the whole server shares this one connection */
    tx(fn) {
      db.exec('BEGIN IMMEDIATE');
      try { const result = fn(); db.exec('COMMIT'); return result; }
      catch (e) { if (db.isTransaction !== false) try { db.exec('ROLLBACK'); } catch {} throw e; }
    },
    close: () => { cache.clear(); db.close(); },
  };
  api.tx(() => {
    const {user_version: version} = db.prepare('PRAGMA user_version').get();
    if (version > migrations.length) throw new Error('This data folder was written by a newer version of the archive');
    for (const sql of migrations.slice(version)) db.exec(sql);
    db.exec(`PRAGMA user_version = ${migrations.length}`);
  });
  return api;
}
