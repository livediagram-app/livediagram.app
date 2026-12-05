import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import type { TelemetryApp } from '@liveworkspace/telemetry';

type RateLimiter = { limit: (input: { key: string }) => Promise<{ success: boolean }> };

export interface Env {
  // 'production', 'staging' or 'development'. Development also takes events from localhost pages.
  ENVIRONMENT: string;
  // Only the literal "true" stores or serves anything, so a fresh deployment is off until it opts in.
  TELEMETRY_ENABLED?: string;
  TELEMETRY_DB: D1Database;
  // Per-network cap on browser batches. Optional: absent allows every batch.
  EVENTS_RATE_LIMITER?: RateLimiter;
  // Each app's Worker secret (wrangler secret put), proving a batch with no Origin came from that
  // app's own Workers. Unset means that app's Workers can't send.
  TELEMETRY_KEY_LIVEDIAGRAM?: string;
  TELEMETRY_KEY_LIVEPLANNER?: string;
  TELEMETRY_KEY_LIVEDOCUMENTS?: string;
  TELEMETRY_KEY_LIVEDESIGN?: string;
  TELEMETRY_KEY_LIVEHUDDLE?: string;
  TELEMETRY_KEY_LIVEKNOWLEDGE?: string;
}

// Each app's own secret, named per app so no app can ever be handed another's.
const KEYS: Record<TelemetryApp, keyof Env> = {
  'livediagram.app': 'TELEMETRY_KEY_LIVEDIAGRAM',
  'liveplanner.app': 'TELEMETRY_KEY_LIVEPLANNER',
  'livedocuments.app': 'TELEMETRY_KEY_LIVEDOCUMENTS',
  'livedesign.app': 'TELEMETRY_KEY_LIVEDESIGN',
  'livehuddle.app': 'TELEMETRY_KEY_LIVEHUDDLE',
  'liveknowledge.app': 'TELEMETRY_KEY_LIVEKNOWLEDGE',
};

/** The keys a call from `app` may carry: its key, and its `_NEXT` while a rotation runs (service-keys.md). */
export function appKeys(env: Env, app: TelemetryApp): string[] {
  return serviceKeys(env, KEYS[app]);
}
