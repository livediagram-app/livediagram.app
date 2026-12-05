# Deployment

liveplanner deploys from the liveworkspace monorepo's root `.github/` workflows to **Cloudflare Workers** in the
liveworkspace Cloudflare account, as every product and the platform do ([docs/ci.md](../../../../docs/ci.md)
"Deploys"). **Staging** follows `main` on its own; **production** is a manual gate that ships what staging runs.
This spec covers what is liveplanner's within that pipeline; [Staging environment](staging-environment.md) covers
what staging changes and why.

## Apps and their Cloudflare Workers

| App                       | Cloudflare Worker                      | Type                                                                                                                                                               |
| ------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/marketing`          | `liveplanner-marketing`                | Static assets only (Next.js `output: 'export'`).                                                                                                                   |
| `apps/editor`             | `liveplanner-editor`                   | Static assets plus a small path-rewrite worker.                                                                                                                    |
| `liveworkspace/apps/help` | `liveworkspace-help` (liveworkspace's) | The one help centre, this app's `liveplanner` scope; deploys with liveworkspace ([One help centre](../../../../liveworkspace/docs/specs/017-help/help-centre.md)). |
| `apps/api`                | `liveplanner-api`                      | Worker with one Durable Object class (`PlanRoom`); no D1 and no R2.                                                                                                |
| `apps/mcp`                | none                                   | Package (the MCP tools), run in process by liveworkspace's one MCP Worker, no Worker of its own ([MCP server](../015-api/mcp-server.md)).                          |
| `apps/router`             | `liveplanner-router`                   | Worker with service bindings to marketing, editor, api and help.                                                                                                   |

`apps/cli` is the npm CLI ([CLI](../015-api/cli.md)) and deploys nowhere. Its npm publishing and the MCP Registry
listing ([MCP server](../015-api/mcp-server.md) "Registry listing", by hand or the root `mcp-registry.yml` workflow
started by hand) are manual steps; no push publishes either. CI builds and packs
the CLI on every run that reaches it (`npm pack --dry-run`, [docs/ci.md](../../../../docs/ci.md)).

The marketing worker serves its `out/` folder. The editor worker serves `apps/editor/out/` through
`apps/editor/src/worker.ts`, which rewrites every `/project/<id>` request to the one statically built
`/project/placeholder/` page ([New project route](../007-editor/new-project-route.md)) and serves the share page. The
api worker holds the REST and WebSocket layer ([API](../015-api/api.md)). There is no MCP Worker of this app: the tools are a package that liveworkspace's one MCP Worker runs in process, reaching the api through its `LIVEPLANNER_API` service binding ([MCP server](../015-api/mcp-server.md)). `mcp.liveplanner.app` and `mcp-staging.liveplanner.app` are custom domains on that Worker, serving connections made before until their token ends. The router holds **no application logic**: its `MARKETING`, `EDITOR`,
`API` and `HELP` service bindings forward each request to its worker, and it forwards the platform's paths to
liveworkspace ([Router app](router-app.md)).

Telemetry, its dashboard, the status page, the Explorer, previews, Drive sync and the index are liveworkspace's
services and deploy with the platform ([liveworkspace/docs/specs/008-telemetry/telemetry.md](../../../../liveworkspace/docs/specs/008-telemetry/telemetry.md),
[liveworkspace/docs/specs/006-media/previews.md](../../../../liveworkspace/docs/specs/006-media/previews.md)).

Each app's `wrangler.toml` sits at the app root and is the source of truth for the worker's name, compatibility
date, `[assets]`, `[[services]]`, Durable Object bindings, the account it deploys to (`account_id`, the liveworkspace
account) and its public hostnames ([Custom domain](#custom-domain)). Secrets **never** go in `wrangler.toml`
([Secrets policy](../002-project-scope/secrets-policy.md)).

## Toolchain

- **Node:** 22 (Wrangler 4 requires 22 or later); the root `.github/actions/setup` pins it for every job.
- **pnpm:** `9.15.0`, the root `packageManager`, through `pnpm/action-setup`.
- **Wrangler:** `^4.148.0` in every app that deploys.
- **Asset size:** Workers Static Assets refuses any file over 25 MiB, and only at deploy. The editor's `build` ends
  with `asset-size-gate` (@liveworkspace/next-config), which fails the build on any file in `out/` over the limit, so CI catches it
  first.

## CI

The root `ci.yml` runs on every pull request and every push to `main`, and runs liveplanner's group only when a
change reaches it ([docs/ci.md](../../../../docs/ci.md) "Only what changed"). For the liveplanner group:

- **Checks**: lint and type check of the affected workspaces, and liveplanner's own `format:check`.
- **Tests**: every affected workspace's suite once. Those with `test:coverage` run that, so their per-file
  thresholds are enforced; the rest run `test`. Two at a time (`--concurrency=2`): each vitest fills the cores.
- **Editor unit tests i/3**: `@liveplanner/editor` under coverage, a third of its files per job
  (`vitest run --coverage --shard=i/3`) ([Coverage report](../003-system-architecture/testing.md#coverage-report)).
  The root planner (`ci-plan.mjs`) keeps the editor out of the Tests job, so each suite runs exactly once.
- **Build**: the affected workspaces' builds, the CLI's `npm pack --dry-run`, and `staging:check`.
- **CI**: one job that fails when any of the above failed. It is the check `main` requires.

No job needs another's output: only the seven apps have a `build` script, and no workspace depends on an app, so
checks and tests build nothing.

`staging:check` runs `wrangler deploy --dry-run --env staging` for the two workers that carry bindings (api,
router). Wrangler does not inherit bindings into a named environment, so a binding missing from an `[env.staging]`
block, or a `service =` that lost its `-staging` suffix and points the staging router at **production**, is neither
a type error nor a test failure. Without this step the first sign of either is a deploy.

The root `e2e.yml` runs liveplanner's smoke build and two smoke shards, and its signed-in specs through
`e2e-product.yml` when a change reaches the editor ([E2E smoke](../003-system-architecture/e2e-smoke.md)). Its sites audit runs on a plan of its own, when its marketing, the help centre or the Community changes (docs/ci.md "Workflows").
The canvas performance probe runs by hand, in no workflow
([Canvas performance](../008-canvas/canvas-performance.md)).

**Testing** runs via [Vitest](https://vitest.dev). Workspaces opt in by adding `"test": "vitest run"` to their
`package.json` scripts and `vitest` to their `devDependencies`; turbo picks the task up. Tests live next to the
source they cover as `*.test.ts` files.

### Runs on main cancel older ones

CI, E2E and CodeQL keep one run per branch. On a pull request a newer push cancels the older run, which would otherwise hold runners for a result nobody reads. On `main` a run that has started always finishes: a newer push waits behind it and a still newer one replaces the one waiting, so at most one runs and one waits, and a run on `main` completes however often merges land (cancelling the running one too, as `main` did for an hour on 2026-11-06, meant no run finished while merges came faster than a run takes, and staging never deployed). A run started by hand is never cancelled. So that the commits a replaced run skipped are still checked, a push to `main` is planned against the newest commit that workflow last passed on `main` (`.github/scripts/main-base.mjs`), not the commit just before it: each run takes in every commit since the last green one, and with none (a first run, or a force-push) everything runs.

A failure on `main` is therefore pinned on the commits since the last green one, not on a single commit. The [Coverage report](../003-system-architecture/testing.md#coverage-report) reads its base from the newest run on `main` that still holds each coverage artifact, so a cancelled run leaves it a slightly older base, never none. The staging deploy deploys the newest commit on `main` whose CI passed, whichever run that is ([Staging environment](staging-environment.md)).

Until 2026-11-06 every commit on `main` ran to the end in a group of its own. On the free plan's 20 concurrent jobs, a burst of merges then queued ahead of open pull requests: jobs waited a median 16 minutes for a runner (p90 37) on 2026-11-05 and 06, against 3 to 4 minutes of work.

## Deploy

`deploy.yml` (**Deploy (reusable)**) deploys one environment. Two callers run it:

- `deploy-staging.yml`, a `workflow_run` after CI passes for a push to `main`, deploys that commit to every
  Worker's `[env.staging]`.
- `deploy-production.yml` (**Deploy Production**, `workflow_dispatch`) ships exactly what staging runs (its
  deploy record) by default; a `ref` ships another commit.

**Only what changed.** Each environment remembers the commit it last deployed in full as a GitHub
deployment to its environment with the task `record` ([docs/ci.md](../../../../docs/ci.md) "Deploys"). A deploy asks Turborepo which workspaces changed since then, with
everything depending on them (`ci-plan.mjs`, `PLAN_MODE=deploy`), and builds and deploys the Workers among them.
**all** redeploys every Worker (a first deploy, or a rollback).

**Order.** Three tiers, each waiting for the one before, and a failing tier stops the ones after it:

1. **Services and apis**: `liveplanner-api`. There is no migration step: the api has no D1, and each plan's
   object brings its own SQLite schema up to date on first use (`plan-schema.ts`).
2. **Sites**: `liveplanner-marketing` and `liveplanner-editor`, so
   a new editor never calls an api that lacks its routes.
3. **Routers**: `liveplanner-router`, whose service bindings target the workers above.

`deploy-group.mjs` deploys each Worker, run by `deploy-group.yml` for each group of Workers (the api with the other
services and apis, liveplanner's sites and MCP in a job of their own, the router with the other routers, each Worker
after the one before; [docs/ci.md](../../../../docs/ci.md) "Deploys"): its build when it serves static assets, then `pnpm exec wrangler deploy`, with `--env staging` on
staging. A save that fails while old and new versions briefly serve side by side is retried on its own
([Per-tab storage](../006-project/per-tab-storage.md#retrying-a-failed-save)). A plan's schema only moves forward (a
later change adds a step to `plan-schema.ts`, never edits one), so a problem is fixed forward.

## Hosted profile

Some configuration is what **liveplanner.app** runs with, not what the software defaults to. Committed `[vars]`
would make it every environment's default (local development, previews); a value set only in the Cloudflare
dashboard would be wiped by the next `wrangler deploy`, which replaces a worker's plain vars with exactly the ones it
declares. So it has a seam of its own: the **hosted profile**.

- **What it holds.** `apps/api/hosted-vars.json`: `TELEMETRY_ENABLED = "true"`
  ([Telemetry](../017-telemetry/telemetry.md)), and per environment, under `environments.production` and
  `environments.staging`, `APP_BASE_URL` (the canonical public origin email and share links are built from,
  `https://www.liveplanner.app` in production, never the apex that redirects to it) and `TELEMETRY_URL`
  (liveworkspace's telemetry endpoint). An empty per-environment value is unset there.
- **Who gets it.** The deploy plan marks a Worker `hosted` when its app has `scripts/hosted-vars.mjs`, which only
  the api has; each liveplanner site's build reads the same file for its frontend mirror.
- **How it is applied.** On every deploy: a site's build exports the frontend mirror
  (`node scripts/hosted-vars.mjs build-env`, `NEXT_PUBLIC_TELEMETRY_ENABLED` among it) with its build id
  (`NEXT_PUBLIC_BUILD_ID`), and on staging the staging MCP origin (`NEXT_PUBLIC_MCP_ORIGIN`). The api deploy passes
  each var as `wrangler deploy --var NAME:VALUE` (`node scripts/hosted-vars.mjs flags`) plus `BUILD_ID`. Every
  command takes the environment as `--env staging` (none is production), so a deploy only ever applies its own
  environment's entries.
- **How it is checked.** After the api deploy, `node scripts/hosted-vars.mjs verify` reads the plain vars off every
  version serving traffic and fails the run on any hosted var that is missing or different, or that its environment
  leaves unset but the worker still holds. In CI, `apps/api/src/hosted-vars.test.ts` fails when the profile stops
  turning telemetry on, names a var the worker does not read, or when `wrangler.toml` commits a hosted-only var as a
  default.

## Credentials and secrets

The only credential the workflows hold is the repository secret **`CLOUDFLARE_API_TOKEN`**, a token for the
liveworkspace account with Workers Scripts and D1 edit rights ([docs/ci.md](../../../../docs/ci.md) "Deploys"). Every
`wrangler.toml` pins the account, so no account id is passed.

A deploy writes code and plain vars only. Each Worker's secrets (the accounts client values, `INDEX_KEY`,
`MEDIA_KEY`, `TELEMETRY_KEY`, `GUEST_ID_HMAC_SECRET` and the rest) are set on it by `corepack pnpm keys install` (with
`--env staging` for staging; service keys generated, third-party ones asked for once, liveworkspace/docs/specs/001-platform-scope/service-keys.md) and survive every deploy. [Secrets policy](../002-project-scope/secrets-policy.md) holds
the full table. Email needs no secret: its `send_email` binding is the credential
([liveworkspace/docs/specs/003-accounts/email.md](../../../../liveworkspace/docs/specs/003-accounts/email.md)).

