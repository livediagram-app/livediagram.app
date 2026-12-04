'use client';

// Snap beside the zoom (docs/specs/032-model/model-pages.md "The viewport"): the step moves, sizes and turns round to,
// a button left of View in the bottom-right cluster, opening the steps above it. A setting of the view, not something
// to add, so it left the palette. An Editor's alone: a Participant or a Viewer moves nothing.
import { useState } from 'react';
import { ClusterPopoverSegment } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { useModelUi } from '@/lib/model-editor/model-ui';
import { ModelSnapPicker, stepName } from './ModelSnapPicker';
import { ModelClusterPopover } from './ModelClusterPopover';
import { modelSnapHeroArt } from './model-hero-art';
import { ModelGlyphs } from './model-icons';

export function ModelSnapButton() {
  const ui = useModelUi();
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) button?.focus();
  };
  return (
    <>
      <ClusterPopoverSegment
        buttonRef={setButton}
        label={`Snap: ${stepName(ui.snap)}`}
        hoverTitle={`Snap: ${stepName(ui.snap)}`}
        hoverDescription="The step parts move, size and turn by."
        icon={ModelGlyphs.snap()}
        name={stepName(ui.snap)}
        divided
        popoverOpen={open}
        onTogglePopover={() => setOpen((o) => !o)}
      />
      {open ? (
        <ModelClusterPopover
          anchor={button}
          art={modelSnapHeroArt}
          title="Snap"
          subtitle="The step parts move by"
          width={300}
          onClose={close}
        >
          <ModelSnapPicker value={ui.snap} onDone={() => close(false)} />
        </ModelClusterPopover>
      ) : null}
    </>
  );
}
