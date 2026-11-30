'use client';

// The Space Settings button (docs/specs/011-theme/space-settings.md "Where it opens"; blueprint:
// docs/specs/011-theme/blueprints/space-settings.md): in the bottom-right cluster where the Floor button (and before it
// the Theme & Canvas brush) stood, it opens Space Settings for the open tab. An Editor's alone, in Edit only;
// CanvasChrome decides with spaceSettingsButtonShown. The screen itself is EditorView's (SpaceSettingsHost), so the tab
// menu's row and this button open the one screen.
import { ClusterPopoverButton } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { SpaceSettingsGlyph } from '@/components/dialogs/space-settings/space-settings-glyphs';

/** Whether the cluster shows the button: a session that may change the settings (an Editor's handler), the chrome up,
 *  and not walking. */
export function spaceSettingsButtonShown({
  onOpenSpaceSettings,
  chromeAway,
  walking,
}: {
  onOpenSpaceSettings: unknown;
  chromeAway: boolean;
  walking: boolean;
}): boolean {
  return typeof onOpenSpaceSettings === 'function' && !chromeAway && !walking;
}

export function SpaceSettingsButton({
  open,
  onOpen,
}: {
  // Whether the screen is up, so the button reads pressed.
  open: boolean;
  onOpen: () => void;
}) {
  return (
    <ClusterPopoverButton
      label="Space Settings"
      hoverTitle="Space Settings"
      hoverDescription="This tab's floor, weather and night and day."
      name="Space Settings"
      icon={<SpaceSettingsGlyph />}
      popoverOpen={open}
      onTogglePopover={onOpen}
      dataTourId="space-settings"
    />
  );
}
