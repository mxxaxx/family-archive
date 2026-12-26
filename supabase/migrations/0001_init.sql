-- Everything of the archive lives in the schema "app". Only the function "api" uses it, as the owner of the tables; the REST API does not
-- expose the schema, and the roles behind it get no rights. Row level security without policies is a second lock on the same door.
create schema if not exists app;

create table app.users (
  id text primary key, email text not null constraint users_email unique, name text not null, pass text not null,
  owner boolean not null default false, created timestamptz not null default now());
-- The very first account runs the site and can make password links for the others
create unique index one_owner on app.users (owner) where owner;

create table app.sessions (hash text primary key, account text not null references app.users on delete cascade, expires timestamptz not null);
create index on app.sessions (account);
create table app.resets (hash text primary key, account text not null references app.users on delete cascade, expires timestamptz not null);
create index on app.resets (account);

create table app.families (id text primary key, name text not null, rev integer not null default 1, created timestamptz not null default now());
create table app.members (
  family text not null references app.families on delete cascade, account text not null references app.users on delete cascade,
  role text not null check (role in ('viewer', 'editor', 'creator')), joined timestamptz not null default now(), primary key (family, account));
create index on app.members (account);
create unique index one_creator on app.members (family) where role = 'creator';

create table app.invites (
  id text primary key, hash text not null unique, family text not null references app.families on delete cascade,
  role text not null check (role in ('viewer', 'editor')), note text not null, inviter text references app.users on delete set null,
  created timestamptz not null default now(), expires timestamptz not null);
create index on app.invites (family);
create index on app.invites (inviter);

-- People, couples and items. json is text, not jsonb, which refuses some characters. seq keeps the order in which they were added.
create table app.records (
  family text not null references app.families on delete cascade, kind text not null check (kind in ('people', 'families', 'items')),
  id text not null, json text not null, seq bigint generated always as identity, primary key (family, kind, id));

-- Files that were asked for (see functions/api/files.js). orphaned: since when no item refers to the file
create table app.files (
  family text not null references app.families on delete cascade, id text not null, size bigint not null,
  asked timestamptz not null default now(), orphaned timestamptz, primary key (family, id));

create table app.limits (key text primary key, count integer not null, until timestamptz not null);
create table app.meta (one boolean primary key default true check (one), swept timestamptz not null default now(),
  setup text); -- SHA-256 of the token in the link for the very first account (#start-TOKEN); if null, anyone can create that account
insert into app.meta default values;

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'app' loop execute format('alter table app.%I enable row level security', t); end loop;
end $$;
revoke all on schema app from public, anon, authenticated;
revoke all on all tables in schema app from public, anon, authenticated;
revoke all on all sequences in schema app from public, anon, authenticated;

-- A private bucket without policies: files can only be reached through signed addresses, which the function hands out.
insert into storage.buckets (id, name, public, file_size_limit) values ('files', 'files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;
