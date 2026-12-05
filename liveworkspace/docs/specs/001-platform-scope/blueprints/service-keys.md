# Service keys: blueprint

Derived from [service-keys.md](../service-keys.md). The spec decides; this file only adds engineering precision.
Paths are relative to the repository root.

## Files

| File                                             | What it is                                                                                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/scripts/service-keys-manifest.mjs`      | `WORKERS` (id to folder), `SECRETS` (every Worker secret, its holders, kind, format, rotation), `PLAIN` (names that are never secrets) |
| `.github/scripts/service-keys-wrangler.mjs`      | Runs wrangler: `secret list`, `secret bulk` with the JSON on stdin, retries, scrubbing, masking                                        |
| `.github/scripts/service-keys.mjs`               | The command: `check`, `install`, `top-up`, `rotate`; the generators and the three phases                                               |
| `.github/scripts/service-keys-manifest.test.mjs` | The manifest against every Worker's `Env`, `.dev.vars.example`, wrangler vars and wrapper                                              |
| `.github/scripts/service-keys.test.mjs`          | Install, top-up and check with a fake wrangler (in process, and a real child process for the leak test)                                |
| `.github/scripts/service-keys-fake.mjs`          | The tests' fake wrangler: `secret list` and `secret bulk` over an in-memory account                                                    |
| `.github/scripts/service-keys-rotate.test.mjs`   | Every phase, after every single Worker update: no sender's key refused; a stop names its pairs                                         |
| `.github/workflows/rotate-service-keys.yml`      | The Rotate service keys action                                                                                                         |
| `packages/api-kit/src/service-keys.ts`           | `serviceKeys`, `matchesServiceKey`, `timingSafeEqual`, `withServiceKeys`, `serviceKeysHandler`, `serviceKeysObject`                    |

The root `package.json` runs the command as `corepack pnpm keys <command> --env <staging|production>`.

## The manifest's shape

```js
{ id: 'index-livediagram', kind: 'internal', format: 'hex', rotate: true,
  holders: [
    { worker: 'livediagram-api', name: 'INDEX_KEY', sends: true, receives: true },
    { worker: 'index', name: 'INDEX_KEY_LIVEDIAGRAM', sends: true, receives: true },
  ] }
