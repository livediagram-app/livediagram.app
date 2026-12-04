import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  APP,
  NPM_NAME,
  compareVersions,
  decide,
  differences,
  main,
  nextPatch,
  treeOf,
} from './cli-release.mjs';

const SOURCE = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).version;

test('orders versions and steps the patch', () => {
  assert.ok(compareVersions('0.4.0', '0.3.9') > 0);
  assert.ok(compareVersions('0.4.0', '0.10.0') < 0);
  assert.equal(compareVersions('1.2.3', '1.2.3'), 0);
  assert.equal(nextPatch('0.4.9'), '0.4.10');
});

test('publishes the first version, a version ahead of npm, and a change as the next patch', () => {
  assert.deepEqual(decide({ source: '0.4.0', published: null, same: false }), {
    publish: true,
    version: '0.4.0',
    why: 'first publish',
  });
  assert.equal(decide({ source: '0.5.0', published: '0.4.7', same: true }).version, '0.5.0');
  assert.deepEqual(decide({ source: '0.4.0', published: '0.4.7', same: true }), {
    publish: false,
    version: '0.4.7',
    why: 'no change since 0.4.7',
  });
  assert.equal(decide({ source: '0.4.0', published: '0.4.7', same: false }).version, '0.4.8');
});

test('names the files that were added, removed or changed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tree-'));
  mkdirSync(join(dir, 'sub'));
  writeFileSync(join(dir, 'a.mjs'), 'a');
  writeFileSync(join(dir, 'sub', 'b.txt'), 'b');
  const before = treeOf(dir);
  assert.deepEqual(Object.keys(before).sort(), ['a.mjs', 'sub/b.txt']);
  writeFileSync(join(dir, 'a.mjs'), 'A');
  writeFileSync(join(dir, 'c.mjs'), 'c');
  assert.deepEqual(differences(before, treeOf(dir)), ['a.mjs', 'c.mjs']);
  assert.deepEqual(differences(before, before), []);
});

// A registry holding `latest` (or nothing), whose tarball holds `files`.
function registry(latest, files) {
  const dir = mkdtempSync(join(tmpdir(), 'reg-'));
  mkdirSync(join(dir, 'package'));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, 'package', name), text);
  execFileSync('tar', ['-czf', join(dir, 'p.tgz'), '-C', dir, 'package']);
  const tgz = readFileSync(join(dir, 'p.tgz'));
  return async (url) => {
    if (url === 'https://registry.npmjs.org/liveworkspace')
      return latest
        ? Response.json({
            'dist-tags': { latest },
            versions: { [latest]: { dist: { tarball: 'https://t/p.tgz' } } },
          })
        : new Response('', { status: 404 });
    if (url === 'https://t/p.tgz') return new Response(tgz);
    return new Response('', { status: 500 });
  };
}

function run({ latest, published = {}, packed = {}, env = {}, argv = [] }) {
  const built = [];
  const published_ = [];
  const lines = [];
  const summary = join(mkdtempSync(join(tmpdir(), 'sum-')), 'summary.md');
  return main({
    argv,
    env: { GITHUB_STEP_SUMMARY: summary, ...env },
    fetchImpl: registry(latest, published),
    steps: {
      build: (v) => built.push(v),
      packedTree: () => Object.fromEntries(Object.entries(packed).map(([k, v]) => [k, v])),
      publish: (args) => published_.push(args),
    },
    log: (line) => lines.push(line),
  }).then((plan) => ({
    plan,
    built,
    published: published_,
    lines,
    summary: readFileSync(summary, 'utf8'),
  }));
}

test('publishes the first version by hand without comparing anything', async () => {
  const r = await run({ latest: null });
  assert.equal(r.plan.version, SOURCE);
  assert.deepEqual(r.built, [SOURCE]);
  assert.deepEqual(r.published, [['publish', '--access', 'public']]);
  assert.match(r.summary, new RegExp(`Published \\*\\*${SOURCE}\\*\\*: first publish`));
});

test('leaves the first version to the owner in Actions, and says so', async () => {
  const r = await run({ latest: null, env: { GITHUB_ACTIONS: 'true' } });
  assert.equal(r.plan.publish, false);
  assert.deepEqual(r.built, []);
  assert.deepEqual(r.published, []);
  assert.match(r.summary, /Nothing published: liveworkspace is not on npm yet/);
});

test('publishes with provenance in Actions', async () => {
  const r = await run({
    latest: '9.0.0',
    published: { 'a.mjs': 'x' },
    packed: { 'a.mjs': 'different' },
    env: { GITHUB_ACTIONS: 'true' },
  });
  assert.deepEqual(r.published, [['publish', '--access', 'public', '--provenance']]);
});

test('publishes nothing when the build at npm’s version has the same files', async () => {
  const files = { 'liveworkspace.mjs': 'x' };
  const tree = { 'liveworkspace.mjs': await sha('x') };
  const r = await run({ latest: '9.0.0', published: files, packed: tree });
  assert.deepEqual(r.built, ['9.0.0']);
  assert.deepEqual(r.published, []);
  assert.match(r.summary, /Nothing to publish: no change since 9\.0\.0/);
});

test('publishes the next patch when a file changed, as a dry run when asked', async () => {
  const r = await run({
    latest: '9.0.0',
    published: { 'liveworkspace.mjs': 'x' },
    packed: { 'liveworkspace.mjs': await sha('y') },
    argv: ['--dry-run'],
  });
  assert.deepEqual(r.built, ['9.0.0', '9.0.1']);
  assert.deepEqual(r.published, [['publish', '--access', 'public', '--dry-run']]);
  assert.ok(r.lines.some((l) => l.includes('changed since 9.0.0: liveworkspace.mjs')));
  assert.match(r.summary, /Would publish \*\*9\.0\.1\*\*/);
});

test('refuses a registry that fails', async () => {
  await assert.rejects(
    main({
      argv: [],
      env: {},
      fetchImpl: async () => new Response('', { status: 503 }),
      log: () => {},
    }),
    /npm answered 503/,
  );
});

async function sha(text) {
  const { createHash } = await import('node:crypto');
  return createHash('sha256').update(text).digest('hex');
}

test('publishes under the name the CLI kit gives the package', () => {
  const suite = readFileSync(join(APP, '../../../packages/cli-kit/src/suite.ts'), 'utf8');
  assert.match(suite, new RegExp(`npmPackage: '${NPM_NAME}'`));
});
