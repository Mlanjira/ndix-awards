# Ndirande Awards

Celebrate Ndirande. Vote for your favourites. A community awards ballot built with TanStack Start,
React, Tailwind CSS and Appwrite. People sign in with **Facebook**, pick one nominee per category
(and can change their mind until voting closes), and see live results once they have voted.

## Quick start

```sh
npm install
cp .env.example .env     # then fill it in
npm run dev              # http://localhost:8080
```

**New here? Follow [`SETUP.md`](SETUP.md).** It walks through everything in order: the Appwrite
project, the Facebook app, the API key, the database tables, your first sign-in, making yourself
admin, and going live.

## How it works

- **Sign-in:** Facebook only (no passwords, no email codes). Our own server talks to Facebook, so
  people **without an email on Facebook can still sign in**: the Facebook account ID identifies
  them, and their name, photo and email (if shared) are saved in a `profiles` table. The server
  then hands the browser a one-time token that `/auth/callback` trades for an Appwrite session.
- **Voting:** one vote per person per category, changeable until voting closes. The server checks
  who you are, that voting is open, and that the nominee belongs to the category. A unique database
  index (`userId` + `categoryId`) backs that up.
- **Results:** vote counts are only sent to someone who has voted in that category (admins can
  always see them). That rule lives on the server, not just in the browser.
- **Admin (`/admin`):** accounts with the `admin` label in Appwrite can add, edit and delete
  categories and nominees, see results, and set the voting deadline. Every admin action is
  re-checked on the server.
- **Secrets:** the Appwrite API key and the Facebook App secret only ever live on the server (`FACEBOOK_APP_SECRET` is read only in `src/lib/server/facebook.server.ts`).
  `vite.config.ts` blocks anything under `src/lib/server/` from the browser bundle.

## Scripts

- `dev` — Vite dev server (port 8080)
- `build` — production build (Node server in `.output/`, or the Vercel preset on Vercel)
- `preview` — preview the production build
- `lint` — ESLint
- `format` — Prettier
- `test` — Vitest (no Appwrite project needed)
- `schema:push` / `schema:pull` — send / fetch the database tables with the Appwrite CLI

## Project layout

```
src/
  components/
    awards/        header, footer, ballot progress, guard screens
    ui/            only the shadcn components in use (button, input, label, textarea, dialog, alert-dialog)
  lib/
    awards.ts, ballot.ts, voting.ts    shared types and plain logic (all unit-tested)
    appwrite.ts, session.ts            browser client, start/finish sign-in
    use-account-guard.ts, roles.ts     "must be signed in", admin label
    awards.functions.ts                server functions for voters
    admin.functions.ts                 server functions for admins
    server/                            Appwrite admin client, database helpers, Facebook sign-in (server only)
  routes/          /, /vote/$categoryId, /login, /admin, and the sign-in hops:
                   /auth/facebook, /auth/facebook/callback (server routes), /auth/callback, /auth/failed
appwrite/          tables.json (the database schema) and tables-db.json
```

## Editing the look

Colours, fonts and layout live in `src/styles.css`. Need another shadcn component later?
`npx shadcn@latest add <name>` — `components.json` is kept for that.
