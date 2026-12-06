// The verbs the CLI handles itself (blueprint CLI55): guides, the skill, the api escape hatch, and auth.

import {
  GUIDE_TOPIC_NAMES,
  GUIDE_TOPICS,
  isGuideTopic,
  renderSkill,
  SKILL_DIRECTORIES,
  SKILL_NAME,
} from '@liveknowledge/agent-verbs';
import { discover, loginWithBrowser, loginWithDevice } from '../auth/oauth';
import type { DebugLog } from '../debug';
import type { ApiClient } from '@liveworkspace/api-client';
import { isApiTokenFormat, type CurrentTokenResponse } from '@liveknowledge/api-schema';
import {
  forgetCredential,
  storeCredential,
  storedCredential,
  tokenOf,
  type CredentialSource,
} from '../auth/credentials';
import type { Profile } from '../config/profiles';
import { inputReader } from '@liveworkspace/cli-kit/input';
import type { CliIo } from '@liveworkspace/cli-kit/io';
import { CliError } from '../output/cli-error';
import { EXIT } from '@liveworkspace/cli-kit/exit-codes';

export function guideOf(topic: string | undefined): { text: string } {
  const width = Math.max(...GUIDE_TOPIC_NAMES.map((t) => t.length)) + 2;
  if (topic === undefined || !isGuideTopic(topic))
    return {
      text: [
        'Guides: liveknowledge guide <topic>',
        ...GUIDE_TOPIC_NAMES.map((t) => `  ${t.padEnd(width)}${GUIDE_TOPICS[t].summary}`),
      ].join('\n'),
    };
  return { text: GUIDE_TOPICS[topic].text };
}

const expandHome = (io: CliIo, dir: string) =>
  dir.startsWith('~/') ? `${io.homedir}${dir.slice(1)}` : dir;

export async function installSkill(io: CliIo, to: string | undefined): Promise<{ path: string }> {
  if (!to)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: 'skill install needs --to <dir>, the skills directory of your agent',
      lines: SKILL_DIRECTORIES.map((d) => `${d.path.padEnd(20)}${d.agent}`),
      hint: `liveknowledge skill install --to ${SKILL_DIRECTORIES[0]!.path}`,
    });
  const dir = `${expandHome(io, to)}/${SKILL_NAME}`;
  const path = `${dir}/SKILL.md`;
  const existing = await io.files.read(path);
  if (existing !== null && !new RegExp(`^---\\n(?:.*\\n)*?name: ${SKILL_NAME}\\n`).test(existing))
    throw new CliError({
      exit: EXIT.rejected,
      code: 'invalid_value',
      message: `${path} holds another skill; not overwritten`,
      hint: 'choose another directory with --to',
    });
  await io.files.mkdir(dir);
  await io.files.write(path, renderSkill());
  return { path };
}

const API_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

// `api <method> <path>`: any route on the active host, the token never leaving it (CLI53); a whole-tab
// save is refused (I4).
export async function callApi(
  io: CliIo,
  api: ApiClient,
  input: { method: string; path: string; body?: string },
): Promise<{ text: string; status: number }> {
  const method = input.method.toUpperCase();
  const usage = (message: string, hint = 'liveknowledge api --help') =>
    new CliError({ exit: EXIT.usage, code: 'usage', message, hint });
  if (!API_METHODS.includes(method))
    throw usage(`${input.method} is not one of ${API_METHODS.join(', ')}`);
  if (/^[a-z]+:/i.test(input.path) || input.path.startsWith('//'))
    throw usage(`${input.path} is a URL; give a path under /api, such as /documents`);
  const path = `/${input.path.replace(/^\/+/, '').replace(/^api\//, '')}`;
  if (method === 'PUT' && /^\/documents\/[^/]*\/tabs\/[^/]*\/?$/.test(path.split('?')[0]!))
    throw usage(
      'the CLI never saves a whole tab; change a tab with a changeset',
      'liveknowledge guide edit',
    );
  const body = input.body === undefined ? undefined : await inputReader(io)(input.body);
  const res = await api.fetch(path, { method, ...(body ? { body } : {}) });
  return { text: await res.text(), status: res.status };
}

