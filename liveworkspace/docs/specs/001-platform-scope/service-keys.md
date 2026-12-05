# Service keys

Every call from one Worker to another on a server-to-server route carries a shared key, held on both ends: an app's
api calls the index with its `INDEX_KEY`, which the index holds as `INDEX_KEY_<APP>`, and the index calls the app's
`/api/internal/*` doors with the same value. The keys are the whole check on those routes (an app's
`/api/internal/items/:id/export` answers any item to a valid key, and the index acts as whatever `X-Index-Person`
names), so each Worker holds only the keys it uses, under the names it has today. A deployment has about 57 such
values in 114 slots per environment.

Nobody copies them by hand. One manifest in code names every secret, the install command and every deploy generate
the keys that are missing and set each on exactly the Workers that use it, and an action rotates them with no
downtime. Internal key values live only on the Workers: nothing writes them to a file, a log or an artifact, and
nothing reads them back.

## The manifest

`.github/scripts/service-keys-manifest.mjs` lists every Worker secret, each with:

- **Its holders:** the Workers that hold it and the name each holds it under, and on each whether that Worker
  **sends** it (puts it on its calls), **receives** it (checks it on calls in), or both.
- **Its kind:**
  - **internal**: a value only the Workers know, generated in process (a key two or more Workers share, or a
    Worker's own signing or sealing secret);
  - **pasted**: a value from outside (a Google, Stripe, Turnstile, GitHub or Cloudflare Realtime credential, the
    accounts client an app was registered as, the operator's admin token), typed in once at install;
  - **manual**: set by hand for a one-off and never asked for (the old site's migration keys, and the AI key
    secret's previous value while its own rotation runs).
- **Whether it rotates,** and when it doesn't, why.

A test fails when a Worker's code (its `Env`) or its `.dev.vars.example` names a secret the manifest lacks, when the
manifest names a secret its Worker never mentions, and when a Worker that both sends and receives a key doesn't pass
its env through the rotation's wrapper (below).

## Install

`corepack pnpm keys install --env <staging|production>` (with `wrangler login`, or `CLOUDFLARE_API_TOKEN` set):

1. Lists each Worker's secret names (`wrangler secret list`).
2. Generates every internal secret no holder has yet, in process, and sets it on exactly its holders.
3. Asks once for each pasted secret, and keeps the answers in `.self-host/secrets.<environment>.json` (gitignored,
   readable by its owner alone), so a later install sets them again without asking. Enter skips one; skipped
   ones are remembered as skipped. `--reask` asks again.
4. Sets each Worker's values in one `wrangler secret bulk`, the values piped on stdin.

A Worker not yet deployed gets a placeholder from wrangler, which its first deploy replaces. An internal secret some
holders have and others lack is left as it is and named, since its value can't be read back: the Rotate action
gives every holder a fresh one. `corepack pnpm keys check --env <environment>` reports what is missing without
changing anything.

## Every deploy

Each deploy's plan job tops up the keys before the first tier goes live (docs/ci.md "Deploys", "Service keys"): it
lists every holder's secret names, and generates and sets any internal secret no holder has, on every holder. A new
app or service gets its keys in the deploy that ships it. A secret every holder already has is never touched, so
upstream production keeps its keys until a rotation is run. A holder that doesn't exist yet gets the secret only
when this deploy ships it; otherwise its secrets wait for the deploy that does. Pasted secrets are never set by a
deploy.

## Rotation

The **Rotate service keys** action (`rotate-service-keys.yml`, by hand with the environment as its input; a monthly
schedule is written out in the workflow and off) rotates every rotatable key in three phases, each one secrets
update per Worker, with no step needing the old value:

1. **Receivers learn the new key.** Each Worker that receives a key gets the new value as `<KEY>_NEXT`. A receiver
   accepts `<KEY>` or `<KEY>_NEXT`, compared in constant time.
2. **Senders switch.** A Worker that only sends a key gets the new value as `<KEY>`. A Worker that both sends and
   receives it gets `SERVICE_KEYS_SEND_NEXT=true`: its env then reads `<KEY>` as the new value and `<KEY>_NEXT` as
   the old, so it sends the new key while it still accepts the old one from a peer that hasn't switched.
3. **Promote.** Each receiver gets the new value as `<KEY>`, and loses `<KEY>_NEXT` and `SERVICE_KEYS_SEND_NEXT`.

At every step every sender's key is one its receivers accept. A secrets update deploys a new version of the Worker,
which restarts its Durable Objects: an app's live editing sessions reconnect up to three times per rotation, so
rotations run off-peak. Each Worker's update is retried twice inside the run, so a run rarely stops. A run that
stops anyway leaves everything working: until phase 3 every receiver still accepts the old key and `_NEXT`, and
phase 3 starts only once every sender has switched. A re-run after a stop in phase 2 or 3 replaces `_NEXT` while
some senders hold the earlier new value, so those pairs answer 401 until the re-run's phase 2 reaches them: the
failed run names them, and a run that finds `_NEXT` or `SERVICE_KEYS_SEND_NEXT` left on a Worker says so before
it starts. The run's summary lists each phase's Workers (names only) and every key it skipped.

A room ticket is sealed under the app's `INDEX_KEY`; the app opens one sealed under `<KEY>` or `<KEY>_NEXT`, so a
ticket outlives a rotation.

**Not rotated** (listed as skipped): pasted and manual secrets; `BETTER_AUTH_SECRET` (signs every session: rotating
signs everyone out); the VAPID keys (every phone's push subscription is bound to the public key);
`AI_KEY_SECRET` (accounts' and liveknowledge's: every stored AI key is sealed under it; accounts' has its own
rotation, [ai-keys.md](../003-accounts/ai-keys.md#rotating-the-master-secret)); `DRIVE_TOKEN_KEY` (seals every stored
Drive refresh token); `WEBHOOK_KEY` (seals every webhook's URL and signing secret); `GRANT_SIGNING_KEY` (signs
every outstanding grant); the accounts client secrets (registered in the accounts database).

## Secrets never shown

Values are generated in process (Node's `crypto`: random bytes, P-256 key pairs), piped to wrangler on stdin, and
masked in GitHub Actions (`::add-mask::`) before any step could print them. Wrangler's output is passed through only
after every known value is scrubbed from it. A test with a fake wrangler runs install, a top-up and a rotation and
fails if any value appears in their output.
