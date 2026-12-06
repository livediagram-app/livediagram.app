// Every Worker secret, in one place (liveworkspace/docs/specs/001-platform-scope/service-keys.md "The manifest").
//
// Each secret names its holders: the Worker, the name it holds the secret under, and whether that Worker sends it (puts
// it on its calls), receives it (checks it on calls in), or both. Its kind says where its value comes from:
//   internal  generated in process, set on exactly its holders, never stored anywhere but the Workers;
//   pasted    from outside (Google, Stripe, Turnstile, GitHub, Realtime, a registered accounts client, the operator's
//             admin token), asked for once at install;
//   manual    a one-off set by hand, never asked for.
// An internal secret rotates unless it carries `keep`, the reason the Rotate action prints for skipping it.
// service-keys-manifest.test.mjs holds this list to every Worker's Env and .dev.vars.example.

export const APPS = [
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'livehuddle',
  'liveknowledge',
];

/** The apps the one MCP runs a package for (liveworkspace/apps/mcp/src/apps.ts): every app but livehuddle. */
export const MCP_APPS = APPS.filter((app) => app !== 'livehuddle');

/** Worker id to its folder. Only Workers that hold a secret are here. */
export const WORKERS = Object.freeze({
  ...Object.fromEntries(
    APPS.flatMap((app) => [
      [`${app}-api`, `${app}/apps/api`],
      [`${app}-router`, `${app}/apps/router`],
    ]),
  ),
  ...Object.fromEntries(
    [
      'accounts',
      'community',
      'drive',
      'export',
      'index',
      'mcp',
      'media',
      'subscription',
      'telemetry',
    ].map((w) => [w, `liveworkspace/apps/${w}`]),
  ),
});

/** The flag a Worker that both sends and receives a key gets in phase 2 of a rotation. */
export const SEND_NEXT_FLAG = 'SERVICE_KEYS_SEND_NEXT';
export const NEXT_SUFFIX = '_NEXT';

/**
 * Names a Worker's Env or .dev.vars.example carries that are never secrets: plain vars a deploy, a default in code or a
 * local run sets (wrangler [vars] and hosted-vars.json keys are read from the files themselves).
 */
export const PLAIN = new Set([
  'AI_BASE_URL',
  'AI_DAILY_CAP',
  'AI_GATEWAY',
  'AI_REQUIRE_SIGN_IN',
  'AI_VISION_MODEL',
  'AUTH_ORIGIN',
  'BUILD_ID',
  'CALLS_ALERT_TO',
  'CALLS_USAGE_TEST_GB',
  'CLI_MIN_VERSION',
  'COMMUNITY_ENABLED',
  'DEV_FREE_LIMITS',
  'E2E_CLAUDE_STAND_IN',
  'EMAIL_DEFAULT_TIME_ZONE',
  'EMAIL_SEND_WINDOW',
  'FORUM_CHECK_LOCAL',
  'GOOGLE_BASE_URL',
  'INDEX_ENABLED',
  'INDEX_URL',
  'MEDIA_ENABLED',
  'SERVE_APP_PACKAGES',
]);

const up = (app) => app.toUpperCase();
const h = (worker, name, sends, receives) => ({ worker, name, sends, receives });
const pair = (id, holders, extra = {}) => ({
  id,
  kind: 'internal',
  format: 'hex',
  holders,
  ...extra,
});
const pasted = (worker, name, about) => ({
  id: `${worker}:${name}`,
  kind: 'pasted',
  about,
  holders: [h(worker, name, false, true)],
});
const manual = (worker, name, about) => ({
  id: `${worker}:${name}`,
  kind: 'manual',
  about,
  holders: [h(worker, name, false, true)],
});

const perApp = APPS.flatMap((app) => {
  const api = `${app}-api`;
  const U = up(app);
  return [
    pair(`index-${app}`, [
      h(api, 'INDEX_KEY', true, true),
      h('index', `INDEX_KEY_${U}`, true, true),
    ]),
    pair(`media-${app}`, [
      h(api, 'MEDIA_KEY', true, true),
      h('media', `MEDIA_KEY_${U}`, true, true),
    ]),
    pair(`community-${app}`, [
      h(api, 'COMMUNITY_KEY', true, true),
      h('community', `COMMUNITY_KEY_${U}`, true, true),
    ]),
    pair(`subscription-${app}`, [
      h(api, 'SUBSCRIPTION_KEY', true, false),
      h('subscription', `SUBSCRIPTION_KEY_${U}`, false, true),
    ]),
    pair(`drive-${app}`, [
      h(api, 'DRIVE_KEY', false, true),
      h('drive', `DRIVE_KEY_${U}`, true, false),
    ]),
    pair(`data-export-${app}`, [
      h(api, 'DATA_EXPORT_KEY', false, true),
      h('export', `DATA_EXPORT_KEY_${U}`, true, false),
    ]),
    pair(`telemetry-${app}`, [
      h(api, 'TELEMETRY_KEY', true, false),
      h('accounts', `TELEMETRY_KEY_${U}`, true, false),
      ...(MCP_APPS.includes(app) ? [h('mcp', `${U}_TELEMETRY_KEY`, true, false)] : []),
      h('telemetry', `TELEMETRY_KEY_${U}`, false, true),
    ]),
    pasted(
      api,
      'ACCOUNTS_URL',
      `${app}'s accounts origin (https://www.liveworkspace.app on the hosted apps)`,
    ),
    pasted(
      api,
      'API_RESOURCE',
      `${app}'s api resource, its access tokens' audience (https://${app}.app/api)`,
    ),
    pasted(api, 'ACCOUNTS_CLIENT_ID', `the accounts OAuth client ${app} was registered as`),
    pasted(api, 'ACCOUNTS_CLIENT_SECRET', `that client's secret`),
    ...(app === 'liveknowledge'
      ? []
      : [manual(api, 'MIGRATION_KEY', 'the old livediagram.app move, set only while it runs')]),
  ];
});

