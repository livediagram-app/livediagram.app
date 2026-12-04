# liveworkspace

The platform every liveworkspace app stands on: one account, one Explorer, and the services every app
shares, all on liveworkspace.app. The apps (livediagram, liveplanner, livedocuments, livedesign) keep only
thin, app-specific doors onto them.

**Specs first.** What the platform is and how it works lives in [docs/specs](docs/specs/README.md), one
category per service, each with blueprints that hold the implementation detail. A platform change updates the
spec first, then its blueprint, then the code ([AGENTS.md](AGENTS.md)).

```
apps/site              www.liveworkspace.app: every page, the Explorer, Settings, the telemetry dashboard, status (a Next static export)
apps/help              /help on www.liveworkspace.app and every app's address: the one help centre (six static builds, one Worker)
apps/accounts          /api/auth and /api/account: sign-in, sessions, teams, API tokens, guests, settings, profiles, email
apps/index             /api/index: the One Explorer's index (items, folders, sharing, Inbox, a 30-day event log, Trash, grants)
apps/drive             /api/drive: the Google Drive mirror, for every app
apps/media             /api/media and /api/previews: every app's images, and its previews and share cards
apps/community         /api/community: every app's Community listings
apps/subscription      /api/subscription: tiers, entitlements, meters and billing, off unless PRO_ENABLED is on
apps/telemetry         /api/telemetry: every app's anonymous events
apps/status            /api/status: hourly checks of every service, 90 days kept
apps/cli               the one CLI, `liveworkspace` on npm: every app's commands in one package (never deployed; Deploy Production publishes it)
apps/mcp               mcp.liveworkspace.app: the one MCP server: runs every app's MCP package in process (unlisted while it is tried)
apps/redirect          the bare liveworkspace.app: a page load's one 301 to www. (docs/specs/010-site/site.md)
apps/migrate           the one-off move from the historical livediagram.app, run from a laptop, never deployed
packages/status        @liveworkspace/status: the one list of services and how an answer is judged
docs/specs             the specs and blueprints
plans                  plans for work in progress
```

The services' contracts and clients that apps import are in the root `packages/` (`@liveworkspace/auth-client`,
`index-client`, `index-app`, `explorer`, `drive`, `media`, `community`, `subscription`, `telemetry`, `settings`, `sites` and the
rest; [docs/structure.md](../docs/structure.md) at the repository root lists them).

Every service is a Worker on a path route of liveworkspace.app (and `staging.liveworkspace.app`), on the
liveworkspace Cloudflare account, so the pages call them on their own origin. Each app's router forwards the
shared paths (`/explorer`, `/api/index`, `/api/previews`, `/api/workspace/…`) on its own address. CI deploys every
Worker ([docs/ci.md](../docs/ci.md#deploys) at the repository root).

## Local development

```sh
corepack pnpm install
corepack pnpm dev:workspace           # http://localhost:3000/sign-in
```

A fresh checkout needs nothing more. Each service's `dev` script copies its `.dev.vars.example` to `.dev.vars` when
there is none (never over one) and applies its local migrations, and the accounts Worker's writes every app's fixed
local OAuth client into its local database, so an app started beside it (`corepack pnpm dev:design`, ...) signs in and
makes guests with no registration step ([docs/specs/003-accounts/sign-in.md](docs/specs/003-accounts/sign-in.md#local-clients)).

`dev:workspace` runs the site on 3000 with its eight services behind it: accounts (8787), telemetry (8790),
Community (8791), media (8792), the index (8793), subscriptions (8794), status (3010) and Drive (3011). The site's dev server forwards
each service's paths to it (`apps/site/next.config.ts`), so the pages and the APIs share one origin, as on
liveworkspace.app. That origin, `http://localhost:3000`, is the accounts Worker's `BASE_URL` and the issuer apps
check locally.

Each service with a D1 database applies its local migrations as its `dev` script starts, so a local database built
before a migration was added catches up on its own (a database behind on accounts' `0018_livehuddle.sql` refused to
register livehuddle's client). Outside `dev`, run `corepack pnpm db:migrate:local` in the service's folder. If a local database is past repair, remove the local D1 state
(`rm -rf .wrangler/local-workers/state/v3/d1` here, with `dev:workspace` stopped) and start again, which drops every
service's local rows: the eight run in one process and keep one state folder, which each service's
`.wrangler/state` links to ([packages/local-workers](../docs/structure.md)).

Locally, emails aren't sent. Each code email is printed in the accounts Worker's output. Turnstile
uses Cloudflare's always-pass test keys.

To run the whole sign-in flow (register a client, request and enter a code, swap it, verify, sign in again
without a code, refresh, start a Google sign-in, close an account) through the site's origin, with
the site's dev server running and the accounts Worker's output in a file:

```sh
corepack pnpm dev > dev.log 2>&1 &   # in apps/accounts
DEV_LOG=dev.log corepack pnpm e2e:local
```

Other checks, from the repo root: `corepack pnpm test`, `corepack pnpm typecheck`, `corepack pnpm lint`.

## Adding an app

Register its OAuth client and add its API resource
([docs/specs/003-accounts/sign-in.md](docs/specs/003-accounts/sign-in.md#registering-an-app)), then wire it to
every service ([docs/specs/002-architecture/integrating-an-app.md](docs/specs/002-architecture/integrating-an-app.md)).
