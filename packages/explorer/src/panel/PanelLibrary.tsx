'use client';

// A space's Library in the editor panel's pane (one-explorer.md "A space's Library", "The editor's panel"): the
// space's pages as tabs over one view, each where the host keeps it for that space, then its Trash. Offline's
// Library is its Trash alone, so it has no tabs.

import { useExplorer } from '../explorer/context';
import { useSpaceHosts } from '../library/context';
import { GalleryPane } from '../library/GalleryPane';
import { ShapeLibrariesPane } from '../library/ShapeLibrariesPane';
import { ImageIcon, ShapesIcon, WalkthroughIcon } from '../ui/library-icons';
import { TrashIcon } from '../ui/icons';
import { WalkthroughsContent } from '../library/WalkthroughsPane';
import { SIDEBAR_LABELS } from '../views';
import type { SpaceLibraryHosts } from '../library/types';
import type { LibraryTab, SpaceSection } from './sections';
import { OfflineTrashSection, TrashSection } from './TrashSection';

/** The space's tabs, in the sidebar's order: the pages the host keeps for it, then its Trash. */
export function libraryTabs(hosts: SpaceLibraryHosts, offline = false): LibraryTab[] {
  if (offline) return ['trash'];
  return [
    ...(hosts.gallery ? (['gallery'] as const) : []),
    ...(hosts.shapeLibraries ? (['shape-libraries'] as const) : []),
    ...(hosts.walkthroughs ? (['walkthroughs'] as const) : []),
    'trash',
  ];
}

const TAB_ICON = {
  gallery: ImageIcon,
  'shape-libraries': ShapesIcon,
  walkthroughs: WalkthroughIcon,
  trash: TrashIcon,
} as const;
const TAB_LABEL = {
  gallery: SIDEBAR_LABELS.gallery,
  'shape-libraries': SIDEBAR_LABELS.shapeLibraries,
  walkthroughs: SIDEBAR_LABELS.walkthroughs,
  trash: SIDEBAR_LABELS.trash,
} as const;

/** The tab strip: the tabs share its width and wrap onto a second row where they don't fit, never scroll. */
export const TAB_STRIP = 'flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800';

export function PanelLibrary({
  space,
  tab,
  setTab,
}: {
  space: SpaceSection;
  tab: LibraryTab;
  setTab: (tab: LibraryTab) => void;
}) {
  const team = space.kind === 'team' ? space.id : null;
  const hosts = useSpaceHosts(team);
  const { kind } = useExplorer();
  const offline = space.kind === 'offline';
  const tabs = libraryTabs(hosts, offline);
  const shown = tabs.includes(tab) ? tab : tabs[0]!;
  return (
    <div className="flex flex-col gap-4">
      {tabs.length > 1 ? (
        <div
          role="tablist"
          aria-label={SIDEBAR_LABELS.library}
          // Wraps rather than scrolls: on a phone or a narrow panel every tab stays in view, none cut at an edge.
          className={TAB_STRIP}
        >
          {tabs.map((t) => {
            const Icon = TAB_ICON[t];
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={shown === t}
                onClick={() => setTab(t)}
                className={`flex h-8 flex-auto cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-brand-500 pointer-coarse:h-11 ${
                  shown === t
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Icon />
                {TAB_LABEL[t]}
              </button>
            );
          })}
        </div>
      ) : null}
      <div role={tabs.length > 1 ? 'tabpanel' : undefined}>
        {shown === 'trash' ? (
          offline ? (
            <OfflineTrashSection />
          ) : (
            <TrashSection team={team} />
          )
        ) : shown === 'gallery' && hosts.gallery ? (
          <GalleryPane
            compact
            host={hosts.gallery}
            kindMany={{ one: kind.lowerOne, many: kind.lowerMany }}
          />
        ) : shown === 'shape-libraries' && hosts.shapeLibraries ? (
          <ShapeLibrariesPane compact host={hosts.shapeLibraries} />
        ) : shown === 'walkthroughs' && hosts.walkthroughs ? (
          <WalkthroughsContent compact host={hosts.walkthroughs} />
        ) : null}
      </div>
    </div>
  );
}
