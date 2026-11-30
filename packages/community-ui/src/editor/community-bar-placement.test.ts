import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Where every editor draws the Community bar (liveworkspace/docs/specs/022-interface-design/blueprints/action-parity.md
// "Where it sits"): it leads the header handed to SplitViewFrame, so the zero-height header layer, and the corner
// card hanging from it, start below the bar. A bar drawn after `{headerInColumn}` sat under the corner card
// (Work Tracker 1546).
const EDITOR_VIEWS = [
  'livediagram/apps/editor/app/document/[id]/EditorView.tsx',
  'livedesign/apps/live/app/design/[id]/EditorView.tsx',
  'livedocuments/apps/editor/app/document/[id]/EditorView.tsx',
  'livehuddle/apps/editor/app/document/[id]/EditorView.tsx',
  'liveknowledge/apps/editor/app/document/[id]/EditorView.tsx',
  'liveplanner/apps/editor/app/project/[id]/EditorView.tsx',
];

// The repo root: the nearest folder up from where the suite runs that holds the pnpm workspace.
const repoRoot = (from: string): string =>
  existsSync(join(from, 'pnpm-workspace.yaml')) || dirname(from) === from
    ? from
    : repoRoot(dirname(from));
const REPO = repoRoot(process.cwd());
const source = (path: string) => readFileSync(join(REPO, path), 'utf8');

describe('the Community bar in every editor', () => {
  for (const path of EDITOR_VIEWS)
    it(`${path} draws it ahead of the header, not under it`, () => {
      const text = source(path);
      const bar = text.indexOf('<CommunityBar');
      const frameHeader = text.indexOf('header={', text.indexOf('<SplitViewFrame'));
      const header = text.indexOf('{header}', frameHeader);
      expect(bar, 'a CommunityBar').toBeGreaterThan(-1);
      // Inside SplitViewFrame's header prop, before the header itself.
      expect(frameHeader).toBeGreaterThan(-1);
      expect(bar).toBeGreaterThan(frameHeader);
      expect(bar).toBeLessThan(header);
      // Once only: never also in the column, after the header layer.
      expect(text.indexOf('<CommunityBar', bar + 1)).toBe(-1);
    });
});
