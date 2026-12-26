-- Usernames, admins, family codes, offers and requests to join. Runs over a site that is in use: accounts and families stay as they are.
begin;

-- Accounts from before get a username made of their name, with a number if it is taken; everyone can change theirs.
alter table app.users add column username text;
do $$ declare u record; stem text; try text; n int; begin
  for u in select id, name from app.users order by created, id loop
    stem := lower(replace(replace(replace(replace(lower(u.name), 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'));
    stem := left(trim(both '._-' from regexp_replace(stem, '[^a-z0-9]+', '.', 'g')), 24);
    if length(stem) < 3 or stem in ('admin', 'administrator', 'root', 'support', 'system', 'help', 'helpdesk', 'info', 'owner', 'creator', 'moderator', 'mod', 'staff', 'team', 'official', 'security', 'service', 'api', 'www', 'mail', 'postmaster', 'webmaster', 'hostmaster', 'noreply', 'me', 'you', 'null', 'undefined', 'everyone', 'nobody', 'anonymous', 'guest', 'user', 'family', 'archive', 'familyarchive', 'familienarchiv', 'supabase', 'github') then stem := 'member' || stem; end if;
    try := stem; n := 1;
    while exists (select 1 from app.users where username = try) loop n := n + 1; try := stem || n; end loop;
    update app.users set username = try where id = u.id;
  end loop;
end $$;
alter table app.users alter column username set not null, add constraint users_username unique (username),
  add constraint users_username_check check (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$' collate "C");

-- code: what people type to ask to join. guest: not created by the owner of the site, so it has only a share of the space, whoever it is handed to
alter table app.families add column code text, add column guest boolean;
do $$ declare f record; try text; chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; begin
  for f in select id from app.families loop
    loop
      select string_agg(substr(chars, 1 + get_byte(sha256(convert_to(gen_random_uuid()::text, 'UTF8')), 0) % length(chars), 1), '') into try from generate_series(1, 8);
      exit when not exists (select 1 from app.families where code = try);
    end loop;
    update app.families set code = try where id = f.id;
  end loop;
end $$;
update app.families f set guest = not exists (select 1 from app.members m join app.users u on u.id = m.account where m.family = f.id and m.role = 'creator' and u.owner);
alter table app.families alter column code set not null, alter column guest set not null, add constraint families_code unique (code);

alter table app.members drop constraint members_role_check, add constraint members_role_check check (role in ('viewer', 'editor', 'admin', 'creator'));

-- A link belongs to whoever made it and goes with them
alter table app.invites drop constraint invites_inviter_fkey,
  add constraint invites_inviter_fkey foreign key (inviter) references app.users on delete cascade;

-- One side of a membership that the other side has not agreed to yet: an offer of the family, or a request of the person. typed: how the
-- person found the family. declined: the family said no; the person must not notice, so the row stays, and only hidden (withdrawn by the
-- person) takes it out of their list
create table app.asks (
  family text not null references app.families on delete cascade, account text not null references app.users on delete cascade,
  id text not null unique, kind text not null check (kind in ('offer', 'request')), role text check (role in ('viewer', 'editor')),
  inviter text references app.users on delete cascade, typed text, created timestamptz not null default now(),
  declined timestamptz, hidden boolean not null default false, primary key (family, account),
  check (case kind when 'offer' then role is not null and inviter is not null and declined is null and not hidden else role is null and typed is not null end));
create index on app.asks (account);
create index on app.asks (inviter);

alter table app.asks enable row level security;
revoke all on app.asks from public, anon, authenticated;

-- The choice of the site's owner; null: the default of the function
alter table app.meta add column signups text check (signups in ('open', 'invite'));

commit;
