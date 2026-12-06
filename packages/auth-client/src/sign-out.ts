// The page's side of signing out of an app, which signs the person out everywhere in this browser
// (liveworkspace/docs/specs/003-accounts/accounts.md "Signing out"). The app's API ends its own session and the
// liveworkspace one, and answers the hop through liveworkspace.app the page then takes to clear its cookie there; safe
// in the browser, with no secrets.

import { bearerPushRemover, forgetPushDevice, type PushDeviceRemover } from './push-sign-out';
import { noteSignedOutHere } from './signed-out-here';

export interface SignOutAnswer {
  // Whether the app's API signed out (false: it refused or couldn't be reached, and nothing changed).
  ok: boolean;
  // The accounts site's hop, coming back to `returnTo`; null when there is none to take.
  next: string | null;
}

// Asks the app's API on this page's own origin to sign out, coming back to `returnTo` (a path on this site).
// `noteHereOnly`: a person's own Sign Out, so a sign-out of this app alone (signed out, with no hop) is noted in the
// tab for the page it lands on to say so (signed-out-here.ts). Off for the sign-out after Delete Account.
// First, while the session still holds, this browser's phone notifications on this address are forgotten
// (push-sign-out.ts), so the next person here never sees this one's; `forgetPush` is how (tests hand in their own).
export async function askSignOut(
  returnTo: string,
  {
    apiBase = '/api',
    fetchImpl = fetch,
    noteHereOnly = false,
    forgetPush = (remove) => forgetPushDevice(remove),
  }: {
    apiBase?: string;
    fetchImpl?: typeof fetch;
    noteHereOnly?: boolean;
    forgetPush?: (remove: PushDeviceRemover) => Promise<void>;
  } = {},
): Promise<SignOutAnswer> {
  await forgetPush(bearerPushRemover({ apiBase, fetchImpl }));
  try {
    const response = await fetchImpl(
      `${apiBase}/auth/sign-out?return=${encodeURIComponent(returnTo)}`,
      { method: 'POST', credentials: 'same-origin', headers: { accept: 'application/json' } },
    );
    if (!response.ok) return { ok: false, next: null };
    const body = (await response.json().catch(() => null)) as { next?: unknown } | null;
    const next =
      typeof body?.next === 'string' && /^https?:\/\//.test(body.next) ? body.next : null;
    if (next === null && noteHereOnly) noteSignedOutHere();
    return { ok: true, next };
  } catch {
    return { ok: false, next: null };
  }
}
