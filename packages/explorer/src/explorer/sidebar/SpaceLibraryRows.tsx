'use client';

// A space's Library in the sidebar (liveworkspace/docs/specs/004-index/one-explorer.md "A space's Library"): inside
// My Work, each team and Offline, after the space's folders, one Library row, folded until the person opens it,
// holding the space's Image Gallery, Shape Libraries and Walkthroughs (each where the host keeps that page) and its
// own Trash. The rows read nothing: a page loads when it is opened. A drag resting on the folded Library opens it, so
// the Trash inside is in reach; only the Trash of the dragged thing's space wakes.

import { useExplorer } from '../context';
import { SIDEBAR_LABELS, type ExplorerView } from '../../views';
import { spaceHostsOf, useLibraryHost } from '../../library/context';
import type { LibraryHostProps } from '../../library/types';
import { ImageIcon, ShapesIcon, WalkthroughIcon } from '../../ui/library-icons';
import { LibraryIcon, TrashIcon } from '../../ui/icons';
import {
  TRASH_BIN,
  TRASH_OVER,
  TRASH_WAITING,
  useTrashTarget,
  type TrashSpace,
} from '../../drag/drag';
import { SidebarRow } from '../SidebarRow';
import { LOCAL_ROW_KEY, MY_WORK, libraryKey, teamKey } from './expansion';
import { useDragHoverOpen } from './useDragHoverOpen';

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

const isOffline = (space: TrashSpace): space is { offline: true } => 'offline' in space;

/** The sidebar key of a space's own row: My Work's, a team's or Offline's. */
export function spaceKeyOf(space: TrashSpace): string {
  if (isOffline(space)) return LOCAL_ROW_KEY;
  return space.team ? teamKey(space.team) : MY_WORK;
}

/** A space's Trash as a view. */
export function trashViewOf(space: TrashSpace): ExplorerView {
  if (isOffline(space)) return { kind: 'trash', offline: true };
  return space.team ? { kind: 'trash', team: space.team } : { kind: 'trash' };
}

/** The space whose Library holds the view (one of its pages or its Trash), or null for any other view. */
export function librarySpaceOfView(view: ExplorerView): TrashSpace | null {
  if (view.kind === 'trash') return view.offline ? { offline: true } : { team: view.team ?? null };
  if (view.kind === 'gallery' || view.kind === 'shape-libraries' || view.kind === 'walkthroughs')
    return { team: view.team ?? null };
  return null;
}

const sameSpace = (a: TrashSpace, b: TrashSpace | null) =>
  b !== null && spaceKeyOf(a) === spaceKeyOf(b);

/** The space's Library row and, open, its pages and its Trash. */
export function SpaceLibrary({
  space,
  depth,
  expanded,
}: {
  space: TrashSpace;
  depth: number;
  expanded: ReadonlySet<string>;
}) {
  const { view, navigate, expansion } = useExplorer();
  const host = useLibraryHost();
  const key = libraryKey(spaceKeyOf(space));
  const open = expanded.has(key);
  // A drag resting on the folded Library opens it, so the Trash inside is in reach.
  const dragOpen = useDragHoverOpen(open ? null : () => expansion.expand(key));
  const team = isOffline(space) ? null : space.team;
  const pages = isOffline(space) ? [] : spacePagesOf(host, team);
  const here = sameSpace(space, librarySpaceOfView(view));
  return (
    <SidebarRow
      icon={<LibraryIcon />}
      label={SIDEBAR_LABELS.library}
      // Folded, it stands for the page open inside it, so the sidebar shows where you are.
      selected={here && !open}
      onActivate={() => expansion.toggle(key)}
      depth={depth}
      expandable
      expanded={open}
      onToggleExpand={() => expansion.toggle(key)}
      rowHandlers={dragOpen}
    >
      {pages.map((kind) => (
        <SidebarRow
          key={kind}
          icon={ROWS[kind].icon()}
          label={ROWS[kind].label}
          selected={here && view.kind === kind}
          onActivate={() => navigate(team ? { kind, team } : { kind })}
          depth={depth + 1}
        />
      ))}
      <TrashRow space={space} depth={depth + 1} selected={here && view.kind === 'trash'} />
    </SidebarRow>
  );
}

/**
 * A space's Trash row: it opens the space's Trash, and while something of its space drags in the Explorer it wakes as
 * a target (dashed, "Drop to Trash"), fills with the brand colour with its bin's lid tipped while the drag is over it
 * ("Let go to trash it"), and bounces once as it swallows an item. Under reduced motion only the colours and words
 * change.
 */
function TrashRow({
  space,
  depth,
  selected,
}: {
  space: TrashSpace;
  depth: number;
  selected: boolean;
}) {
  const { navigate } = useExplorer();
  const trash = useTrashTarget(space);
  return (
    <SidebarRow
      icon={
        <span
          data-trash-bin={trash.state}
          className={`flex transition-transform duration-short ease-out ${TRASH_BIN[trash.state]}`}
        >
          <TrashIcon />
        </span>
      }
      label={SIDEBAR_LABELS.trash}
      shownLabel={
        <>
          <span
            className={
              trash.state === 'over'
                ? 'font-semibold text-white'
                : trash.state === 'waiting'
                  ? 'text-brand-800 dark:text-brand-200'
                  : ''
            }
          >
            {trash.words ?? SIDEBAR_LABELS.trash}
          </span>
          {/* The target's words for assistive technology, as they change; the row keeps its name, Trash. */}
          <span role="status" aria-live="polite" className="sr-only">
            {trash.words ?? ''}
          </span>
        </>
      }
      selected={selected}
      onActivate={() => navigate(trashViewOf(space))}
      depth={depth}
      rowClassName={
        trash.state === 'over' ? TRASH_OVER : trash.state === 'waiting' ? TRASH_WAITING : ''
      }
      rowHandlers={trash.handlers}
    />
  );
}
