'use client';

// A space's page with its tabs (liveworkspace/docs/specs/004-index/one-explorer.md "A space's tabs"): the space's
// header, its tabs and the open tab's content under them. A team's is the team's page (TeamPage, with its own header
// and People, Usage and Audit Log); My Work's and Offline's are drawn here, Files, Assets and Trash alone.

import type { ReactNode } from 'react';
import type { TrashSpace } from '../../drag/drag';
import { MyWorkIcon } from '../../ui/icons';
import { SpaceProBadge } from '../../teams/TeamPlan';
import { SIDEBAR_LABELS } from '../../views';
import { BrowserIcon } from '../host';
import { TeamPage } from '../TeamPane';
import { filesCountOf, type SpaceTab } from './space';
import { SpaceShell } from './SpaceShell';

export function SpacePage({
  space,
  tab,
  filesCount,
  children,
}: {
  space: TrashSpace;
  tab: SpaceTab;
  /** How many the Files tab counts, when its list is loaded whole. */
  filesCount?: number | null;
  /** The open tab's content. */
  children: ReactNode;
}) {
  const count = filesCountOf(space, filesCount);
  if ('team' in space && space.team)
    return (
      <TeamPage teamId={space.team} tab={tab} filesCount={count}>
        {children}
      </TeamPage>
    );
  return (
    <OwnSpacePage space={space} tab={tab} filesCount={count}>
      {children}
    </OwnSpacePage>
  );
}

/** My Work's page or Offline's: its header, Files, Assets (where the host keeps any) and Trash. */
function OwnSpacePage({
  space,
  tab,
  filesCount,
  children,
}: {
  space: TrashSpace;
  tab: SpaceTab;
  filesCount: number | null;
  children: ReactNode;
}) {
  const offline = 'offline' in space;
  return (
    <SpaceShell
      space={space}
      tab={tab}
      filesCount={filesCount}
      title={offline ? SIDEBAR_LABELS.thisBrowser : SIDEBAR_LABELS.myWork}
      titleAfter={offline ? null : <SpaceProBadge teamId={null} size="md" />}
      line={offline ? 'Kept in this browser only' : 'Only you, unless you share it'}
      icon={offline ? <BrowserIcon /> : <MyWorkIcon />}
      tone={offline ? 'teal' : 'sky'}
    >
      {children}
    </SpaceShell>
  );
}
