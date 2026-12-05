import { serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { addressRange, visitorAddress } from '@liveworkspace/sites/network';
import type { Env } from './env.ts';

// True when this code request should be refused. Two limits:
// - per IP, on sending and on checking codes, so one machine can't hammer either;
// - per email address, on sending only, so nobody can flood someone's inbox with codes
//   from many IPs. Guessing is bounded separately: each code allows 3 tries, then dies.
export async function overCodeLimit(
  request: Request,
  env: Env,
  sending: boolean,
): Promise<boolean> {
  if (!(await env.CODE_IP_LIMITER.limit({ key: `ip:${networkOf(request, env)}` })).success) {
    return true;
  }
  if (!sending) return false;

  const email = await emailOf(request);
  // No email: let Better Auth reject the body with its own validation error.
  if (!email) return false;
  return !(await env.CODE_EMAIL_LIMITER.limit({ key: `email:${email}` })).success;
}

async function emailOf(request: Request): Promise<string | null> {
  try {
    const body = (await request.clone().json()) as { email?: unknown };
    return typeof body.email === 'string' ? body.email.trim().toLowerCase() : null;
  } catch {
    return null;
  }
}

// The visitor's network. A sign-in on an app's own address reaches this Worker through the app's router, whose request
// comes from the router, not the visitor; the router names the visitor's address (@liveworkspace/sites/workspace-proxy),
// and that is counted instead, apart from direct visitors. This Worker is publicly routed, so a named address counts
// only beside the routers' secret (WORKSPACE_PROXY_SECRET); a caller naming one without it is counted by its own
// connection, and can't rotate made-up addresses past the limit.
export function networkOf(request: Request, env: Pick<Env, 'WORKSPACE_PROXY_SECRET'>): string {
  const { address, via } = visitorAddress(request, serviceKeys(env, 'WORKSPACE_PROXY_SECRET'));
  return via ? `via:${address}` : address;
}

// The visitor's range (an IPv4 /24 or an IPv6 /48), counted the same way, for a door a person could otherwise
// dodge by changing address.
export function rangeOf(request: Request, env: Pick<Env, 'WORKSPACE_PROXY_SECRET'>): string {
  const { address, via } = visitorAddress(request, serviceKeys(env, 'WORKSPACE_PROXY_SECRET'));
  return via ? `via:${addressRange(address)}` : addressRange(address);
}
