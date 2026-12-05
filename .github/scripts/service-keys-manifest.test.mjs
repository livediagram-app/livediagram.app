// The manifest against the code (liveworkspace/docs/specs/001-platform-scope/blueprints/service-keys.md "Testing"):
// every secret a Worker's Env or .dev.vars.example names is in the manifest on that Worker, and nothing more; every
// Worker that both sends and receives a key passes its env through the rotation's wrapper.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  APPS,
  MCP_APPS,
  PLAIN,
  SECRETS,
  WORKERS,
  holdersByWorker,
  rotates,
  wrappedWorkers,
} from './service-keys-manifest.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const readAt = (root, path) => readFileSync(join(root, path), 'utf8');
const read = (path) => readAt(ROOT, path);

/** A wrangler.toml's [vars] and [env.*.vars] keys. */
function wranglerVars(toml) {
  const vars = new Set();
  let inVars = false;
  for (const line of toml.split('\n')) {
    if (/^\s*\[/.test(line)) inVars = /^\s*\[(env\.[a-z]+\.)?vars\]\s*$/.test(line);
    else if (inVars) {
      const key = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=/);
      if (key) vars.add(key[1]);
    }
  }
  return vars;
}

function hostedVars(dir, root) {
  const file = join(root, dir, 'hosted-vars.json');
  if (!existsSync(file)) return [];
  const json = JSON.parse(readFileSync(file, 'utf8'));
  return [
    ...Object.keys(json).filter((k) => k !== 'environments'),
    ...Object.values(json.environments ?? {}).flatMap((e) => Object.keys(e)),
  ];
}

