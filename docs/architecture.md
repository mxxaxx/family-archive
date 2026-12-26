# Architecture and API

The page is static and lives on GitHub Pages. Everything else is one free Supabase project: one Edge Function (the API), its Postgres database, and one private Storage bucket for the files.

- `public/`: the page. Plain HTML, CSS and classic scripts, no build step, only relative addresses, so it works below `/family-archive/`. Everything hangs off `window.FA`; start with `js/core.js`. `js/config.js` holds the address of the function
- `supabase/functions/api/`: the function (Deno; the only package is `postgres`). `index.ts` starts it, `app.js` has the routing, `state.js` the rules for the tree. Deploy with `verify_jwt` off, since it has its own sessions
- `supabase/migrations/`: the schema `app` and the bucket `files`
- `test/`: `npm test` (API) and `npm run test:browser` (Playwright). Both run the real function under Deno with a temporary Postgres and a stand-in for Storage (`test/stack.js`). `npm start` runs the same thing to try out the page. Needs Postgres 16 (`PG_BIN`)

## Roles
| | viewer | editor | creator |
|---|---|---|---|
| See tree, people, media; save copies and a backup | yes | yes | yes |
| Add, change, delete people and media | | yes | yes |
| Rename family, invite, change roles, remove members, restore a backup, empty the archive, hand over, delete family | | | yes |

Each family has exactly one creator. A person can belong to several families with a different role in each. The server decides on every request; hiding buttons in the page is only a convenience.

The owner of the site is the account made with the set-up link (see "The owner's account"). That is separate from the roles above: the owner sees no family without being a member, but can create a link with which someone chooses a new password.

## Settings
Supabase sets `SUPABASE_DB_URL`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEYS` itself. Optional: `ALLOWED_ORIGINS` (comma separated; default `https://mxxaxx.github.io`), `SIGNUPS` (`open`, the default, or `invite`: only the owner and people with an invitation; the owner's choice in the menu wins), `DEV=1` (also allows pages on localhost). Limits are in `config.js`.

Free plan: 50 MB per file, 1 GB of files (the function stops at 950 MB for all families together), 500 MB database, 500 000 function calls and 5 GB of traffic a month. An unused project is paused after a week, hence a daily call of `/health`.

## API
Below `https://<project>.supabase.co/functions/v1/api`. JSON in and out. Signed-in requests carry `Authorization: Bearer <token>`. There are no cookies. Errors: `{error: 'code', ...}` with the status. Changing requests need `Content-Type: application/json` and, if they come from a browser, an allowed `Origin`, else 403 `bad_origin`.
A family the caller does not belong to is always 404 `not_found`; a role that is too low is 403 `forbidden`. No session: 401 `signed_out`. Bad input: 400 `invalid` with `field`. Too many tries: 429 `slow_down` with `Retry-After`.

`user` = `{id, email, name, owner?: true}`. `family` = `{id, name, role, members: count, people: count}`.

