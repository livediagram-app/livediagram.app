import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import type { App } from '@liveworkspace/index-client';
import { withoutTrailingSlashes } from '@liveworkspace/api-schema/url-slashes';
import type { SubscriptionFetcher } from '@liveworkspace/subscription';

// The webhook dispatcher's binding (webhooks/durable-object.ts), as the index calls it.
export type WebhookNamespace = {
  idFromName(name: string): DurableObjectId;
  get(id: DurableObjectId): { kick(): Promise<void> };
};

export interface Env {
  // 'production', 'staging' or 'development'. Development signs grants with an ephemeral key when
  // GRANT_SIGNING_KEY is unset.
  ENVIRONMENT: string;
  // The service's off switch: "false", "0" or "off" answers every route as missing. Unset is on.
  INDEX_ENABLED?: string;
  INDEX_DB: D1Database;
  // The accounts origin, e.g. https://www.liveworkspace.app: tokens are checked against
  // `${ACCOUNTS_URL}/api/auth`, and grants are issued as `${ACCOUNTS_URL}/api/index`.
  ACCOUNTS_URL?: string;
  // The accounts Worker, which its key set is fetched through (auth.ts): a fetch to its route on this zone can stall.
  ACCOUNTS?: Fetcher;
  // Comma-separated: every app's API resource. A token addressed to any of them is let in.
  INDEX_AUDIENCES?: string;
  // The private ES256 JWK, as JSON with its `kid`, that grants are signed with.
  GRANT_SIGNING_KEY?: string;
  // Accounts' key (its INDEX_MERGE_KEY): the guest-to-account merge, and purging a closed account.
  MERGE_KEY?: string;
  // The secret every app's router sends beside the visitor's address (X-Liveworkspace-Proxy-Secret): set, a named
  // address counts as the visitor's (share-guesses.ts, a copy's address) only beside it. Unset, it counts as named.
  WORKSPACE_PROXY_SECRET?: string;
  // Each app's key (wrangler secret put), the app's INDEX_KEY. Unset means that app can't push, and the
  // index can't call it.
  INDEX_KEY_LIVEDIAGRAM?: string;
  INDEX_KEY_LIVEPLANNER?: string;
  INDEX_KEY_LIVEDOCUMENTS?: string;
  INDEX_KEY_LIVEDESIGN?: string;
  INDEX_KEY_LIVEHUDDLE?: string;
  INDEX_KEY_LIVEKNOWLEDGE?: string;
  // The Google Drive mirror's service (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index"): its key here, with
  // which it acts for a person and sets their drive_mirrored flag; the key the index signals it with (its
  // DRIVE_KEY_INDEX); and the binding the signal goes through. Without the binding no signal is sent.
  INDEX_KEY_DRIVE?: string;
  DRIVE_KEY_INDEX?: string;
  DRIVE?: Fetcher;
  // The data export's service (liveworkspace/docs/specs/003-accounts/data-export.md "Contracts > The index"): its key
  // here, with which it lists a person's personal items or one team's.
  INDEX_KEY_EXPORT?: string;
  // The media service (liveworkspace/docs/specs/006-media/media.md "Team galleries"): its key here, with which it asks
  // which team each item placing a picture is (item-teams.ts).
  INDEX_KEY_MEDIA?: string;
  // The migration's handoff (migration-handoff.ts), per person. Absent (tests, local), not limited.
  MIGRATION_LIMITER?: RateLimit;
  // Share-password guesses (share-guesses.ts): per visitor's network, and per item whatever the network. Absent
  // (tests, local), not limited.
  SHARE_GUESS_VISITOR_LIMITER?: RateLimit;
  SHARE_GUESS_ITEM_LIMITER?: RateLimit;
  // Opening a connected tab (connections.ts), 60 a minute per person, else per network. Absent (tests, local), not
  // limited.
  CONNECTION_OPEN_LIMITER?: RateLimit;
  // Starting a project kit (kits.ts), 10 a minute per person, a Retry included. Absent (tests, local), not limited.
  KIT_RUN_LIMITER?: RateLimit;
  // Where each app's internal routes live (copy, purge, revoke).
  APP_ORIGIN_LIVEDIAGRAM?: string;
  APP_ORIGIN_LIVEPLANNER?: string;
  APP_ORIGIN_LIVEDOCUMENTS?: string;
  APP_ORIGIN_LIVEDESIGN?: string;
  APP_ORIGIN_LIVEHUDDLE?: string;
  APP_ORIGIN_LIVEKNOWLEDGE?: string;
  // Webhooks (liveworkspace/docs/specs/004-index/webhooks.md): the AES-GCM key their URLs and secrets are sealed with
  // (base64 of 32 bytes; without it the routes answer 503 and nothing is sent), and the one dispatcher whose alarm
  // sends them. Absent (tests), nothing is woken.
  WEBHOOK_KEY?: string;
  WEBHOOKS?: WebhookNamespace;
  // Pro (liveworkspace/docs/specs/019-subscription/subscription.md), for the Trash's days by the space's tier
  // (trash-retention.ts, Work Tracker 1582): the four vars `subscriptionClientOf(env, 'liveworkspace.app')` reads.
  // PRO_ENABLED is the flag (unset is off: every Trash keeps 30 days and nothing is asked); SUBSCRIPTION_KEY is the
  // platform Workers' secret on the subscription service (its SUBSCRIPTION_KEY_LIVEWORKSPACE); SUBSCRIPTION_URL names
  // a service that is not production's; SUBSCRIPTION is the service binding, the public route when it is absent.
  PRO_ENABLED?: string;
  SUBSCRIPTION_KEY?: string;
  SUBSCRIPTION_URL?: string;
  SUBSCRIPTION?: SubscriptionFetcher;
}

