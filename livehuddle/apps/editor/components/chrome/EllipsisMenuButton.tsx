import { useState } from 'react';

import { TabMenu } from './TabMenu';
import { EllipsisGlyph } from '@liveworkspace/workbench/components/primitives/EllipsisTriggerButton';
import { MenuErrorBoundary } from '@/components/primitives/AreaErrorBoundary';
import type { CanvasMenuActions } from './TabBar';
import type { ConnectedTabMenu } from '@liveworkspace/workbench/components/connect/tab-connection';
import type { TabFolderListProps } from '@liveworkspace/workbench/components/chrome/TabFolderList';

// The tab-bar ⋯ button: toggles the unified tab / canvas TabMenu anchored
// to itself. Extracted from TabBar.tsx. Pure prop-based component.
export function EllipsisMenuButton({
  open,
  onToggle,
  onClose,
  canvas,
  canDelete,
  canClearContent,
  otherDocuments,
  folders,
  currentFolder,
  onMoveToFolder,
  onRemoveFromFolder,
  onSetFolderColour,
  onRenameFolder,
  onRename,
  onDuplicate,
  onClearContent,
  onImport,
  onExport,
  onCopyTo,
  onDelete,
  selfId,
  connected,
  onOpenAttendance,
  onOpenSpaceSettings,
  attendanceOnly,
}: {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  // The active tab's canvas actions (theme / background / add element). Passed
  // so the tab ellipsis menu renders the SAME Canvas + Add sections as the
  // canvas right-click menu, i.e. one unified menu rather than two.
  canvas?: CanvasMenuActions;
  canDelete: boolean;
  canClearContent: boolean;
  // Viewer identity, forwarded to the menu's Add to Document thumbnails.
  selfId: string;
  otherDocuments: { id: string; name: string; savedAt?: number }[];
  folders: TabFolderListProps['folders'];
  currentFolder: string | null;
  onMoveToFolder: TabFolderListProps['onMoveToFolder'];
  onRemoveFromFolder: () => void;
  onSetFolderColour: TabFolderListProps['onSetFolderColour'];
  onRenameFolder: TabFolderListProps['onRenameFolder'];
  onRename: () => void;
  onDuplicate: () => void;
  onClearContent: () => void;
  onImport: () => void;
  onExport: () => void;
  onCopyTo: (targetDocumentId: string) => void;
  onDelete: () => void;
  // A connected tab: its own short menu (TabMenu).
  connected?: ConnectedTabMenu | undefined;
  // A tab's Attendance (docs/specs/012-collaboration/tab-attendance.md), and whether it is the menu's one row.
  onOpenAttendance?: (() => void) | undefined;
  // Space Settings (docs/specs/011-theme/space-settings.md): an Editor's alone.
  onOpenSpaceSettings?: (() => void) | undefined;
  attendanceOnly?: boolean;
}) {
  // In state, so the menu anchors to the button on the render that opens it.
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  return (
    <div>
      <button
        ref={setButton}
        type="button"
        onClick={onToggle}
        aria-label="Tab menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tour-id="tab-menu-trigger"
        className="relative flex h-6 w-6 touch-target items-center justify-center rounded text-current/70 transition hover:bg-white/40 hover:text-current"
      >
        <EllipsisGlyph />
      </button>
      {open ? (
        <MenuErrorBoundary onError={onClose}>
          <TabMenu
            anchor={button}
            onClose={onClose}
            canvas={canvas}
            onRename={onRename}
            onDuplicate={onDuplicate}
            onClearContent={onClearContent}
            onImport={onImport}
            onExport={onExport}
            onCopyTo={onCopyTo}
            selfId={selfId}
            otherDocuments={otherDocuments}
            folders={folders}
            currentFolder={currentFolder}
            onMoveToFolder={onMoveToFolder}
            onRemoveFromFolder={onRemoveFromFolder}
            onSetFolderColour={onSetFolderColour}
            onRenameFolder={onRenameFolder}
            onDelete={onDelete}
            canDelete={canDelete}
            canClearContent={canClearContent}
            connected={connected}
            onOpenAttendance={onOpenAttendance}
            onOpenSpaceSettings={onOpenSpaceSettings}
            attendanceOnly={attendanceOnly}
          />
        </MenuErrorBoundary>
      ) : null}
    </div>
  );
}
