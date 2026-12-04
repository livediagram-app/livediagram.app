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
  deleteWarning,
  canClearContent,
  locked,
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
  canImport,
  onExport,
  onToggleLock,
  onDelete,
  connected,
  onViewAsDiagram,
}: {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  // The active tab's canvas actions (theme / background / add element). Passed
  // so the tab ellipsis menu renders the SAME Canvas + Add sections as the
  // canvas right-click menu, i.e. one unified menu rather than two.
  canvas?: CanvasMenuActions;
  canDelete: boolean;
  // Delete's warning (deleteTabWarning): the forms sending their responses to this tab are unpublished.
  deleteWarning?: string | undefined;
  canClearContent: boolean;
  locked: boolean;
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
  // Whether the Import dialog has anything to press; absent, the tab's lock decides.
  canImport?: boolean;
  onExport: () => void;
  onToggleLock: () => void;
  onDelete: () => void;
  // A connected tab: its own short menu (TabMenu).
  connected?: ConnectedTabMenu | undefined;
  // View As Diagram from this Board tab, where it is offered.
  onViewAsDiagram?: (() => void) | undefined;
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
            {...(canImport === undefined ? {} : { canImport })}
            onExport={onExport}
            onToggleLock={onToggleLock}
            locked={locked}
            folders={folders}
            currentFolder={currentFolder}
            onMoveToFolder={onMoveToFolder}
            onRemoveFromFolder={onRemoveFromFolder}
            onSetFolderColour={onSetFolderColour}
            onRenameFolder={onRenameFolder}
            onDelete={onDelete}
            canDelete={canDelete}
            deleteWarning={deleteWarning}
            canClearContent={canClearContent}
            connected={connected}
            onViewAsDiagram={onViewAsDiagram}
          />
        </MenuErrorBoundary>
      ) : null}
    </div>
  );
}