## Custom domain

Production lives at **`https://www.liveplanner.app`**. Only two workers have a hostname, and each declares its own in
its `wrangler.toml` as a Workers custom domain (`routes` with `custom_domain = true`):

| Worker                       | Hostnames                                |
| ---------------------------- | ---------------------------------------- |
| `liveplanner-router`         | `liveplanner.app`, `www.liveplanner.app` |
| `liveplanner-router-staging` | `staging.liveplanner.app`                |

`wrangler deploy` attaches each one, and Cloudflare creates its DNS record and certificate, so no hostname is a
dashboard step. `www.liveplanner.app` is attached because it is the canonical origin links are built from
(`APP_BASE_URL`). The other workers have no hostname: they are reached only over the router's
service bindings. From the router ([Router app](router-app.md)):

- `/api/*` goes to the api worker (REST and WebSocket), except the platform's `/api/index/*`, Drive and previews
  paths, which go to liveworkspace.
- `/live/*` is the editor's `_next` assets (prefix stripped); the editor's page routes (`/project`, `/new`,
  `/form`, ...) are forwarded as they are.
- `/help/*` goes to the help centre (prefix stripped); `/telemetry` redirects to liveworkspace's dashboard.
- Everything else goes to marketing.

No worker has a `*.workers.dev` address or preview URLs: every `wrangler.toml` sets `workers_dev = false` and `preview_urls = false` at the top level and in each `[env.*]`, so nothing reaches a worker around the zone's WAF and rate-limit rules.

A deployment of your own must also set two origins, or its links lead to liveplanner.app: the one MCP's
`LIVEPLANNER_BASE_URL` (a var on `liveworkspace-mcp`: the editor origin that hosts every tool's links, [MCP server §4.13](../015-api/mcp-server.md#413-worker-configuration)) and the api's
`APP_BASE_URL` (the origin every email link points at, [Transactional email](../014-identity/transactional-email.md)).
Local dev sets both to `http://localhost:3200` in the api's dev script and the one MCP's (`wrangler dev --var`), so a local run never
links to production.

## Rollback

A rollback is **Deploy Production** with an older `ref`: a commit older than production's own redeploys every
Worker, as **all** does.