/** The string fields a Worker's Env declares, and the names its .dev.vars.example sets (commented ones too). */
function namedIn(dir, root) {
  const names = new Set();
  const example = join(root, dir, '.dev.vars.example');
  if (existsSync(example))
    for (const m of readFileSync(example, 'utf8').matchAll(/^#?\s*([A-Z][A-Z0-9_]+)=/gm))
      names.add(m[1]);
  for (const file of ['src/env.ts', 'src/types.ts']) {
    const path = join(root, dir, file);
    if (!existsSync(path)) continue;
    for (const m of readFileSync(path, 'utf8').matchAll(
      /^\s+(?:readonly )?([A-Z][A-Z0-9_]+)\??: string/gm,
    ))
      names.add(m[1]);
  }
  if (dir.endsWith('/apps/router')) {
    // A router's env is the shared RouterEnv; its origins are vars, its secrets end in SECRET, KEY or TOKEN.
    for (const m of read('packages/sites/src/app-router.ts').matchAll(
      /^\s+([A-Z][A-Z0-9_]+)\??: string/gm,
    ))
      if (/(SECRET|KEY|TOKEN)$/.test(m[1])) names.add(m[1]);
  }
  if (dir === 'liveworkspace/apps/mcp') {
    // `${binding}_TELEMETRY_KEY` per app binding (src/env.ts PerApp), from the app list itself.
    for (const m of read('liveworkspace/apps/mcp/src/apps.ts').matchAll(/binding: '([A-Z]+)'/g))
      names.add(`${m[1]}_TELEMETRY_KEY`);
  }
  return names;
}

/** The secrets a Worker's files name: what they name, less its vars and the names that are never secrets. */
function secretsNamedBy(dir, root = ROOT) {
  const toml = readAt(root, join(dir, 'wrangler.toml'));
  const plain = new Set([...wranglerVars(toml), ...hostedVars(dir, root), ...PLAIN]);
  return [...namedIn(dir, root)].filter((name) => !plain.has(name)).sort();
}

const byWorker = holdersByWorker();
const manifestNames = (worker) => (byWorker.get(worker) ?? []).map((x) => x.holder.name).sort();

test('every Worker folder in the manifest has a wrangler.toml', () => {
  for (const [id, dir] of Object.entries(WORKERS))
    assert.ok(existsSync(join(ROOT, dir, 'wrangler.toml')), id);
});

test('every holder names a Worker in the manifest', () => {
  for (const secret of SECRETS)
    for (const h of secret.holders) assert.ok(WORKERS[h.worker], `${secret.id}: ${h.worker}`);
});

test("each Worker's code and .dev.vars.example name exactly the manifest's secrets on it", () => {
  for (const [id, dir] of Object.entries(WORKERS)) {
    assert.deepEqual(secretsNamedBy(dir), manifestNames(id), `${id} (${dir})`);
  }
});

test('a Worker with no secret holds none in the manifest, and its files name none', () => {
  for (const top of [...APPS, 'liveworkspace']) {
    for (const app of readdirSync(join(ROOT, top, 'apps'))) {
      const dir = `${top}/apps/${app}`;
      if (!existsSync(join(ROOT, dir, 'wrangler.toml'))) continue;
      if (Object.values(WORKERS).includes(dir)) continue;
      assert.deepEqual(secretsNamedBy(dir), [], `${dir} names secrets the manifest lacks`);
    }
  }
});

test('the scan catches a secret in code or .dev.vars.example, and leaves vars out', () => {
  const root = mkdtempSync(join(tmpdir(), 'service-keys-'));
  const dir = 'demo/apps/api';
  mkdirSync(join(root, dir, 'src'), { recursive: true });
  writeFileSync(
    join(root, dir, 'wrangler.toml'),
    'name = "demo"\n[vars]\nAPP_URL = "x"\n[env.staging.vars]\nSTAGE = "y"\n',
  );
  writeFileSync(
    join(root, dir, '.dev.vars.example'),
    'APP_URL=x\nNEW_SERVICE_KEY=dev\n# OPTIONAL_TOKEN=\n',
  );
  writeFileSync(
    join(root, dir, 'src/types.ts'),
    'export type Env = {\n  STAGE: string;\n  CODE_ONLY_KEY?: string;\n  BUILD_ID?: string;\n};\n',
  );
  writeFileSync(
    join(root, dir, 'hosted-vars.json'),
    '{"environments":{"production":{"HOSTED":"z"}}}',
  );
  assert.deepEqual(secretsNamedBy(dir, root), [
    'CODE_ONLY_KEY',
    'NEW_SERVICE_KEY',
    'OPTIONAL_TOKEN',
  ]);
});

test('ids are unique, a Worker holds a name once, and every secret is well formed', () => {
  const ids = SECRETS.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const [worker, held] of byWorker) {
    const names = held.map((x) => x.holder.name);
    assert.equal(new Set(names).size, names.length, worker);
  }
  for (const s of SECRETS) {
    assert.ok(['internal', 'pasted', 'manual'].includes(s.kind), s.id);
    for (const h of s.holders)
      assert.ok(!h.name.endsWith('_NEXT'), `${s.id}: a held name never ends in _NEXT`);
    if (rotates(s)) {
      // A rotatable key is shared: someone sends it and someone receives it.
      assert.ok(s.holders.some((h) => h.sends) && s.holders.some((h) => h.receives), s.id);
    }
  }
});

test("the card's exclusions never rotate", () => {
  const kept = (worker, name) =>
    SECRETS.find((s) => s.holders.some((h) => h.worker === worker && h.name === name));
  for (const [worker, name] of [
    ['accounts', 'BETTER_AUTH_SECRET'],
    ['accounts', 'VAPID_PUBLIC_KEY'],
    ['accounts', 'VAPID_PRIVATE_KEY'],
    ['accounts', 'AI_KEY_SECRET'],
    ['liveknowledge-api', 'AI_KEY_SECRET'],
    ['drive', 'DRIVE_TOKEN_KEY'],
    ['index', 'GRANT_SIGNING_KEY'],
    ['index', 'WEBHOOK_KEY'],
    ['subscription', 'ACCOUNTS_CLIENT_SECRET'],
    ['livediagram-api', 'ACCOUNTS_CLIENT_SECRET'],
    ['subscription', 'STRIPE_SECRET_KEY'],
  ])
    assert.equal(rotates(kept(worker, name)), false, `${worker} ${name}`);
});

test('the one MCP holds a telemetry key for each app it runs', () => {
  for (const app of MCP_APPS)
    assert.ok(manifestNames('mcp').includes(`${app.toUpperCase()}_TELEMETRY_KEY`), app);
});

// A Worker that sends and receives one key reads it through withServiceKeys in phase 2 of a rotation: its default
// export goes through serviceKeysHandler, and every Durable Object class its entry exports through serviceKeysObject.
test('every Worker that both sends and receives a key passes its env through the wrapper', () => {
  const wrapped = wrappedWorkers();
  assert.deepEqual(
    wrapped,
    [
      'accounts',
      'community',
      'export',
      'index',
      ...APPS.map((a) => `${a}-api`).sort(),
      'media',
      'subscription',
    ].sort(),
  );
  for (const worker of wrapped) {
    const dir = WORKERS[worker];
    const main = read(join(dir, 'wrangler.toml')).match(/^main\s*=\s*"([^"]+)"/m)[1];
    const entry = read(join(dir, main));
    assert.match(entry, /export default serviceKeysHandler\(/, `${worker}: default export`);
    const classes = [
      ...read(join(dir, 'wrangler.toml')).matchAll(/class_name\s*=\s*"([A-Za-z]+)"/g),
    ].map((m) => m[1]);
    for (const name of new Set(classes))
      assert.match(
        entry,
        new RegExp(`export const ${name} = serviceKeysObject\\(`),
        `${worker}: Durable Object ${name}`,
      );
  }
});
