'use client';

// The Floor button (docs/specs/011-theme/floors.md "The Floor picker"; blueprint:
// docs/specs/011-theme/blueprints/floor-picker.md): in the bottom-right cluster where the Theme & Canvas brush stood,
// it opens the Floor dialog. An Editor's alone, in Edit only; CanvasChrome decides with floorButtonShown.
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { ClusterPopoverButton } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { Glyph } from '@livehuddle/ui';
import type { FloorChoice } from '@/components/dialogs/FloorDialog';

const FloorDialog = dynamic(
  () => import('@/components/dialogs/FloorDialog').then((m) => m.FloorDialog),
  { ssr: false },
);

/** Whether the cluster shows the Floor button: a session that may change the floor (an Editor's handler), the
 *  chrome up, and not walking. */
export function floorButtonShown({
  onSetFloor,
  chromeAway,
  walking,
}: {
  onSetFloor: unknown;
  chromeAway: boolean;
  walking: boolean;
}): boolean {
  return typeof onSetFloor === 'function' && !chromeAway && !walking;
}

export function FloorButton({
  current,
  canvasColour,
  onSetFloor,
}: {
  current: FloorChoice | null;
  canvasColour: string;
  onSetFloor: (floor: FloorChoice) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ClusterPopoverButton
        label="Floor"
        hoverTitle="Floor"
        hoverDescription="Pick what the whole Space stands on: carpet, tiles, wood, grass and more."
        name="Floor"
        icon={<FloorGlyph />}
        popoverOpen={open}
        onTogglePopover={() => setOpen((o) => !o)}
        dataTourId="floor"
      />
      {open ? (
        <FloorDialog
          current={current}
          canvasColour={canvasColour}
          onPick={onSetFloor}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

/** A floor of tiles seen in perspective. */
export function FloorGlyph() {
  return (
    <Glyph size={18} units={20}>
      <path d="M5.5 5h9l3 11h-15z" />
      <path d="M4 10.5h12M10 5v11M7.7 5l-1.3 11M12.3 5l1.3 11" />
    </Glyph>
  );
}