const platform = [
  pair('merge', [
    h('accounts', 'INDEX_MERGE_KEY', true, true),
    h('index', 'MERGE_KEY', true, true),
  ]),
  pair('drive-to-index', [
    h('drive', 'INDEX_KEY_DRIVE', true, false),
    h('index', 'INDEX_KEY_DRIVE', false, true),
  ]),
  pair('index-to-drive', [
    h('index', 'DRIVE_KEY_INDEX', true, false),
    h('drive', 'DRIVE_KEY_INDEX', false, true),
  ]),
  pair('accounts-to-drive', [
    h('accounts', 'DRIVE_KEY_ACCOUNTS', true, false),
    h('drive', 'DRIVE_KEY_ACCOUNTS', false, true),
  ]),
  pair('export-accounts', [
    h('accounts', 'EXPORT_KEY_ACCOUNTS', true, true),
    h('export', 'EXPORT_KEY_ACCOUNTS', true, true),
  ]),
  pair('export-to-index', [
    h('export', 'INDEX_KEY_EXPORT', true, false),
    h('index', 'INDEX_KEY_EXPORT', false, true),
  ]),
  pair('export-to-media', [
    h('export', 'MEDIA_KEY_EXPORT', true, false),
    h('media', 'MEDIA_KEY_EXPORT', false, true),
  ]),
  pair('media-to-accounts', [
    h('media', 'ACCOUNTS_KEY_MEDIA', true, false),
    h('accounts', 'ACCOUNTS_KEY_MEDIA', false, true),
  ]),
  pair('media-to-index', [
    h('media', 'INDEX_KEY_MEDIA', true, false),
    h('index', 'INDEX_KEY_MEDIA', false, true),
  ]),
  pair('subscription-liveworkspace', [
    h('subscription', 'SUBSCRIPTION_KEY_LIVEWORKSPACE', true, true),
    h('index', 'SUBSCRIPTION_KEY', true, false),
    h('media', 'SUBSCRIPTION_KEY', true, true),
  ]),
  pair('workspace-proxy', [
    ...APPS.map((app) => h(`${app}-router`, 'WORKSPACE_PROXY_SECRET', true, false)),
    h('accounts', 'WORKSPACE_PROXY_SECRET', false, true),
    h('index', 'WORKSPACE_PROXY_SECRET', false, true),
  ]),

  // A Worker's own signing and sealing secrets: generated once, never rotated by the action.
  pair('better-auth', [h('accounts', 'BETTER_AUTH_SECRET', false, true)], {
    keep: 'signs every session: rotating it signs everyone out',
  }),
  pair(
    'vapid',
    [
      h('accounts', 'VAPID_PUBLIC_KEY', false, true),
      h('accounts', 'VAPID_PRIVATE_KEY', false, true),
    ],
    {
      format: 'vapid',
      keep: "every phone's push subscription is bound to the public key",
    },
  ),
  pair('accounts-ai-key-secret', [h('accounts', 'AI_KEY_SECRET', false, true)], {
    format: 'versioned',
    keep: 'every stored AI key is sealed under it (it has its own rotation, ai-keys.md)',
  }),
  pair('liveknowledge-ai-key-secret', [h('liveknowledge-api', 'AI_KEY_SECRET', false, true)], {
    keep: "every knowledgebase's stored AI key is sealed under it",
  }),
  pair('liveknowledge-chat-key', [h('liveknowledge-api', 'CHAT_KEY', false, true)], {
    format: 'base64',
    keep: "seals every connected Slack and Teams workspace's bot token",
  }),
  pair('drive-token-key', [h('drive', 'DRIVE_TOKEN_KEY', false, true)], {
    format: 'base64',
    keep: 'seals every stored Drive refresh token',
  }),
  pair('webhook-key', [h('index', 'WEBHOOK_KEY', false, true)], {
    format: 'base64',
    keep: "seals every webhook's URL and signing secret",
  }),
  pair('grant-signing-key', [h('index', 'GRANT_SIGNING_KEY', false, true)], {
    format: 'grant-jwk',
    keep: 'signs every outstanding grant',
  }),

  pasted('accounts', 'TURNSTILE_SECRET_KEY', 'Turnstile on "send code" (its site key is a var)'),
  pasted(
    'accounts',
    'ADMIN_TOKEN',
    'your own token for registering apps (POST /api/auth/internal/clients)',
  ),
  pasted('accounts', 'GOOGLE_CLIENT_ID', 'the Google OAuth client for "Continue with Google"'),
  pasted('accounts', 'GOOGLE_CLIENT_SECRET', "that Google client's secret"),
  manual(
    'accounts',
    'LEGACY_GUEST_ID_HMAC_SECRET',
    "the old livediagram.app's guest secret, for the migration",
  ),
  manual(
    'accounts',
    'LEGACY_GUEST_REKEY_SECRET',
    "the old site's guests' re-key secret, never changed once used",
  ),
  manual(
    'accounts',
    'AI_KEY_SECRET_PREVIOUS',
    "AI_KEY_SECRET's previous value, only while its own rotation runs",
  ),
  pasted('drive', 'GOOGLE_CLIENT_SECRET', "the Drive mirror's Google OAuth client secret"),
  pasted('drive', 'GOOGLE_PICKER_KEY', "the Google Picker's API key"),
  pasted('drive', 'GOOGLE_APP_ID', "the Google Cloud project number (the Picker's app id)"),
  pasted('subscription', 'STRIPE_SECRET_KEY', "Stripe's secret key"),
  pasted('subscription', 'STRIPE_WEBHOOK_SECRET', "Stripe's webhook signing secret"),
  pasted(
    'subscription',
    'ACCOUNTS_CLIENT_ID',
    'the accounts OAuth client the subscription service was registered as',
  ),
  pasted('subscription', 'ACCOUNTS_CLIENT_SECRET', "that client's secret"),
  pasted(
    'livediagram-api',
    'GOOGLE_AI_STUDIO_API_KEY',
    "the sticky-note reader's Google AI Studio key",
  ),
  pasted('livediagram-api', 'AI_API_KEY', "the sticky-note reader's key for any other provider"),
  pasted('livehuddle-api', 'REALTIME_APP_ID', 'the Cloudflare Realtime app id for calls'),
  pasted('livehuddle-api', 'REALTIME_APP_TOKEN', "that Realtime app's token"),
  pasted('livehuddle-api', 'TURN_KEY_ID', 'the Cloudflare TURN key id'),
  pasted('livehuddle-api', 'TURN_KEY_API_TOKEN', "that TURN key's API token"),
  pasted('livehuddle-api', 'CALLS_ANALYTICS_TOKEN', "a token that reads the account's calls usage"),
  ...[
    'GITHUB_APP_ID',
    'GITHUB_APP_SLUG',
    'GITHUB_APP_PRIVATE_KEY',
    'GITHUB_APP_CLIENT_ID',
    'GITHUB_APP_CLIENT_SECRET',
    'GITHUB_WEBHOOK_SECRET',
  ].map((name) => pasted('liveplanner-api', name, "liveplanner's GitHub App")),
  pasted('liveknowledge-api', 'SLACK_CLIENT_ID', "liveknowledge's Slack app client id"),
  pasted('liveknowledge-api', 'SLACK_CLIENT_SECRET', "that Slack app's client secret"),
  pasted('liveknowledge-api', 'SLACK_SIGNING_SECRET', "that Slack app's signing secret"),
  pasted('liveknowledge-api', 'TEAMS_APP_ID', "liveknowledge's Teams (Azure Bot) app id"),
  pasted('liveknowledge-api', 'TEAMS_APP_PASSWORD', "that Teams app's client secret"),
  pasted(
    'liveknowledge-api',
    'TEAMS_APP_TENANT',
    "that Teams app's tenant, when it is single-tenant (optional)",
  ),
  pasted('liveknowledge-api', 'TEAMS_APP_LINK', "the Teams app's install link (optional)"),
];

export const SECRETS = Object.freeze([...perApp, ...platform]);

/** Whether an internal secret rotates. */
export const rotates = (secret) => secret.kind === 'internal' && !secret.keep;

/** The holders of every secret, by Worker. */
export function holdersByWorker(secrets = SECRETS) {
  const by = new Map();
  for (const secret of secrets)
    for (const holder of secret.holders) {
      if (!by.has(holder.worker)) by.set(holder.worker, []);
      by.get(holder.worker).push({ secret, holder });
    }
  return by;
}

/** Workers that both send and receive some secret: their env must go through the rotation's wrapper. */
export function wrappedWorkers(secrets = SECRETS) {
  return [
    ...new Set(
      secrets.flatMap((s) => s.holders.filter((x) => x.sends && x.receives).map((x) => x.worker)),
    ),
  ].sort();
}