| Method, path | Body → answer |
|---|---|
| GET /me | → `{user, families: [family], config}`; signed out: `{user: null, families: [], config}` with 200. `config` = `{signups: 'open'\|'invite', maxFile: bytes, quota: bytes}`. (`signups` is `open` while no account exists) |
| POST /signup | `{name, email, password, invite?}` → 201 `{user, token}`. 409 `email_taken`; 403 `signups_closed`; 400 `weak_password` (min 10 characters, max 200, not in a short list of common ones, not the email). `invite` only permits sign-up; it is accepted separately |
| POST /login | `{email, password}` → `{user, token}`; 401 `wrong_login` (same answer and timing for unknown emails) |
| POST /logout | → `{}` |
| PATCH /me | `{name?}` → `{user}` |
| POST /me/password | `{current, password}` → `{token}`; ends all other sessions. 403 `wrong_password` |
| POST /me/logout-others | → `{}` |
| DELETE /me | `{password}` → `{}`. 409 `still_creator` with `families: [names]` if the person is a creator; 409 `still_owner` if the owner of the site is not the last account |
| POST /reset-links | `{email}` → 201 `{token, expires}` (owner of the site only); 404 without such an account. Link: `<page>#reset-<token>`, valid 1 hour; a new one replaces the old |
| POST /reset | `{token, password}` → `{user, token}`; ends all old sessions. 410 `expired` |
| POST /families | `{name}` → 201 `{family}`; the caller becomes creator |
| PATCH /families/:id | `{name}` → `{family}` (creator) |
| DELETE /families/:id | `{name}` must equal the family's name → `{}` (creator); removes files |
| GET /families/:id/state?since=REV | → `{rev, role, state}`; 204 if `since` equals the current rev AND `role` query parameter (if given) equals the current role. `state` as below |
| POST /families/:id/changes | `{base: rev, put: {people: {id: rec}, families: {}, items: {}}, del: {people: [ids], families: [], items: []}}` → `{rev}` (editor+). 409 `conflict` `{rev}` if `base` is not current. The resulting whole state must be valid or 400 `invalid`, and at most 20 000 records and 10 MB of text per family, or 413 `quota`. All or nothing |
| POST /families/:id/uploads | `{files: [{id, size, type}]}` (1 to 20) → `{urls: {id: address, or null if the file is already there}}` (editor+). `id` = item id, or item id + `-thumb`. 413 `too_large` / `quota` |
| POST /families/:id/urls | `{ids}` (up to 200) → `{urls: {id: address}, seconds}`: addresses valid for 6 hours, only for files that exist (viewer+) |
| GET /space?family=ID | → `{used, max}` in bytes: the given family (its creator only) with its share; for the owner of the site the whole site, unless they are creator of the given family and it has a guest's share |
| PATCH /site | `{signups: 'open'\|'invite'}` → the same (owner of the site only) |
| GET /families/:id/members | → `{members: [{id, name, email, role, joined}], invites: [{id, role, note, created, expires, by}]}`. `email` and `invites` only for the creator (else email omitted and invites `[]`) |
| PATCH /families/:id/members/:userId | `{role: 'editor'\|'viewer'}` → `{}` (creator; not on self) |
| DELETE /families/:id/members/:userId | → `{}`; creator removes others; anyone but the creator may remove themself (leave). Creator on self: 409 `still_creator` |
| POST /families/:id/handover | `{userId, password}` → `{}`; that member becomes creator, the caller becomes admin. 403 `wrong_password`; 409 `too_many_families` if the member is already creator of as many as they may have |
| POST /families/:id/invites | `{role: 'editor'\|'viewer', note?}` → 201 `{id, token, expires}`; single use, valid 14 days; the token is shown only once (hash stored). Link: `<page>#invite-<token>` |
| DELETE /families/:id/invites/:inviteId | → `{}` |
| POST /invites/look | `{token}` → `{family: name, by: creator's name, role, member: bool, familyId only if member}`; 410 `expired` (used, revoked, unknown or expired). Works signed out |
| POST /invites/accept | `{token}` → `{family}`; 410 `expired`; already a member: returns the family, keeps the role and does not use up the invitation |
| GET /health | → `{ok: true}` after one database query |

### Files
Bytes never pass through the function. The page asks for signed addresses and talks to Storage itself: `PUT` with the raw bytes, `Content-Type` and `Cache-Control`; reading with `GET` (Range works), `&download=NAME` to save a copy. Nothing can be overwritten.
Objects are named `<family>/<file id>`. The page asks for many addresses at once and keeps them in sessionStorage, so that the browser's cache works.
- An upload address is valid for 2 hours, a reading address for 6, even if the person is removed from the family meanwhile.
- Storage enforces only 50 MB per file, not the announced size, so the quota can be exceeded by uploads that lie about it. The next request counts what is really there.
- Files that no item refers to are deleted 7 days after upload or removal, so Undo works; after 1 hour if space is short. At most once an hour a request triggers this clean-up after its answer, along with expired sessions, links and limits, and files of deleted families.

### state
```
{version: 1, name, sample: false,
 people:   {id: {id, first, last, birthName, born, died, birthplace, bio, education: [entry], career: [entry], portrait: itemId|null}},
 families: {id: {id, partners: [0..2 person ids], children: [person ids]}},   // couples inside the tree, not accounts
 items:    {id: {id, kind: 'photo'|'video'|'document', title, date, notes, people: [person ids], name, type, size, added: ISO, thumb: bool, ratio?: number}}}
entry = {id, what, where, from, to, notes}   // what: degree, training or job; where: school, company or place; from, to: free text such as "ca. 1970"
```
Entries have an id, unique within the person (both lists together), so that two people can change different entries at once. At most 50 per list, in any order: the page sorts them by year. People stored before there were lists come without them; the page reads that as `[]`.
Text fields are a string or `{en, de}` (from old prototype backups). Ids match `^[A-Za-z0-9_-]{1,64}$`; reject `__proto__`, `constructor`, `prototype` and ids ending in `-thumb`. Missing fields are filled with empty values; only `id` and an item's `kind` are required.
Server rules: every reference exists (portrait may point to a missing item only if null: reject dangling), a person is a child in at most one couple, nobody is their own ancestor, no duplicates in lists, known fields only (unknown fields rejected), text lengths: bio and an item's notes 50 000, an entry's notes 5000, others 500. An item whose file was never uploaded is allowed (damaged backup entries). `families` with fewer than 2 people in total are allowed by the server.
`name` comes from the account family and is changed only with PATCH, which does not change `rev`.

## Usernames, admins, offers and requests
This section wins where older text above differs.

Roles, lowest first: viewer, editor, **admin**, creator. An admin can do what an editor can, and also: see emails, invitations, offers, requests and the family code, create and withdraw invitation links and offers (role editor or viewer), answer requests, change members between editor and viewer, and remove editors and viewers. Only the creator can make someone an admin or take that back, remove an admin, rename, renew the code, restore a backup, empty the archive, hand over the creator role (stays exactly one; the old creator becomes admin) and delete the family. An admin can leave.

