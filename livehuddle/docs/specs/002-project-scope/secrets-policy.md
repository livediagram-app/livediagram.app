# Secrets policy

**This repository is public.** Source code is visible to the world. Therefore:

> **No secret may ever live in source code.** No API keys, no tokens, no passwords, no OAuth client secrets, no signing keys, no service-account JSON.

This is non-negotiable. The same rule applies to README examples, test fixtures, comments, and commit history.

## Where secrets go

| Environment            | Mechanism                                                         |
| ---------------------- | ----------------------------------------------------------------- |
| Local development      | `.env.local` (gitignored) per app/worker                          |
| Cloudflare Workers     | `corepack pnpm keys install`, never in `wrangler.toml`            |
| Cloudflare Pages       | Project env vars in the Cloudflare dashboard                      |
| CI / Deploy            | The one repository secret, `CLOUDFLARE_API_TOKEN` (below)         |
| Client-side JS bundles | **Only** values prefixed `NEXT_PUBLIC_*` that are safe to publish |

### The deploy credential

The monorepo's root workflows hold one repository secret, **`CLOUDFLARE_API_TOKEN`**: a token for the liveworkspace
Cloudflare account ([Deployment](../016-platform/deployment.md#credentials-and-secrets), the liveworkspace root's
`docs/ci.md` "Deploys"). Every `wrangler.toml` pins the account id, which is an identifier, not a secret. A deploy
writes code and plain vars only; it never writes a Worker secret, so the ones below are set on each worker and
survive every deploy.

## Worker secrets in use today

Provisioned with `corepack pnpm keys install --env production` or `--env staging` (liveworkspace/docs/specs/001-platform-scope/service-keys.md: every service key generated and set on exactly its Workers, every third-party secret asked for once; [Staging environment](../016-platform/staging-environment.md): worker secrets are per-environment, so staging's copy of a value is never production's), or `.dev.vars` (local dev, gitignored), **never** `[vars]`, which is plain text in a public repo. Every one is optional: absent, its feature degrades rather than breaking, which is what keeps other deployments viable (see [03](open-source-and-business-model.md)).

| Secret                                          | Worker | Absent means                                                                                                                                                                                                                |
| ----------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ACCOUNTS_URL` / `API_RESOURCE`                 | api    | No identities at all: no sign-in and no guest tokens, so nobody can own a document on the server ([04](../014-identity/auth-and-guest-access.md))                                                                           |
| `ACCOUNTS_CLIENT_ID` / `ACCOUNTS_CLIENT_SECRET` | api    | Nobody can complete sign-in (`/api/auth/*` cannot swap a code or refresh a token)                                                                                                                                           |
| `TELEMETRY_KEY`                                 | api    | No server-side telemetry reaches the liveworkspace service ([Telemetry](../017-telemetry/telemetry.md))                                                                                                                     |
| `MEDIA_KEY`                                     | api    | Images are off: every `/api/images*` route answers 503 ([Images](../009-elements/images.md))                                                                                                                                |
| `DRIVE_KEY`                                     | api    | liveworkspace's Drive mirror cannot export canvases as files or import them ([drive.md](../../../../liveworkspace/docs/specs/005-drive/drive.md#the-apps))                                                                  |
| `DATA_EXPORT_KEY`                               | api    | liveworkspace's data export cannot read Spaces at all: Download All My Data names each Space under Not included ([data-export.md](../../../../liveworkspace/docs/specs/003-accounts/data-export.md))                        |
| `MIGRATION_KEY`                                 | api    | the one-time move from the old livehuddle.app cannot write this app's parts with its own key (the index's key still opens the migration door); set only while the move runs ([migration.md](../../../../docs/migration.md)) |

`TELEMETRY_KEY` is the only one that must hold the **same value on two workers** (and on the liveworkspace telemetry service, as `TELEMETRY_KEY_LIVEHUDDLE`). A mismatch is silent: the service simply drops the batch, so verify with `wrangler secret list` on each rather than assuming. `MEDIA_KEY` likewise matches the media service's `MEDIA_KEY_LIVEHUDDLE`; a mismatch there is loud, as every image route answers 503. Generate it with `openssl rand -hex 32`.

Non-secret configuration (`TELEMETRY_ENABLED`, `TELEMETRY_URL`, `MEDIA_URL`, `EMAIL_FROM`, `APP_BASE_URL`, `CONSENT_BASE_URL`) lives in `[vars]` in the relevant `wrangler.toml`, in the open, documented alongside each entry there and in the per-app `.env.example`. What only livehuddle.app runs with (`TELEMETRY_ENABLED`, its liveworkspace service URLs) is equally public but lives in the hosted profile, `apps/api/hosted-vars.json`, so it is not every fork's default ([Deployment](../016-platform/deployment.md) "Hosted profile"). `COMMUNITY_ENABLED` is non-secret configuration too, but unset by default: it is only set to switch the Community off ([Community](../025-community/community.md#turning-the-community-off)), as a `[vars]` entry, a dashboard variable or a secret, and is documented in `apps/api/.env.example`.

`ACCOUNTS_CLIENT_SECRET` is the only real secret of the four: the api sends it to the accounts Worker when it swaps a sign-in code or a refresh token. `ACCOUNTS_URL`, `API_RESOURCE` and the client id are not sensitive, but are set the same way so each environment sets its own. Access tokens are verified locally against the accounts Worker's public JWKS; the api holds no admin credential for it.

## What is "safe to publish" client-side

Some keys are designed to be public; they go in `NEXT_PUBLIC_*` vars and end up in the bundle:

- `NEXT_PUBLIC_TELEMETRY_ENABLED`: whether the editor sends anonymous usage events (a flag, not a key).
- Public URLs (`NEXT_PUBLIC_API_BASE`, etc.).

If a value's documentation calls it "public", "publishable", or "client", it's fine for client bundles.

## What must stay server-side

Never imported in client code, never bundled into the static export:

- Every secret in the table above.
- Storage access (always via a Worker; the browser never holds storage credentials).
- Any signing / encryption key.

Workers and server-only code read these from `env` bindings, not from `process.env`-style imports in shared code.

## `.env.example`

Each app or worker that needs env vars ships a `.env.example` documenting **which variables are required** with placeholder values:

```
# Required for production builds
NEXT_PUBLIC_API_BASE=
# (no secret keys here; those go in the Cloudflare dashboard)
```

`.env.local` is gitignored. `.env.example` is committed.

## If a secret leaks

1. **Rotate immediately** in the relevant provider (the accounts Worker's client secret, Cloudflare, etc.).
2. A leaked service key (one the Workers share): run the **Rotate service keys** action for its environment. A third-party secret: set the new value on the Worker that holds it (`wrangler secret put`, with `--env staging` for staging) and in `.self-host/secrets.<environment>.json`, so the next `corepack pnpm keys install` keeps it.
3. Force-push and `git filter-repo` are **not** sufficient: rotation comes first because Git history is forever public.
4. Open a tracking note in specs (or wherever incidents live, TBD) to document what leaked, when, and what was rotated.

## Tooling (to be added)

- Pre-commit hook scanning for likely secrets (`gitleaks` or similar), to be added when there are enough secrets in dev that scanning earns its keep.
- CI check that no `NEXT_PUBLIC_*`-bundled value matches a known secret-key prefix (e.g. `sk_`).