```

`kind` is `internal`, `pasted` or `manual`. `format` (internal only) is `hex` (32 random bytes as hex, the default),
`base64` (32 random bytes, `WEBHOOK_KEY`, `DRIVE_TOKEN_KEY`), `versioned` (`1:` and hex, accounts' `AI_KEY_SECRET`),
`grant-jwk` (a private P-256 JWK with a `kid`, `GRANT_SIGNING_KEY`) or `vapid` (one generated pair for the two
holders `VAPID_PUBLIC_KEY`, the raw public point as base64url, and `VAPID_PRIVATE_KEY`, its `d`). A secret that
doesn't rotate carries `keep`, the reason the action prints.

## Commands

- `check`: lists every Worker's names (up to 6 wrangler processes at once) and prints, per Worker, the internal and
  pasted secrets it lacks and every internal secret only some holders have. Changes nothing; exits 1 when an
  internal secret is missing.
- `top-up` (each deploy's plan job, and by hand): `check`, then one `secret bulk` per Worker with the internal
  secrets no holder has. `--planned <json>` (the plan's `deploys<tier>` entries): a Worker wrangler can't find is
  given secrets only when it is in the plan; otherwise its secrets are skipped and named. Nothing planned: nothing
  runs.
- `install`: `top-up` for every Worker, then the pasted secrets from `.self-host/secrets.<environment>.json`, asking
  (input hidden) for each one the file lacks. `--reask` asks again for those skipped.
- `rotate`: the three phases over every `internal` secret with `rotate: true`.

Wrangler is `$WRANGLER` (a path), else the repository's own `node_modules/wrangler`, run with
`--config <worker>/wrangler.toml` and `--env staging` for staging. The checkout is `$SERVICE_KEYS_ROOT` when set
(deploy.yml runs the script from outside it), else the script's own repository. A Worker that doesn't exist answers `secret list`
with "not found", read as no secrets. Each `secret bulk` is retried twice (10 s, then 30 s; `SERVICE_KEYS_RETRY_MS`
overrides it for tests).

## The phases

For each rotatable secret `s` with its new value `v`:

| Phase | Worker update                                                                                                   |
| ----- | --------------------------------------------------------------------------------------------------------------- |
| 1     | each holder that receives: `<name>_NEXT = v`                                                                    |
| 2     | each holder that only sends: `<name> = v`; each holder that sends and receives: `SERVICE_KEYS_SEND_NEXT = true` |
| 3     | each holder that receives: `<name> = v`, `<name>_NEXT` deleted; `SERVICE_KEYS_SEND_NEXT` deleted where set      |

One `secret bulk` per Worker per phase holds every secret's change for that Worker. Before phase 1 the run lists
every Worker and warns about any `_NEXT` or `SERVICE_KEYS_SEND_NEXT` left by a stopped run. When a Worker's update
fails after its retries, the run stops, names the phase, the Worker and the secrets whose pairs are mid-rotation,
and exits 1.

## The Workers' side

- **Receivers** check `matchesServiceKey(sent, serviceKeys(env, NAME))`: `serviceKeys` reads `NAME` and
  `NAME_NEXT`, trimmed, empties dropped; `matchesServiceKey` compares the sent value with each in constant time
  (both hashed with SHA-256, every one compared, no early exit) and is false with no keys or nothing sent.
- **Senders** read their key from env as before. Each Worker with a secret it both sends and receives exports
  `serviceKeysHandler(worker)` as its default and wraps each Durable Object class with `serviceKeysObject`, so the
  handlers and the objects get `withServiceKeys(env)`: with `SERVICE_KEYS_SEND_NEXT` other than `true` it is `env`
  itself; with it, a proxy that answers `NAME` with `NAME_NEXT` and `NAME_NEXT` with `NAME` wherever `NAME_NEXT` is
  set. Those Workers: the six apps' apis, accounts, community, export, index, media and subscription.
- `openRoomTicket` (`packages/index-app/src/room-ticket.ts`) unseals under `INDEX_KEY`, then `INDEX_KEY_NEXT`.

## Deploy

`deploy.yml`'s plan job, after the plan: when any Worker is planned, it installs wrangler at the root
`package.json`'s version into the runner's temp folder and runs `node <workflow scripts>/service-keys.mjs top-up
--env <environment> --planned <the plan's entries>` with `CLOUDFLARE_API_TOKEN` and `SERVICE_KEYS_ROOT` set to the
checkout. A failure fails the plan, so no tier
deploys. The plan job's limit is 10 minutes.

## Testing

- `service-keys-manifest.test.mjs`: every name in a Worker's `src/env.ts` or `src/types.ts` `Env`, its
  `.dev.vars.example`, the routers' `RouterEnv` (`packages/sites/src/app-router.ts`) and the one MCP's
  `<APP>_TELEMETRY_KEY` per app binding, that is not a wrangler `[vars]` key, a `hosted-vars.json` key or in
  `PLAIN`, is a manifest secret on that Worker, and the other way round; every holder's Worker exists; every
  Worker with a send-and-receive secret uses the wrapper in its entry and every Durable Object it exports.
- `service-keys.test.mjs`: install generates each internal secret once and sets it on exactly its holders; top-up
  leaves present secrets alone, fills a missing pair, skips an unplanned missing Worker, names a partial pair; the
  pasted file is written 0600 and read back; nothing a fake wrangler process receives on stdin appears in output
  other than `::add-mask::` commands.
- `service-keys-rotate.test.mjs`: with every holder starting on one value, after each single Worker update of each
  phase, every sender's key (its env through the wrapper's rule) is one each receiver accepts; a stop in phase 2
  names its pairs; the skipped list names every excluded secret with its reason.
- `packages/api-kit/src/service-keys.test.ts`: `matchesServiceKey` with both keys, either alone, and neither;
  `withServiceKeys` with the flag off, on, and on without `_NEXT`; the handler and object wrappers.
