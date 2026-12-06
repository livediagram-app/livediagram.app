// Signing out forgets this browser's phone notifications (push.md "Signing out").
import { PUSH_THIS_DEVICE_KEY } from '@liveworkspace/settings/push';
import { describe, expect, it, vi } from 'vitest';
import {
  bearerPushRemover,
  forgetPushDevice,
  PUSH_FORGET_TIMEOUT_MS,
  sessionPushRemover,
  type PushForgetDeps,
} from './push-sign-out';

const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc';

function browser(subscribed: boolean) {
  const order: string[] = [];
  const unsubscribe = vi.fn(async () => {
    order.push('unsubscribe');
    return true;
  });
  const getRegistration = vi.fn(async () => ({
    pushManager: {
      getSubscription: async () => (subscribed ? { endpoint: ENDPOINT, unsubscribe } : null),
    },
  }));
  const removeItem = vi.fn();
  const deps: PushForgetDeps = {
    navigator: { serviceWorker: { getRegistration } },
    storage: { removeItem },
  };
  return { deps, order, unsubscribe, getRegistration, removeItem };
}

describe('forgetPushDevice', () => {
  it('asks accounts to remove this browser’s device, then unsubscribes and forgets This Device', async () => {
    const b = browser(true);
    const remove = vi.fn(async (endpoint: string) => {
      b.order.push(`remove ${endpoint}`);
    });
    await forgetPushDevice(remove, b.deps);
    expect(b.getRegistration).toHaveBeenCalledWith('/');
    expect(b.order).toEqual([`remove ${ENDPOINT}`, 'unsubscribe']);
    expect(b.removeItem).toHaveBeenCalledWith(PUSH_THIS_DEVICE_KEY);
  });

  it('asks nothing in a browser with no subscription, no worker, or no service workers at all', async () => {
    const remove = vi.fn(async () => undefined);
    const none = browser(false);
    await forgetPushDevice(remove, none.deps);
    await forgetPushDevice(remove, {
      navigator: { serviceWorker: { getRegistration: async () => undefined } },
    });
    await forgetPushDevice(remove, { navigator: {} });
    await forgetPushDevice(remove, {});
    await forgetPushDevice(remove, {
      navigator: {
        serviceWorker: {
          getRegistration: () => Promise.reject(new Error('SecurityError')),
        },
      },
    });
    expect(remove).not.toHaveBeenCalled();
    expect(none.removeItem).not.toHaveBeenCalled();
  });

  it('unsubscribes even when accounts refuses, fails, or never answers in time', async () => {
    vi.useFakeTimers();
    try {
      for (const remove of [
        vi.fn(() => Promise.reject(new Error('offline'))),
        vi.fn(() => {
          throw new Error('sync');
        }),
      ]) {
        const b = browser(true);
        await forgetPushDevice(remove, b.deps);
        expect(b.unsubscribe).toHaveBeenCalledOnce();
      }
      const stuck = browser(true);
      const done = forgetPushDevice(() => new Promise(() => {}), stuck.deps);
      await vi.advanceTimersByTimeAsync(PUSH_FORGET_TIMEOUT_MS - 1);
      expect(stuck.unsubscribe).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      await done;
      expect(stuck.unsubscribe).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('never rejects when unsubscribing or storage fails', async () => {
    const b = browser(true);
    b.unsubscribe.mockRejectedValueOnce(new Error('gone'));
    b.removeItem.mockImplementation(() => {
      throw new Error('storage off');
    });
    await expect(forgetPushDevice(async () => undefined, b.deps)).resolves.toBeUndefined();
  });
});

describe('the removers', () => {
  it("bearer: a token from the app's own API, then DELETE by endpoint on the bearer door", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async (url) =>
      String(url).endsWith('/auth/token')
        ? Response.json({ signedIn: true, accessToken: 'tok', expiresAt: 1, user: { id: 'u1' } })
        : Response.json({ removed: true }),
    );
    await bearerPushRemover({ apiBase: '/x/api', fetchImpl })(ENDPOINT);
    expect(fetchImpl.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([
      ['/x/api/auth/token', 'POST'],
      ['/api/workspace/account/push/devices', 'DELETE'],
    ]);
    const init = fetchImpl.mock.calls[1]![1]!;
    expect(init.headers).toMatchObject({ authorization: 'Bearer tok' });
    expect(init.credentials).toBe('omit');
    expect(JSON.parse(String(init.body))).toEqual({ endpoint: ENDPOINT });
  });

  it('bearer: sends nothing more when the app says no one is signed in', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () =>
      Response.json({ signedIn: false }, { status: 401 }),
    );
    await bearerPushRemover({ fetchImpl })(ENDPOINT);
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("session: DELETE by endpoint on liveworkspace.app's own door, with its cookie", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => Response.json({ removed: true }));
    await sessionPushRemover({ fetchImpl })(ENDPOINT);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('/api/account/push/devices');
    expect(init).toMatchObject({ method: 'DELETE', credentials: 'same-origin' });
    expect(JSON.parse(String(init!.body))).toEqual({ endpoint: ENDPOINT });
  });
});
