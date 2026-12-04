// The panel's sections as Explorer views and back: the pane's view, which the shared menus read, and where a view
// they ask for sits in the panel.

import type { ExplorerView } from '../views';
import { isSpaceSection, type LibraryTab, type PanelSection } from './sections';

/** The pane's view: a space's Library page while its Library is open in the pane (`library`), else its place. */
export function paneView(
  section: PanelSection,
  folderId: string | null,
  library: LibraryTab | null = null,
): ExplorerView {
  if (library && isSpaceSection(section)) {
    if (section.kind === 'offline') return { kind: 'trash', offline: true };
    const team = section.kind === 'team' ? section.id : null;
    return team ? { kind: library, team } : { kind: library };
  }
  switch (section.kind) {
    case 'mine':
      return folderId ? { kind: 'folder', id: folderId } : { kind: 'all' };
    case 'team':
      return folderId
        ? { kind: 'team', id: section.id, folderId }
        : { kind: 'team', id: section.id };
    default:
      return { kind: section.kind };
  }
}

/** The space section a team (or none, My Work) is. */
const spaceSection = (team: string | null | undefined): PanelSection =>
  team ? { kind: 'team', id: team } : { kind: 'mine' };

// Where a view the shared menus ask for sits in the panel, or null for one only the Explorer page shows. A space's
// Library page opens that space's Library on its tab.
export function sectionOfView(
  v: ExplorerView,
): { section: PanelSection; folderId: string | null; libraryTab?: LibraryTab } | null {
  switch (v.kind) {
    case 'gallery':
    case 'shape-libraries':
    case 'walkthroughs':
      return { section: spaceSection(v.team), folderId: null, libraryTab: v.kind };
    case 'trash':
      return {
        section: v.offline ? { kind: 'offline' } : spaceSection(v.team),
        folderId: null,
        libraryTab: 'trash',
      };
    case 'home':
    case 'inbox':
    case 'shared':
    case 'offline':
    case 'archived':
      return { section: { kind: v.kind }, folderId: null };
    case 'all':
      return { section: { kind: 'mine' }, folderId: null };
    case 'folder':
      return { section: { kind: 'mine' }, folderId: v.id };
    case 'team':
      return { section: { kind: 'team', id: v.id }, folderId: v.folderId ?? null };
    default:
      return null;
  }
}
