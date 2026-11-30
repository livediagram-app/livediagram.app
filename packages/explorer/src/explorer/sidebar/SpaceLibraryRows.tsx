'use client';

// A space's own Library pages in the sidebar (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Library
// pages"): inside My Work and inside each team, after the space's folders, its Image Gallery, Shape Libraries and
// Walkthroughs, each where the host keeps that page. The rows read nothing: a page loads when it is opened.

import { useExplorer } from '../context';
import { SIDEBAR_LABELS, type ExplorerView } from '../../views';
import { spaceHostsOf, useLibraryHost } from '../../library/context';
import type { LibraryHostProps } from '../../library/types';
import { ImageIcon, ShapesIcon, WalkthroughIcon } from '../../ui/library-icons';
import { SidebarRow } from '../SidebarRow';

type SpacePage = 'gallery' | 'shape-libraries' | 'walkthroughs';

/** The pages a space has, in the sidebar's order: where the host keeps each one. */
export function spacePagesOf(host: LibraryHostProps, team: string | null): SpacePage[] {
  const hosts = spaceHostsOf(host, team);
  return [
    ...(hosts.gallery ? (['gallery'] as const) : []),
    ...(hosts.library || hosts.shapeLibraries ? (['shape-libraries'] as const) : []),
    ...(hosts.walkthroughs ? (['walkthroughs'] as const) : []),
  ];
}

const ROWS: Record<SpacePage, { label: string; icon: () => React.ReactNode }> = {
  gallery: { label: SIDEBAR_LABELS.gallery, icon: () => <ImageIcon /> },
  'shape-libraries': { label: SIDEBAR_LABELS.shapeLibraries, icon: () => <ShapesIcon /> },
  walkthroughs: { label: SIDEBAR_LABELS.walkthroughs, icon: () => <WalkthroughIcon /> },
};

const pageView = (kind: SpacePage, team: string | null): ExplorerView =>
  team ? { kind, team } : { kind };

/** Whether the view is this space's page of that kind. */
function isSpacePage(view: ExplorerView, kind: SpacePage, team: string | null): boolean {
  return view.kind === kind && (view.team ?? null) === team;
}

export function SpaceLibraryRows({ team, depth }: { team: string | null; depth: number }) {
  const { view, navigate } = useExplorer();
  const pages = spacePagesOf(useLibraryHost(), team);
  return (
    <>
      {pages.map((kind) => (
        <SidebarRow
          key={kind}
          icon={ROWS[kind].icon()}
          label={ROWS[kind].label}
          selected={isSpacePage(view, kind, team)}
          onActivate={() => navigate(pageView(kind, team))}
          depth={depth}
        />
      ))}
    </>
  );
}
