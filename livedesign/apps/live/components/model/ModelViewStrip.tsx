'use client';

// The camera views beside the zoom (docs/specs/032-model/model-pages.md "The viewport"): on a model tab, a View button
// stands where Style stands on other tabs, a strip of its own in the bottom-right cluster, opening Home, Top, Front,
// Right and Frame Selection above it; the print estimate and Snap (ModelSnapButton) stand left of it. For everyone who can see the model, Viewers too: looking round changes nothing.
import {
  ClusterPopoverSegment,
  ClusterStrip,
} from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { useState } from 'react';
import { ModelClusterPopover } from './ModelClusterPopover';
import { modelViewHeroArt } from './model-hero-art';
import { ModelGlyphs } from './model-icons';
import { ModelEstimate } from './ModelEstimate';
import { ModelPartsButton } from './ModelParts';
import { ModelPlatesButton } from './ModelPlatesButton';
import { ModelSnapButton } from './ModelSnapButton';
import { ModelViewPicker } from './ModelViewPicker';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';

export function ModelViewStrip({ model }: { model?: ModelEditorView | null }) {
  const phone = useIsMobileViewport();
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) button?.focus();
  };
  return (
    <ClusterStrip>
      {/* Plates, first: the plate in view, and the others. */}
      {model?.hasModelPage ? <ModelPlatesButton model={model} /> : null}
      {/* Parts (by Ask AI): every part and group to select from. */}
      {model?.hasModelPage ? <ModelPartsButton model={model} /> : null}
      {/* The print estimate, for everyone who can see the model: reading it changes nothing. */}
      {model?.hasModelPage ? <ModelEstimate model={model} /> : null}
      {/* Snap, left of View: an Editor's alone, and not on a phone, whose cluster has no room for it (snap stays on). */}
      {model?.hasModelPage && model.canEdit && !phone ? <ModelSnapButton /> : null}
      <ClusterPopoverSegment
        buttonRef={setButton}
        label="View"
        hoverTitle="View"
        hoverDescription="Look at the model from the front, top, side or home."
        icon={ModelGlyphs.view()}
        name="View"
        divided={!!model?.hasModelPage}
        popoverOpen={open}
        onTogglePopover={() => setOpen((o) => !o)}
      />
      {open ? (
        <ModelClusterPopover
          anchor={button}
          art={modelViewHeroArt}
          title="View"
          subtitle="See it from another side"
          width={300}
          onClose={close}
        >
          <ModelViewPicker onDone={() => close(false)} />
        </ModelClusterPopover>
      ) : null}
    </ClusterStrip>
  );
}
