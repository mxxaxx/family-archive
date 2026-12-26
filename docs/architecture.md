# Architecture and API

One Node.js process serves the web page and the API. Data is one SQLite file plus one folder of uploads, both under `DATA_DIR`.
Backing up or moving the site means copying that folder. No cloud service is required, so it runs on any host with a persistent disk.

- `server/`: Node 22.13+ (ES modules, built-in `node:sqlite` and `node:http`; the only npm dependency is `nodemailer`, loaded only if SMTP is set)
- `public/`: the page. Plain HTML, CSS and classic scripts, no build step. Everything hangs off `window.FA`; start with `js/core.js`
- `test/`: `node --test` API tests and Playwright browser tests

## Roles
| | viewer | editor | creator |
|---|---|---|---|
| See tree, people, media; save copies and a backup | yes | yes | yes |
| Add, change, delete people and media | | yes | yes |
| Rename family, invite, change roles, remove members, restore a backup, empty the archive, hand over, delete family | | | yes |

Each family has exactly one creator. A person can belong to several families with a different role in each. The server decides on every request; hiding buttons in the page is only a convenience.

## Settings (environment)
`PORT` (3000), `HOST` (0.0.0.0), `DATA_DIR` (./data), `PUBLIC_URL` (e.g. https://archive.example.org; when https, cookies are Secure and named `__Host-session`, otherwise `session`; it is also the allowed Origin and base of links. If unset, the request's own Host is used for the Origin check and links are relative to the page),
`TRUST_PROXY` (0; number of proxies in front: the client address is the nth from the right in X-Forwarded-For), `SIGNUPS` (`open` | `invite`: with `invite`, only the very first account and people with an invitation can sign up), `MAX_FILE_MB` (2000), `FAMILY_QUOTA_MB` (20000), `SMTP_URL` (needs `PUBLIC_URL`, or mail stays off: a link built from the request's Host could be forged), `MAIL_FROM`.

## API
JSON in and out, under `/api`. Errors: `{error: 'code', ...}` with the status. Changing requests need `Content-Type: application/json` (file uploads excepted) and a same-origin `Origin` / `Sec-Fetch-Site`, else 403 `bad_origin`.
A family the caller does not belong to is always 404 `not_found`; a role that is too low is 403 `forbidden`. No session: 401 `signed_out`. Bad input: 400 `invalid` with `field`. Too many tries: 429 `slow_down` with `Retry-After`.

`user` = `{id, email, name}`. `family` = `{id, name, role, members: count, people: count}`.

| Method, path | Body → answer |
|---|---|
| GET /api/me | → `{user, families: [family], config}`; signed out: `{user: null, families: [], config}` with 200. `config` = `{signups: 'open'\|'invite', mail: bool, maxFile: bytes}`. (`signups` is `open` while no account exists) |
| POST /api/signup | `{name, email, password, invite?}` → 201 `{user}` + cookie. 409 `email_taken`; 403 `signups_closed`; 400 `weak_password` (min 10 characters, max 200, not in a short list of common ones, not the email). `invite` only permits sign-up; it is accepted separately |
| POST /api/login | `{email, password}` → `{user}` + cookie; 401 `wrong_login` (same answer and timing for unknown emails) |
| POST /api/logout | → `{}` |
| PATCH /api/me | `{name?}` → `{user}` |
| POST /api/me/password | `{current, password}` → `{}` + new cookie; ends all other sessions. 403 `wrong_password` |
| POST /api/me/logout-others | → `{}` |
| DELETE /api/me | `{password}` → `{}`. 409 `still_creator` with `families: [names]` if the person is a creator |
| POST /api/forgot | `{email, lang}` → `{}` always (mails a link `/#reset-<token>` valid 1 hour); 501 `no_mail` without SMTP |
| POST /api/reset | `{token, password}` → `{user}` + cookie; ends all old sessions. 410 `expired` |
| POST /api/families | `{name}` → 201 `{family}`; the caller becomes creator |
| PATCH /api/families/:id | `{name}` → `{family}` (creator) |
| DELETE /api/families/:id | `{name}` must equal the family's name → `{}` (creator); removes files |
| GET /api/families/:id/state?since=REV | → `{rev, role, state}`; 204 if `since` equals the current rev AND `role` query parameter (if given) equals the current role. `state` as below |
| POST /api/families/:id/changes | `{base: rev, put: {people: {id: rec}, families: {}, items: {}}, del: {people: [ids], families: [], items: []}}` → `{rev}` (editor+). 409 `conflict` `{rev}` if `base` is not current. The resulting whole state must be valid or 400 `invalid`, and at most 50 000 records and 40 MB of text per family, or 413 `quota`. All or nothing |
| PUT /api/families/:id/files/:fileId | raw bytes, `Content-Type` = file's type, Content-Length required → 201 `{size}` (editor+). `fileId` = item id, or item id + `-thumb`. Streamed to a temp file, then renamed. 413 `too_large` / `quota` ; 409 `exists` if already there. Files not referenced by any item are swept 7 days after upload or removal, so Undo works (after 1 hour already if the family's quota is full) |
| GET, HEAD /api/families/:id/files/:fileId | the bytes; supports Range, ETag; `Cache-Control: private, max-age=31536000, immutable`; safe headers (see security) (`?download=NAME` → attachment) |
| GET /api/families/:id/members | → `{members: [{id, name, email, role, joined}], invites: [{id, role, note, created, expires, by}]}`. `email` and `invites` only for the creator (else email omitted and invites `[]`) |
| PATCH /api/families/:id/members/:userId | `{role: 'editor'\|'viewer'}` → `{}` (creator; not on self) |
| DELETE /api/families/:id/members/:userId | → `{}`; creator removes others; anyone but the creator may remove themself (leave). Creator on self: 409 `still_creator` |
| POST /api/families/:id/handover | `{userId, password}` → `{}`; that member becomes creator, the caller becomes editor. 403 `wrong_password` |
| POST /api/families/:id/invites | `{role: 'editor'\|'viewer', note?}` → 201 `{id, token, expires}`; single use, valid 14 days; the token is shown only once (hash stored). Link: `<origin>/#invite-<token>` |
| DELETE /api/families/:id/invites/:inviteId | → `{}` |
| POST /api/invites/look | `{token}` → `{family: name, by: creator's name, role, member: bool, familyId only if member}`; 410 `expired` (used, revoked, unknown or expired). Works signed out |
| POST /api/invites/accept | `{token}` → `{family}`; 410 `expired`; already a member: returns the family, keeps the role and does not use up the invitation |
| GET /healthz | → `ok` |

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

## Security rules
- Passwords: scrypt (N=2^17, r=8, p=1, 16-byte salt), async, at most 2 at a time and 100 waiting (then 429). Sessions, invitations and reset links: 32 random bytes, base64url, only their SHA-256 is stored. Sessions last 60 days, renewed on use; HttpOnly, SameSite=Lax, Path=/.
- Membership is read from the database on every request, so removing someone works at once.
- Login limits per address and per email+address; password checks (right or wrong) per address; sign-up, forgot, reset and invite look-up limited per address.
- Page headers: CSP `default-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`, nosniff, Referrer-Policy no-referrer, HSTS when https. Tokens in links sit after `#`, so they never reach server logs.
- Uploaded files may be hostile: they are served with `Content-Security-Policy: sandbox; default-src 'none'; style-src 'unsafe-inline'`, nosniff, `Cross-Origin-Resource-Policy: same-origin`; only raster images, svg, audio, video and pdf inline, everything else as `application/octet-stream` attachment.
- API answers are `Cache-Control: no-store`. Nothing about people or file names is logged.
