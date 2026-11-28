'use client';

// Element locking's menu rows (docs/specs/008-canvas/element-locking.md): Lock, at the foot of the element and
// selection menus, and the Locked element menu a right-click on a locked element opens, Unlock and nothing else.
import { ContextMenu } from '@liveworkspace/workbench/components/palette/ContextMenu';
import {
  MenuActionRow,
  MenuGroupSeparator,
} from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { LockIcon } from '@livehuddle/ui';

/** Lock what the menu acts on, behind its own band so it never reads as one of the settings above. */
export function LockMenuRow({ onLock }: { onLock: () => void }) {
  return (
    <>
      <MenuGroupSeparator />
      <MenuActionRow icon={<LockIcon size={14} />} label="Lock" onClick={onLock} />
    </>
  );
}

/** The Locked element menu: a right-click (or long-press) on a locked element, which it never selects. */
export function UnlockElementMenu({
  position,
  anchorBottom,
  onUnlock,
  onClose,
}: {
  position: { x: number; y: number };
  anchorBottom: boolean;
  onUnlock: () => void;
  onClose: () => void;
}) {
  return (
    <ContextMenu
      position={position}
      label="Locked element menu"
      onClose={onClose}
      flush
      anchorBottom={anchorBottom}
    >
      <MenuActionRow
        icon={<LockIcon size={14} closed={false} />}
        label="Unlock"
        onClick={() => {
          onUnlock();
          onClose();
        }}
      />
    </ContextMenu>
  );
}