const KEY_OF: Record<App, keyof Env> = {
  livediagram: 'INDEX_KEY_LIVEDIAGRAM',
  liveplanner: 'INDEX_KEY_LIVEPLANNER',
  livedocuments: 'INDEX_KEY_LIVEDOCUMENTS',
  livedesign: 'INDEX_KEY_LIVEDESIGN',
  livehuddle: 'INDEX_KEY_LIVEHUDDLE',
  liveknowledge: 'INDEX_KEY_LIVEKNOWLEDGE',
};

const ORIGIN_OF: Record<App, keyof Env> = {
  livediagram: 'APP_ORIGIN_LIVEDIAGRAM',
  liveplanner: 'APP_ORIGIN_LIVEPLANNER',
  livedocuments: 'APP_ORIGIN_LIVEDOCUMENTS',
  livedesign: 'APP_ORIGIN_LIVEDESIGN',
  livehuddle: 'APP_ORIGIN_LIVEHUDDLE',
  liveknowledge: 'APP_ORIGIN_LIVEKNOWLEDGE',
};

const setting = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;

export function appKey(env: Env, app: App): string | undefined {
  return setting(env[KEY_OF[app]]);
}

/** The keys a call from `app` may carry: its key, and its `_NEXT` while a rotation runs (service-keys.md). */
export function appKeys(env: Env, app: App): string[] {
  return serviceKeys(env, KEY_OF[app]);
}

export function appOrigin(env: Env, app: App): string | undefined {
  const origin = setting(env[ORIGIN_OF[app]]);
  return origin === undefined ? undefined : withoutTrailingSlashes(origin);
}

const DEFAULT_ACCOUNTS_URL = 'https://www.liveworkspace.app';

export function accountsUrl(env: Env): string {
  return withoutTrailingSlashes(setting(env.ACCOUNTS_URL) ?? DEFAULT_ACCOUNTS_URL);
}

export function audiences(env: Env): string[] {
  return (env.INDEX_AUDIENCES ?? '')
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);
}

const OFF = new Set(['false', '0', 'off']);

export function indexEnabled(env: Pick<Env, 'INDEX_ENABLED'>): boolean {
  return !OFF.has(env.INDEX_ENABLED?.trim().toLowerCase() ?? '');
}
