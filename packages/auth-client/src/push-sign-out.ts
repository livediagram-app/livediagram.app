// Signing out forgets this browser's phone notifications (liveworkspace/docs/specs/003-accounts/push.md "Signing out").
// A push subscription belongs to the browser, not the session: left alone, the next person on this browser would see
// the last one's "Maya mentioned you in ...". One helper for every sign-out (askSignOut runs it for every app's page,
// liveworkspace.app's own sign-out with its session door). In a browser that never turned phone notifications on it
// asks nothing and registers nothing: one lookup of the site's service worker registration.
import { PUSH_DEVICES_PATH, PUSH_THIS_DEVICE_KEY } from '@liveworkspace/settings/push';
import { askToken } from './token-answer';

/** How long a sign-out waits on accounts removing the device before it goes on regardless. */
export const PUSH_FORGET_TIMEOUT_MS = 3_000;

/** Asks accounts to remove the caller's device with this endpoint. May reject or never settle; it is bounded. */
export type PushDeviceRemover = (endpoint: string) => Promise<unknown>;

type Subscription = { endpoint: string; unsubscribe(): Promise<boolean> };

/** The parts of the browser this reads, so a test can hand in its own. */
export type PushForgetDeps = {
  navigator?: {
    serviceWorker?: {
      getRegistration(
        scope?: string,
      ): Promise<{ pushManager?: { getSubscription(): Promise<Subscription | null> } } | undefined>;
    };
  };
  storage?: Pick<Storage, 'removeItem'> | null;
  timeoutMs?: number;
};

async function subscriptionHere(nav: PushForgetDeps['navigator']): Promise<Subscription | null> {
  if (!nav?.serviceWorker) return null;
  try {
    // Never registers the worker: a site that never had one answers undefined.
    const registration = await nav.serviceWorker.getRegistration('/');
    return (await registration?.pushManager?.getSubscription()) ?? null;
  } catch {
    return null;
  }
}

function browserDeps(): PushForgetDeps {
  if (typeof window === 'undefined') return {};
  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  return { navigator: window.navigator as PushForgetDeps['navigator'], storage };
}

/**
 * Forgets this browser's push subscription on this address: asks accounts to remove its device (while the session
 * still holds), at most `timeoutMs`, then unsubscribes whatever the answer, so no push reaches this browser for the
 * account signing out. Never rejects.
 */
export async function forgetPushDevice(
  remove: PushDeviceRemover,
  deps: PushForgetDeps = browserDeps(),
): Promise<void> {
  const subscription = await subscriptionHere(deps.navigator);
  if (!subscription) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.resolve()
        .then(() => remove(subscription.endpoint))
        .catch(() => undefined),
      new Promise<void>((done) => {
        timer = setTimeout(done, deps.timeoutMs ?? PUSH_FORGET_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
  // An unsubscribed endpoint is dead at its push service, so a row accounts could not remove goes at its next send.
  await subscription.unsubscribe().catch(() => false);
  try {
    deps.storage?.removeItem(PUSH_THIS_DEVICE_KEY);
  } catch {
    // Storage off: the Settings list just can't mark This Device.
  }
}

/**
 * The remover through an app's bearer door (`/api/workspace/account`, the app's router to accounts), with a token from
 * the app's own `POST <apiBase>/auth/token`, asked only once there is a subscription to forget.
 */
export function bearerPushRemover({
  apiBase = '/api',
  accountBase = '/api/workspace/account',
  fetchImpl = fetch,
}: { apiBase?: string; accountBase?: string; fetchImpl?: typeof fetch } = {}): PushDeviceRemover {
  return async (endpoint) => {
    const answer = await askToken(apiBase, { fetch: fetchImpl, timeoutMs: PUSH_FORGET_TIMEOUT_MS });
    if (answer.kind !== 'signed-in') return;
    const response = await fetchImpl(`${accountBase}${PUSH_DEVICES_PATH}`, {
      method: 'DELETE',
      credentials: 'omit',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        authorization: `Bearer ${answer.session.accessToken}`,
      },
      body: JSON.stringify({ endpoint }),
    });
    await response.body?.cancel();
  };
}

/** The remover through liveworkspace.app's own session door (`/api/account`, the session cookie on its origin). */
export function sessionPushRemover({
  accountBase = '/api/account',
  fetchImpl = fetch,
}: { accountBase?: string; fetchImpl?: typeof fetch } = {}): PushDeviceRemover {
  return async (endpoint) => {
    const response = await fetchImpl(`${accountBase}${PUSH_DEVICES_PATH}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint }),
    });
    await response.body?.cancel();
  };
}
