// The one CLI as a publishable package (docs/specs/023-cli/cli.md, blueprint CLI-S2): one ESM entry per command
// (`liveworkspace` and each app's own) sharing chunks, so a command loads only the app it runs; every workspace package
// and dependency bundled for Node 22 and later; beside them the package.json npm publishes, the licence, the user
// README and the notices of every bundled package, read from esbuild's metafile; and the PNG renderer's wasm and font,
// which only a render reads, with the font's licence. A bundled package without a licence fails the build.
//
// CLI_RELEASE_VERSION, when set, is the version built in and written to package.json (the release script sets it);
// otherwise package.json's.

import { build } from 'esbuild';
import { chmod, copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SUITE } from '../../../../packages/cli-kit/src/suite.ts';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(app, '../../..');
const dist = join(app, 'dist');

export const COMMANDS = [
  'liveworkspace',
  'livediagram',
  'liveplanner',
  'livedocuments',
  'livedesign',
  'liveknowledge',
];

const source = JSON.parse(await readFile(join(app, 'package.json'), 'utf8'));
const version = process.env.CLI_RELEASE_VERSION?.trim() || source.version;
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`[cli-build] ${version} is not x.y.z`);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const result = await build({
  entryPoints: Object.fromEntries(COMMANDS.map((c) => [c, join(app, `src/bin/${c}.ts`)])),
  outdir: dist,
  outExtension: { '.js': '.mjs' },
  chunkNames: 'chunk-[hash]',
  splitting: true,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  define: { __LIVEWORKSPACE_CLI_VERSION__: JSON.stringify(version) },
  // Each bin carries its shebang; esbuild keeps it on the first line. The notices travel in THIRD_PARTY_LICENSES.
  legalComments: 'none',
  metafile: true,
  absWorkingDir: app,
  logLevel: 'warning',
});
for (const c of COMMANDS) await chmod(join(dist, `${c}.mjs`), 0o755);

// The PNG renderer's files, under the names the CLI reads them by (CLI31), beside the entries and the chunks: the
// reader resolves them next to its own module.
const requireHere = createRequire(import.meta.url);
const requireApp = createRequire(join(root, 'livediagram/apps/cli/package.json'));
const fonts = dirname(requireApp.resolve('@liveworkspace/render-png/fonts/Inter-Regular.ttf'));
const ASSETS = [
  { from: requireHere.resolve('@resvg/resvg-wasm/index_bg.wasm'), to: 'resvg.wasm' },
  { from: join(fonts, 'Inter-Regular.ttf'), to: 'Inter-Regular.ttf' },
  { from: join(fonts, 'Inter-Bold.otf'), to: 'Inter-Bold.otf' },
  { from: join(fonts, 'Inter-OFL.txt'), to: 'Inter-OFL.txt' },
];
for (const { from, to } of ASSETS) await copyFile(from, join(dist, to));
const assetNames = ASSETS.map(({ from }) => from.split('/').at(-1));

// The package directory holding a bundled file: the nearest node_modules/<name> or node_modules/@scope/<name>.
function packageDirOf(input) {
  const parts = input.split('/');
  const at = parts.lastIndexOf('node_modules');
  if (at === -1) return null;
  const length = parts[at + 1]?.startsWith('@') ? 3 : 2;
  return resolve(app, parts.slice(0, at + length).join('/'));
}

const LICENCE_FILE = /^(licen[cs]e|copying|notice)(\.|$)/i;

async function noticeOf(dir) {
  const pkg = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8'));
  const licence = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type;
  if (!licence)
    throw new Error(`[cli-build] ${pkg.name} declares no licence (${relative(root, dir)})`);
  const files = (await readdir(dir)).filter((name) => LICENCE_FILE.test(name)).sort();
  const texts = await Promise.all(files.map((name) => readFile(join(dir, name), 'utf8')));
  return { name: pkg.name, version: pkg.version, licence, text: texts.join('\n\n').trim() };
}

const dirs = [
  ...new Set(Object.keys(result.metafile.inputs).map(packageDirOf).filter(Boolean)),
].sort();
const notices = (await Promise.all(dirs.map(noticeOf))).sort((a, b) =>
  a.name.localeCompare(b.name),
);

// Third-party material vendored into our own source (Lucide and Feather geometry, ...): each app's licences table,
// matched on the repo paths the bundle took in, once each. The texts are the monorepo's one pool.
const inputs = new Set(
  Object.keys(result.metafile.inputs).map((input) => relative(root, resolve(app, input))),
);
const APPS = COMMANDS.slice(1);
const works = new Map();
for (const product of APPS) {
  const { EMBEDDED_WORKS } = await import(
    join(root, product, 'packages/licences/src/embedded-works.ts')
  );
  for (const w of EMBEDDED_WORKS) {
    const sources = 'sources' in w.trigger ? w.trigger.sources.map((s) => `${product}/${s}`) : [];
    const hit =
      'sources' in w.trigger
        ? sources.some((s) => inputs.has(s))
        : assetNames.some((name) => w.trigger.assets.test(name));
    if (hit && !works.has(w.id)) works.set(w.id, w);
  }
}
const pool = join(root, 'packages/licences/texts');
const embedded = await Promise.all(
  [...works.values()].map(async (w) => ({
    name: `${w.name} (${w.carrier})`,
    version: w.version,
    licence: w.licence,
    text: (await Promise.all(w.texts.map((t) => readFile(join(pool, t.file), 'utf8'))))
      .join('\n\n')
      .trim(),
  })),
);
embedded.sort((a, b) => a.name.localeCompare(b.name));
notices.push(...embedded);
const rule = '-'.repeat(78);
await writeFile(
  join(dist, 'THIRD_PARTY_LICENSES'),
  [
    'liveworkspace bundles the following open-source packages. Their licences ask for these notices to travel with it.',
    ...notices.map(
      (n) =>
        `${rule}\n${n.name} ${n.version} (${n.licence})\n\n${n.text || `Licensed under ${n.licence}.`}`,
    ),
  ].join('\n\n') + '\n',
);

await writeFile(
  join(dist, 'package.json'),
  `${JSON.stringify(
    {
      // Published unscoped (docs/specs/023-cli/cli.md "Publishing"); the workspace package is @liveworkspace/cli.
      name: SUITE.npmPackage,
      version,
      description:
        'Read, build, edit and discuss your liveworkspace diagrams, plans, docs, designs and knowledgebases from the terminal.',
      license: 'MIT',
      type: 'module',
      bin: Object.fromEntries(COMMANDS.map((c) => [c, `${c}.mjs`])),
      files: [
        '*.mjs',
        ...ASSETS.map(({ to }) => to),
        'README.md',
        'LICENSE',
        'THIRD_PARTY_LICENSES',
      ],
      engines: { node: '>=22' },
      homepage: 'https://www.liveworkspace.app',
      repository: {
        type: 'git',
        url: 'git+https://github.com/livediagram-app/livediagram.app.git',
        directory: 'liveworkspace/apps/cli',
      },
      bugs: 'https://github.com/livediagram-app/livediagram.app/issues',
      keywords: ['cli', 'agents', 'liveworkspace', 'diagram', 'planner', 'knowledgebase'],
    },
    null,
    2,
  )}\n`,
);
await copyFile(join(root, 'LICENSE'), join(dist, 'LICENSE'));
await copyFile(join(app, 'PACKAGE_README.md'), join(dist, 'README.md'));
console.info(
  `[cli-build] dist ready: ${SUITE.npmPackage} ${version}, ${notices.length - embedded.length} bundled packages and ${embedded.length} embedded works noticed`,
);