`username`: 3 to 30 characters `a-z 0-9 . _ -`, starting with a letter or digit, stored in lower case, unique; typed with or without a leading `@`, any case. Chosen at sign-up, changeable. A few reserved names (admin, root, support, system...) are refused.

An **offer** is an invitation to a found account, a **request** is someone asking to join. At most one row per family and account; an offer meeting a request (either order) makes the person a member at once, with the offer's role. Nobody becomes a member without both sides agreeing. Whoever stops being an admin, or leaves, takes the links and offers they made with them.

A person never learns that a request was declined: it stays in their list, and withdrawing and repeating it changes nothing for the family until 7 days are over. An offer still makes them a member then.

`user` gains `username`. `family` gains `pending` (open requests, admins and creator only).

| Method, path | Body and answer |
|---|---|
| POST /signup | also `username` (required). 409 `username_taken` |
| PATCH /me | also `username` |
| GET /me | also `offers: [{family: id, name, by, role, created}]`, `requests: [{id, to, created}]`. `to` is what the person typed (the code or @username), never the family's name |
| GET /users/:username | exact match only, signed-in only, limited per account and address: `{username, name}` or 404 |
| POST /families/:id/offers | `{username, role}` → 201 `{joined: bool}` (admin+). 404 `no_account`, 409 `already_member`. Repeating it updates the role |
| DELETE /families/:id/offers/:userId | → `{}` (admin+) |
| POST /offers/:familyId | accept → `{family}`; 410 `expired` if withdrawn |
| DELETE /offers/:familyId | decline → `{}` |
| POST /requests | `{code}` or `{username}` (of a family's creator) → 201 `{joined: bool, familyId only if joined}`. 404 `no_family` (same answer for unknown code, unknown username and a person without a family), 409 `need_code` if that person is creator of several families, 409 `already_member`. At most 10 open requests per account (409 `too_many_requests`), limited per day; a declined request cannot be repeated for 7 days and answers as if sent |
| DELETE /requests/:id | withdraw → `{}` |
| POST /families/:id/requests/:userId | `{role: 'editor'\|'viewer'}` accept → `{}` (admin+); 410 `expired` if withdrawn |
| DELETE /families/:id/requests/:userId | decline → `{}` (admin+) |
| GET /families/:id/members | members gain `username`; for admins and creator also `code`, `offers: [{id: userId, username, name, role, created}]`, `requests: [{id: userId, username, name, created}]` |
| POST /families/:id/code | renew the family code → `{code}` (creator). Codes are 8 characters without look-alikes, shown as `ABCD-EFGH`, typed in any case with or without the dash |
| GET /families/:id/state | also takes `pending=N`; 200 instead of 204 if the number of open requests differs (admin+); the answer carries `pending` |

## Shares of the space
Sign-up is open, so families that the site's owner did not create get at most 100 MB each and 400 MB together, and other people can create up to 3 families (409 `too_many_families`). The rest of the 950 MB stays for the owner's families. What counts is who created the family (`app.families.guest`), not who has it now: handing a family over changes neither its share nor what is stored. When a share is full, unused files older than an hour make room only within that share.

## The owner's account
When deploying, put the SHA-256 (hex) of a random token into `app.meta.setup`. The account made with `<page>#start-<token>` owns the site, whenever that happens; others can sign up and start families before. Someone who has an account already opens the link and takes over with it (`POST /site/owner`). It works while the site has no owner. If `setup` is null, the very first account becomes the owner.
To try a fresh deployment first, run the workflow "Try the live site" with a throwaway token, then empty the `app` tables and set the real token.

## Security rules
- Passwords: scrypt (N=2^15, r=8, p=3, 16-byte salt), one at a time per running copy of the function, a few waiting (then 429). Sessions, invitations and reset links: 32 random bytes, base64url, only their SHA-256 is stored. Sessions last 60 days, renewed on use.
- The page keeps its token in localStorage, which every page at `mxxaxx.github.io` can read: publish nothing there that is not trusted.
- Session and role are read from the database on every request, and again inside every transaction that changes a family, which holds the family's row. So removing someone works at once.
- Limits are counted in Postgres, with hashed keys: login per address and per email+address; password checks (right or wrong) per address; sign-up, reset and invite look-up per address; looking for a username (also by an offer, or by changing the own one) and requests per account and per address. How the address is found: `clientAddress` in `http.js`.
- The schema `app` is not exposed by the REST API; the roles `anon` and `authenticated` have no rights in it, and row level security is on without policies. The bucket is private and has no policies either. The public key of the project therefore opens nothing.
- GitHub Pages cannot send headers, so the CSP is a `<meta>` tag, and the page does not start inside a frame. Tokens in links sit after `#`, so they never reach a server log.
- Uploaded files may be hostile: they come from another origin (`supabase.co`) and are shown only as picture, film, sound, plain text, or by the bundled pdf.js.
- API answers are `Cache-Control: no-store`. Nothing about people or file names is logged.
