// Tab-folder membership reporting (docs/specs/006-document/tab-folders.md + docs/specs/017-telemetry/telemetry.md).
//
// These assertions are about the exact (category, action, type) triple, which
// is not a stylistic detail: a dashboard metric card selects rows by an exact
// `type` match where `null` is a value, so an untyped `Tab·Created` from a
// folder operation lands in the headline "Tabs Created" card and inflates a
// count of tabs with a count of folders. Pinning the triple is the only thing
// standing between that and a public number nobody can reconcile.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const track = vi.fn<typeof import('@/lib/telemetry').track>();
vi.mock('@/lib/telemetry', () => ({
  track: (...args: Parameters<typeof track>) => track(...args),
}));

import { configureWorkbench } from '@liveworkspace/workbench/bindings';
import { testBindings } from '@liveworkspace/workbench/lib/testing/bindings';
import { useTabFolders } from './useTabFolders';

// The folder moves report through the workbench's telemetry binding, which the editor binds to its own
// track at startup (lib/workbench-bindings.ts); bind it to the same mock here.
beforeEach(() => {
  track.mockReset();
  configureWorkbench(
    testBindings({ track: (category, action, type) => track(category, action, type) }),
  );
});

// useTabFolders holds no React state of its own (it returns closures over the
// deps object), so the folder-lifecycle events can be driven directly without a
// renderer. Only the telemetry triples are asserted here — the membership
// mutation itself belongs to normalizeFolderOrder, tested in the document package.
describe('useTabFolders folder lifecycle', () => {
  const tabs = [
    { id: 't1', name: 'One', elements: [] },
    { id: 't2', name: 'Two', elements: [], folder: 'Research' },
  ] as unknown as Parameters<typeof useTabFolders>[0]['tabs'];

  // Named as a hook so react-hooks/rules-of-hooks accepts the call site; it is
  // one, it just happens to be exercised without a renderer.
  const useFolderActions = () => useTabFolders({ tabs, commitTabs: () => {} });

  it('a brand-new folder name emits the folder creation AND the tab move', () => {
    useFolderActions().moveTabToFolder('t1', 'Archive');
    expect(track.mock.calls).toEqual([
      ['Folder', 'Created', 'Tab'],
      ['Tab', 'Moved', 'Folder'],
    ]);
  });

  it('an existing folder name emits only the tab move', () => {
    useFolderActions().moveTabToFolder('t1', 'Research');
    expect(track.mock.calls).toEqual([['Tab', 'Moved', 'Folder']]);
  });

  it('renaming a folder is a Folder event, not a Tab one', () => {
    useFolderActions().renameFolder('Research', 'Archive');
    expect(track.mock.calls).toEqual([['Folder', 'Renamed', 'Tab']]);
  });

  // The Organise dialog's folder editor (Work Tracker 1566): a new name and a colour land in one commit, one undo step.
  it('renames and recolours a folder in one commit, and keeps the colour when none is given', () => {
    const commits: ((ts: typeof tabs) => typeof tabs)[] = [];
    const useRecorded = () => useTabFolders({ tabs, commitTabs: (map) => commits.push(map) });
    const actions = useRecorded();
    actions.renameFolder('Research', 'Archive', 'violet');
    actions.renameFolder('Research', 'Archive');
    expect(commits).toHaveLength(2);
    const both = commits[0]!(tabs) as unknown as { folder?: string; folderColor?: string }[];
    expect(both[1]).toMatchObject({ folder: 'Archive', folderColor: 'violet' });
    const nameOnly = commits[1]!(tabs) as unknown as { folder?: string; folderColor?: string }[];
    expect(nameOnly[1]).toMatchObject({ folder: 'Archive' });
    expect(nameOnly[1]!.folderColor).toBeUndefined();
  });

  it('taking a tab out of its folder is a typed Tab removal', () => {
    useFolderActions().removeTabFromFolder('t2');
    expect(track.mock.calls).toEqual([['Tab', 'Removed', 'Folder']]);
  });

  it('a no-op (already in that folder) emits nothing', () => {
    useFolderActions().moveTabToFolder('t2', 'Research');
    useFolderActions().moveTabToFolder('t1', '   ');
    expect(track).not.toHaveBeenCalled();
  });
});
