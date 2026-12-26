# Family archive

A private place for a family's photos, videos, documents and stories, arranged around an editable family tree. In English and German.

- Each family has one **creator**, who invites relatives by link or username as **editors** (can add and change) or **viewers** (can look), and can make members **admins**, who help to manage the others.
- Anyone can create an account, start a family, or ask to join one. The family's creator or an admin decides.
- Every person has a page with their life story, education, career, photos, videos and documents.
- One account can belong to several families. A family starts empty.

This repository holds only the program. Names, photos and accounts are stored in a private Supabase project and never here.

## How it runs, free of charge
The page in `public/` is hosted by GitHub Pages. Accounts, permissions and data are handled by one Supabase Edge Function with a private database and file store. [docs/architecture.md](docs/architecture.md) explains the design, the API and the security rules.

Limits of the free plan: 1 GB for all files together and 50 MB per file, no automatic backups, and a project that nobody uses for a week is paused until its owner resumes it at supabase.com. Use "Save a backup" in the menu from time to time.

## Setting it up
1. Create a Supabase project and run the files in `supabase/migrations/` in it, in order.
2. Deploy `supabase/functions/api` as the function `api` with JWT verification off (it checks its own sessions).
3. If the page is not at `https://mxxaxx.github.io`, set the function's secret `ALLOWED_ORIGINS` to its origin.
4. Put the function's address into `public/js/config.js`.
5. In this repository's settings, choose **Pages > Source: GitHub Actions**, then push.
6. Create the first account. It owns the site; see "The first account" in the architecture notes.

## Working on it
Needs Node 22 and Postgres 16 (`PG_BIN` if it is not in `/usr/lib/postgresql/16/bin`).

    npm ci
    npm test                 # API
    npm run test:browser     # the page in Chromium; first: npx playwright install chromium
    node test/stack.js       # everything on your computer, with a stand-in for Supabase

Fonts (SIL Open Font License) and PDF.js (Apache 2.0) are included in `public/vendor/` with their licences.
