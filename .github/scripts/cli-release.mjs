// Publishes the one CLI, the npm package `liveworkspace` (workspace @liveworkspace/cli, liveworkspace/docs/specs/023-cli/cli.md "Publishing"), when it changed.
// Deploy Production runs it after the Workers are live; the owner runs it once by hand for the very first publish.
//
//   node .github/scripts/cli-release.mjs [--dry-run]
//
// It builds the package at the version npm holds as `latest` and compares every file with that version's tarball.
// The same bytes: nothing to publish. Different: it builds again as the next patch and publishes that. A higher
// version in liveworkspace/apps/cli/package.json (a minor or major step made in a pull request) is published as
// written, and so is the first version when npm holds none: by hand, signed in to npm, since npm sets up trusted
// publishing only on a package that exists (in Actions it then publishes nothing and says so). In GitHub Actions the
// publish carries npm provenance through trusted publishing (OIDC), so no token is needed.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const APP = join(ROOT, 'liveworkspace/apps/cli');
const DIST = join(APP, 'dist');
const REGISTRY = 'https://registry.npmjs.org';
// The name npm knows the package by (packages/cli-kit/src/suite.ts `npmPackage`, which a test keeps equal).
export const NPM_NAME = 'liveworkspace';

const parse = (v) => v.split('.').map(Number);

// Semver order of two x.y.z versions: negative, zero or positive.
export function compareVersions(a, b) {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export const nextPatch = (v) => {
  const [major, minor, patch] = parse(v);
  return `${major}.${minor}.${patch + 1}`;
};

// What to do, from the source version, what npm holds (null: nothing yet) and, when the source is not ahead,
// whether a build at npm's version came out the same.
export function decide({ source, published, same }) {
  if (published === null) return { publish: true, version: source, why: 'first publish' };
  if (compareVersions(source, published) > 0)
    return { publish: true, version: source, why: `package.json is ahead of npm (${published})` };
  if (same) return { publish: false, version: published, why: `no change since ${published}` };
  return { publish: true, version: nextPatch(published), why: `changed since ${published}` };
}

// Every file under `dir`, by its path from `dir`, as its SHA-256.
export function treeOf(dir) {
  const files = {};
  const walk = (at) => {
    for (const name of readdirSync(at)) {
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path);
      else
        files[relative(dir, path)] = createHash('sha256').update(readFileSync(path)).digest('hex');
    }
  };
  walk(dir);
  return files;
}

// The paths that differ between two trees: added, removed or changed.
export function differences(a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();
}

// The files `npm pack` would put in the package: what the published tarball is compared with.
function packedTree() {
  const out = mkdtempSync(join(tmpdir(), 'cli-pack-'));
  const [{ filename }] = JSON.parse(
    execFileSync('npm', ['pack', '--json', '--pack-destination', out], {
      cwd: DIST,
      encoding: 'utf8',
    }),
  );
  return untar(join(out, filename));
}

function untar(file) {
  const dir = mkdtempSync(join(tmpdir(), 'cli-tree-'));
  execFileSync('tar', ['-xzf', file, '-C', dir]);
  return treeOf(join(dir, 'package'));
}

async function publishedOf(name, fetchImpl) {
  const res = await fetchImpl(`${REGISTRY}/${name.replaceAll('/', '%2F')}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`[cli-release] npm answered ${res.status} for ${name}`);
  const doc = await res.json();
  const latest = doc['dist-tags']?.latest;
  return latest ? { version: latest, tarball: doc.versions[latest].dist.tarball } : null;
}

async function publishedTree(tarball, fetchImpl) {
  const res = await fetchImpl(tarball);
  if (!res.ok) throw new Error(`[cli-release] could not download ${tarball} (${res.status})`);
  const file = join(mkdtempSync(join(tmpdir(), 'cli-published-')), 'package.tgz');
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return untar(file);
}

const build = (version) =>
  execFileSync('node', ['scripts/build.mjs'], {
    cwd: APP,
    stdio: 'inherit',
    env: { ...process.env, CLI_RELEASE_VERSION: version },
  });

export async function main({
  argv = process.argv.slice(2),
  env = process.env,
  fetchImpl = fetch,
  steps = {
    build,
    packedTree,
    publish: (args) => execFileSync('npm', args, { cwd: DIST, stdio: 'inherit' }),
  },
  log = console.log,
} = {}) {
  const dryRun = argv.includes('--dry-run');
  const { version: source } = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8'));
  const name = NPM_NAME;
  const published = await publishedOf(name, fetchImpl);
  let same = false;
  if (published && compareVersions(source, published.version) <= 0) {
    steps.build(published.version);
    const changed = differences(
      steps.packedTree(),
      await publishedTree(published.tarball, fetchImpl),
    );
    same = changed.length === 0;
    if (!same)
      log(`[cli-release] changed since ${published.version}: ${changed.slice(0, 20).join(', ')}`);
  }
  // npm sets up trusted publishing only on a package that exists, so the first version is the owner's, by hand.
  if (!published && env.GITHUB_ACTIONS === 'true') {
    const why = `${name} is not on npm yet: publish ${source} once by hand, then trust this workflow`;
    log(`[cli-release] ${why}`);
    if (env.GITHUB_STEP_SUMMARY)
      appendFileSync(env.GITHUB_STEP_SUMMARY, `### ${name}\n\nNothing published: ${why}.\n`);
    return { publish: false, version: source, why };
  }
  const plan = decide({ source, published: published?.version ?? null, same });
  log(
    `[cli-release] ${name}: ${plan.why}; ${plan.publish ? `publishing ${plan.version}` : 'nothing to publish'}`,
  );
  if (plan.publish) {
    steps.build(plan.version);
    const args = ['publish', '--access', 'public'];
    if (env.GITHUB_ACTIONS === 'true') args.push('--provenance');
    if (dryRun) args.push('--dry-run');
    steps.publish(args);
  }
  if (env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      env.GITHUB_STEP_SUMMARY,
      `### ${name}\n\n${plan.publish ? `${dryRun ? 'Would publish' : 'Published'} **${plan.version}**` : 'Nothing to publish'}: ${plan.why}.\n`,
    );
  return plan;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
