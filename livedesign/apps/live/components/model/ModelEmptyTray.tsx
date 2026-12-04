'use client';

// An empty model's hint (docs/specs/032-model/model-pages.md "Making a model page"), in the palette tray under the
// strip as an empty tab's "is empty" is (StartAgainTray): standing, so it steps aside for a mode's message. Without a
// strip on screen, the same message as a top-centre pill. It goes with the emptiness: the first part ends it.
import { lucideGlyph } from '@liveworkspace/ui';
import { lucidePackage } from '@liveworkspace/icons/lucide';
import {
  PaletteTray,
  usePaletteStripBox,
} from '@liveworkspace/workbench/components/chrome/PaletteTray';
import { TopCenterBanner } from '@liveworkspace/workbench/components/chrome/TopCenter';

const Glyph = lucideGlyph(lucidePackage, 15);
export const EMPTY_MODEL_HINT = 'Pick a shape from the palette to start';

export function ModelEmptyTray({ shown }: { shown: boolean }) {
  const strip = usePaletteStripBox(shown);
  if (!shown) return null;
  if (strip)
    return (
      <PaletteTray box={strip} standing lead={<Glyph />}>
        {EMPTY_MODEL_HINT}
      </PaletteTray>
    );
  return (
    <div
      data-yields-to-mode=""
      className="pointer-events-none fixed inset-x-0 top-20 z-[var(--z-chrome)] flex justify-center px-4"
    >
      <TopCenterBanner tone="brand" shape="card" className="gap-2 px-3 py-1.5 text-sm leading-snug">
        <span role="status" className="flex items-center gap-2">
          <Glyph />
          {EMPTY_MODEL_HINT}
        </span>
      </TopCenterBanner>
    </div>
  );
}
