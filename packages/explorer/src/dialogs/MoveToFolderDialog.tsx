'use client';

// liveplanner's MoveToFolderDialog: "Move “<name>”", the placement browser, Cancel and Move Here. It takes
// plain folders and teams, so a host can use it without the rest of the Explorer.

import { useId, useState } from 'react';
import { Button, Tooltip } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { moveToFolderHeroArt } from '@liveworkspace/ui/dialog-hero-art/move-to-folder';
import { Dialog, DialogFooter } from '../ui/Dialog';
import type { CreateTeam, FindTeam } from '../teams/RefreshTeamsButton';
import {
  PlacementBrowser,
  parsePlacement,
  placementValue,
  type Destination,
  type PlacementSpace,
  type PickerFolder,
  type PickerTeam,
} from './PlacementBrowser';

export type MoveToFolderDialogProps = {
  subjectName: string;
  subjectKind: 'item' | 'folder';
  // My Work's folders; omitted when My Work is not a destination.
  personalFolders?: PickerFolder[];
  // Teams the subject may move into, each with its folders (items only).
  teams?: PickerTeam[];
  currentTeamId?: string | null;
  currentFolderId?: string | null;
  onCreateFolder?: (
    name: string,
    parentId: string | null,
    teamId: string | null,
  ) => Promise<PickerFolder | null>;
  // New Team among the spaces (items only), and Refresh after its unconfirmed answer (PlacementBrowser's).
  onCreateTeam?: CreateTeam;
  onFindTeam?: FindTeam;
  onPick: (dest: Destination) => void;
  onClose: () => void;
  // Spaces of their own (Archived, Offline), chosen by `onPickSpace`; `currentSpace` when it is in one now.
  spaces?: readonly PlacementSpace[];
  currentSpace?: string | null;
  onPickSpace?: (value: string) => void;
  // The line under the title, where the default ("Pick a destination folder or team.") would mislead.
  subtitle?: string;
};

export function MoveToFolderDialog({
  subjectName,
  subjectKind,
  personalFolders,
  teams,
  currentTeamId = null,
  currentFolderId = null,
  onCreateFolder,
  onCreateTeam,
  onFindTeam,
  onPick,
  onClose,
  spaces,
  currentSpace = null,
  onPickSpace,
  subtitle,
}: MoveToFolderDialogProps) {
  const current = currentSpace ?? placementValue(currentTeamId, currentFolderId);
  const [placement, setPlacement] = useState(current);
  const commit = (value: string) => {
    if (value === current) return;
    if (spaces?.some((s) => s.value === value)) onPickSpace?.(value);
    else onPick(parsePlacement(value));
    onClose();
  };
  const teamList = teams ?? [];
  const titleId = useId();
  return (
    <Dialog onClose={onClose} ariaLabel="Move to folder" size="lg" className="max-h-[80vh]">
      <HeroDialogHeader
        art={moveToFolderHeroArt}
        titleId={titleId}
        title={
          <Tooltip label={`Move “${subjectName}”`}>
            <span>{`Move “${subjectName}”`}</span>
          </Tooltip>
        }
        subtitle={
          subtitle ??
          (subjectKind === 'folder'
            ? 'Pick the folder it should live inside.'
            : teamList.length > 0 || onCreateTeam
              ? 'Pick a destination folder or team.'
              : 'Pick a destination folder.')
        }
        onClose={onClose}
      />
      <div className="flex-1 overflow-y-auto px-5 py-4">
        <PlacementBrowser
          placement={placement}
          onPlacement={setPlacement}
          onCommitPlacement={commit}
          folders={personalFolders ?? []}
          showPersonal={personalFolders !== undefined}
          teams={teamList}
          onCreateFolder={onCreateFolder}
          onCreateTeam={onCreateTeam}
          onFindTeam={onFindTeam}
          spaces={spaces}
        />
      </div>
      <DialogFooter>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" disabled={placement === current} onClick={() => commit(placement)}>
          Move Here
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
