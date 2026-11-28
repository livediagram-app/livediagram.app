import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The editor builds with the React Compiler (next.config.ts), which memoises what a component computes by the values
// it reads. A store subscribed only to re-render (`useSyncExternalStore(...)` with its value thrown away) does re-render,
// but a call that reads the store's module state is cached by its arguments and keeps its old answer. So every
// subscription keeps its value, for the code that reads the store to take as an argument (QA 2026-11-28: the selection
// toolbar over a Room Sign just added stayed over its footprint, on the sign, because the model boxes' read was
// cached from before the sign's model existed; lib/real-3d/real-3d-pick.ts real3DCornersOf).

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const DIRS = ['app', 'components', 'hooks', 'lib'];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('store reads under the React Compiler', () => {
  it('keeps the value of every useSyncExternalStore subscription', () => {
    const bare = DIRS.flatMap((d) => sources(join(ROOT, d))).flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .flatMap((line, i) =>
          /^\s*useSyncExternalStore\(/.test(line) ? [`${path.slice(ROOT.length)}:${i + 1}`] : [],
        ),
    );
    expect(bare).toEqual([]);
  });
});
