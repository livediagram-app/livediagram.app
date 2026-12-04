# API tokens: blueprint

Derived from [accounts.md "API tokens"](../accounts.md#api-tokens) and ["Expiry warnings"](../accounts.md#expiry-warnings).
The spec decides; this file only adds engineering precision, read from the code. Defaults are cited as `ACCn`. Paths
are relative to the repository root.

Scope, by file:

| File                                                   | Role                                                                                    |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `liveworkspace/apps/accounts/src/tokens.ts`            | Mint, list, revoke, verify, revoke by secret, live ids                                  |
| `liveworkspace/apps/accounts/src/token-expiry.ts`      | The week-ahead email                                                                    |
| `liveworkspace/apps/accounts/src/bench-accounts.ts`    | `POST /api/auth/internal/bench-accounts` (development)                                  |
| `liveworkspace/apps/accounts/src/workbench/revoke.ts`  | `endTokenWorkbench`: a revoked token's pairings end                                     |
| `liveworkspace/apps/accounts/src/assistant-revoked.ts` | `tellAssistantRevoked`: a revoked AI tool's signal to the index (Work Tracker 1294)     |
| `packages/auth-client/src/account.ts`                  | Each app's side: `verifyApiToken` (cached 60 s valid, 10 s invalid), mint, revoke, live |

## Domain and naming

| Term      | Identifier                                    | Meaning                                                         |
| --------- | --------------------------------------------- | --------------------------------------------------------------- |
| Secret    | `lwt_` + 32 random bytes base64url (47 chars) | Shown once                                                      |
| Legacy    | `lvd_…`                                       | Copied from the old livediagram.app; verifies and revokes alike |
| Hash      | SHA-256 hex of the whole secret               | The only stored form (`tokenHash`, unique)                      |
| Lifetime  | six calendar months from `createdAt` (UTC)    | The only one; 31 August ends on the last day of February        |
| Read-only | `readOnly` 0/1                                | The app caps what the token may do                              |

A secret passes `isApiTokenFormat` when it has either prefix and more than 24 characters.

## Behaviour and state

### The routes

| Route                                                                 | Door                                              | Effect                                                                                                                             |
| --------------------------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/account/tokens`                                             | session or account bearer (`tokenRoutes`)         | `{ tokens }`: live (not revoked, not expired), newest first                                                                        |
| `POST /api/account/tokens { name?, readOnly? }`                       | session or account bearer (`tokenRoutes`)         | name trimmed to 80, default `API token`; `409 token_limit_reached` at 20 live; `201 { …ApiToken, secret }`; `Token·Created·Manual` |
| `DELETE /api/account/tokens/:id`                                      | session or account bearer (`tokenRoutes`)         | `404`; revoked; its workbench pairings end; `{ id }`; `Token·Removed`                                                              |
| `POST /api/account/internal/tokens/verify { token }`                  | client                                            | `{ tokenId, userId, name, email, readOnly, expiresAt, teams }` or `404 invalid_token`                                              |
| `POST /api/account/internal/tokens { accessToken, name?, readOnly? }` | client                                            | for the person the access token names (introspected, minted for this client): default name `MCP client`; `201` or `409`            |
| `POST /api/account/internal/tokens/revoke { token }`                  | client                                            | the secret is the authority (a CLI signing out); pairings end; `{ ok: true }` or `404`                                             |
| `POST /api/account/internal/tokens/live { ids }`                      | client                                            | `{ live }`: which of up to 100 ids still work; `400 ids_required`, `400 too_many_ids`                                              |
| `POST /api/auth/internal/bench-accounts { count, name? }`             | `ADMIN_TOKEN`, development only (`404` elsewhere) | `count` 1 to 200 accounts `<id>@bench.invalid` with one token each: `201 { accounts: [{ userId, token }] }`                        |

### Minting and revoking

- Mint: one statement, `INSERT … SELECT … WHERE (live count) < 20`, so two at once can't pass the cap.
- Revoke: one statement, `UPDATE … SET revokedAt` where not revoked (by id and owner, or by the secret's hash).
- No event goes to the index for a token: they were the Timeline's, which is gone.
- After a revoke (both routes), `tellAssistantRevoked` runs in `waitUntil` ([accounts.md "Revoking a token tells
  the apps"](../accounts.md#revoking-a-token-tells-the-apps)): one read of the revoked row (`name`, `readOnly`) by
  id and owner, one of the owner's live writable tokens' names (`api_token_user_idx`), and, when none matches the
  name (`lower(trim(name))`), the account's team ids (`teamsClaim`) and one `POST {INDEX_URL}/internal/assistant-revoked`
  with `INDEX_MERGE_KEY` (through the `INDEX` binding where there is one). A read-only token, a name some live token
  still holds, or no index configured sends nothing; any failure is logged (`[tokens] assistant revoke signal`) and
  never reaches the revoke's answer.
- Verify: an indexed lookup by hash, joined to the user; `lastUsedAt` stamped only when older than a minute (`AND
(lastUsedAt IS NULL OR lastUsedAt < ?)`); the email only when verified.

### The expiry steps

1. `sweepExpiringTokens` (hourly): up to 100 live, unwarned tokens expiring within 7 days whose owner's address is
   verified and whose owner is inside the send window (`u.timeZone`, [email.md](email.md) "The send window"),
   soonest first (`api_token_expiry_warning_idx`). The email names the expiry day in `u.timeZone` (the send
   window's default zone when it is null), read in the same query. Sent one at a time; a failure is logged and left for the next run;
   those that went stamped `expiryWarnedAt` in one update; each counted `Email·Sent·TokenExpiring` under the
   owner's sign-up app. Logged `[tokens] expiry warnings { sent, failed }`.

## Data and persistence

| Table       | Key  | Indexes                                                                                                                                 | Written by                         | Read by                    |
| ----------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | -------------------------- |
| `api_token` | `id` | `tokenHash` UNIQUE; `api_token_user_idx`; `api_token_expiry_warning_idx (expiresAt) WHERE revokedAt IS NULL AND expiryWarnedAt IS NULL` | mint, revoke, verify stamp, sweeps | list, verify, live, sweeps |

Columns: `userId` (`ON DELETE CASCADE`), `name`, `readOnly` (default 0), `createdAt`, `lastUsedAt`, `expiresAt`,
`revokedAt`, `expiryWarnedAt`.

## Errors and edge cases

| Case                              | Answer                                 |
| --------------------------------- | -------------------------------------- |
| A 21st live token                 | `409 token_limit_reached`              |
| An expired or revoked token       | `404 invalid_token` to the app         |
| A token revoked twice             | the second `404`                       |
| The warning email fails           | not stamped; retried while in its week |
| An owner with no verified address | no email                               |

## Security and trust

- 256 random bits, kept only as a SHA-256, so an indexed lookup leaks nothing a timing attack could use.
- An app can mint only for someone signed in to it: its access token, introspected, minted for its own client.
- Revoking a token ends the workbench pairings hanging off it.
- A reconnect's revoke of the client's earlier token is an ordinary `DELETE /api/account/tokens/:id` over the bearer
  door, by its owner, after the new token is live; the new token keeps the name, so `tellAssistantRevoked` sends
  nothing for it ([the one MCP](../../021-mcp/mcp.md#sign-in-and-per-app-consent)).

## Testing

| Test                                                         | Pins                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------ |
| `liveworkspace/apps/accounts/src/tokens.test.ts` (11)        | API tokens; tokens carried over from the old livediagram.app |
| `liveworkspace/apps/accounts/src/token-expiry.test.ts` (8)   | the expiring-token warning and note                          |
| `liveworkspace/apps/accounts/src/bench-accounts.test.ts` (3) | bench accounts                                               |
| `liveworkspace/apps/accounts/src/index-events.test.ts`       | no event queued for a token                                  |
| `packages/auth-client/src/account.test.ts`                   | the app's verify cache and calls                             |

## Constants and configuration

`API_TOKEN_PREFIX` `lwt_`, `LEGACY_API_TOKEN_PREFIX` `lvd_`, `TOKEN_RANDOM_BYTES` 32, `MAX_API_TOKENS_PER_ACCOUNT`
20 (from `packages/api-schema/src/api-tokens.ts`, re-exported), `TOKEN_NAME_MAX_LENGTH` 80, `LAST_USED_STAMP_WINDOW_MS` 60 s, `MAX_LIVE_TOKEN_IDS` 100 (`tokens.ts`);
`TOKEN_EXPIRY_WARNING_MS` 7 d, `TOKEN_EXPIRY_SWEEP_LIMIT` 100, `TOKEN_EXPIRY_NOTE_LIMIT` 500 (`token-expiry.ts`);
`BENCH_ACCOUNTS_MAX` 200 (`bench-accounts.ts`); `TOKEN_VALID_FOR_MS` 60 s, `TOKEN_INVALID_FOR_MS` 10 s
(`packages/auth-client/src/account.ts`).

## Defaults ledger

- `ACC11`: a token's last use is stamped at most once a minute, so a burst of MCP calls costs one write.
- `ACC12`: an expiry warning is sent only to a verified address.
