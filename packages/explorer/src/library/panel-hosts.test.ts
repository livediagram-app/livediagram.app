// Every editor's Explorer panel hands the package each space's Library pages (one-explorer.md "The editor's panel"), so
// a team's Library in the panel lists what liveworkspace.app's Explorer lists for that team, not its Trash alone.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The package's tests run from its folder (jsdom's import.meta.url is no file URL).
const repo = resolve(process.cwd(), '../..') + '/';

const HOSTS = [
  'livediagram/apps/editor/components/panels/Explorer.tsx',
  'livehuddle/apps/editor/components/panels/Explorer.tsx',
  'liveplanner/apps/editor/components/panels/Explorer.tsx',
  'livedesign/apps/live/components/panels/Explorer.tsx',
  'livedocuments/apps/editor/components/panels/Explorer.tsx',
  'liveknowledge/apps/editor/components/panels/Explorer.tsx',
];

describe("every editor's Explorer panel", () => {
  it.each(HOSTS)('%s passes its per-space Library hosts', (path) => {
    const source = readFileSync(repo + path, 'utf8');
    const panel = source.slice(source.indexOf('<ExplorerPanel'));
    // Either the app's whole `appLibraryHosts` spread, `spaces` among them, or `spaces` by name.
    expect(panel).toMatch(/\{\.\.\.explorerLibrary\}|spaces=\{[\w.]+\.spaces\}/);
  });
});