// A token from stdin (`--with-token`): never read from a terminal, and only an API token (`lwt_`, or an `lvd_` one
// carried over from the old livediagram.app).
async function tokenFromStdin(io: CliIo): Promise<string> {
  if (io.stdinIsTTY)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: '--with-token reads the token from stdin, not a terminal',
      hint: 'printf %s "$TOKEN" | liveknowledge auth login --with-token',
    });
  const token = (await io.readStdin()).trim();
  if (!isApiTokenFormat(token))
    throw new CliError({
      exit: EXIT.rejected,
      code: 'invalid_value',
      message: 'that is not an API token (lwt_…)',
    });
  return token;
}

type LoginInput = { withToken?: boolean; device?: boolean };

// Sign in (blueprint "Credentials"): a token by the browser (default), the device grant (`--device`) or stdin
// (`--with-token`); checked with the api, stored, and the token it replaces revoked.
export async function login(
  io: CliIo,
  profile: Profile,
  api: (token: string) => ApiClient,
  input: LoginInput,
  oauthIssuer: string | undefined,
  log: DebugLog,
): Promise<{ host: string; account: string }> {
  if (input.withToken && input.device)
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: 'give --with-token or --device, not both',
    });
  let token: string;
  if (input.withToken) token = await tokenFromStdin(io);
  else {
    if (!oauthIssuer)
      throw new CliError({
        exit: EXIT.auth,
        code: 'auth',
        message: `${profile.host} offers no browser sign-in`,
        hint: 'create a token in Settings › API Tokens, then pipe it to: liveknowledge auth login --with-token',
      });
    const server = await discover(io, oauthIssuer, log);
    token = input.device
      ? await loginWithDevice(io, server, log)
      : await loginWithBrowser(io, server, log);
  }
  const current = await api(token).json<CurrentTokenResponse>('/tokens/current');
  // The token this login replaces, read before the store overwrites it, to revoke once the new one is kept.
  const stored = await storedCredential(io, profile.name);
  const previous =
    stored && stored.tokenId !== current.tokenId
      ? await tokenOf(io, profile.name, stored).catch(() => null)
      : null;
  await storeCredential(
    io,
    profile.name,
    {
      host: profile.host,
      tokenId: current.tokenId,
      accountName: current.accountName,
      role: current.role,
      expiresAt: current.expiresAt,
    },
    token,
    log,
  );
  if (stored && stored.tokenId !== current.tokenId) {
    const revoked = previous
      ? await api(previous.token)
          .fetch('/tokens/current', { method: 'DELETE' })
          .catch(() => null)
      : null;
    if (!revoked?.ok)
      io.stderr(
        'warning: the previous token could not be revoked; revoke it in Settings › API Tokens\n',
      );
  }
  return { host: profile.host, account: current.accountName ?? current.accountId };
}

const TOKEN_EXPIRY_WARN_DAYS = 14;
const DAY_MS = 86_400_000;

export async function status(
  io: CliIo,
  profile: Profile,
  api: ApiClient,
  source: CredentialSource,
) {
  const current = await api.json<CurrentTokenResponse>('/tokens/current');
  const days =
    current.expiresAt === null ? null : Math.floor((current.expiresAt - io.now()) / DAY_MS);
  if (days !== null && days < TOKEN_EXPIRY_WARN_DAYS)
    io.stderr(`this token expires in ${days} days: liveknowledge auth login to renew\n`);
  return {
    host: profile.host,
    account: current.accountName ?? current.accountId,
    token: current.tokenName ?? current.tokenId,
    role: current.role,
    expires:
      current.expiresAt === null
        ? 'never'
        : `${new Date(current.expiresAt).toISOString().slice(0, 10)} (in ${days} days)`,
    source,
  };
}

// Revokes the stored token, then forgets it; a 401 forgets too (CLI38). The env token is not the CLI's.
export async function logout(
  io: CliIo,
  profile: Profile,
  api: ApiClient,
  source: CredentialSource,
) {
  if (source === 'env')
    throw new CliError({
      exit: EXIT.usage,
      code: 'usage',
      message: "LIVEKNOWLEDGE_TOKEN is set; it is not the CLI's to revoke",
      hint: 'unset LIVEKNOWLEDGE_TOKEN, or revoke the token in Settings › API Tokens',
    });
  const res = await api.fetch('/tokens/current', { method: 'DELETE' });
  if (!res.ok && res.status !== 401 && res.status !== 404)
    throw new CliError({
      exit: EXIT.failure,
      code: 'server',
      message: `${profile.host} failed (HTTP ${res.status})`,
      hint: 'retry shortly',
    });
  await forgetCredential(io, profile.name);
  return { host: profile.host };
}
