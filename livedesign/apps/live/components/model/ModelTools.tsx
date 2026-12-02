'use client';

// The 3D tools (docs/specs/032-model/model-pages.md "The 3D tools"): in the palette strip while a model page is in
// focus, a phone's too (its categories named and swiping sideways, as the palette's own). The part categories (Basic,
// Text, Symbols, Holes, Fixings) open flyouts as livediagram's palette does (ModelShapeBar). Snap is beside View (ModelSnapButton). Import and Export stand in a card of their own left of Share
// (ModelFileCard, the corner row's `data-corner-beside`). What acts on the selected parts, Move, Turn and Size among them,
// is in the bar over them (ModelSelectionToolbar), the camera views beside the zoom (ModelViewStrip) and the plate on
// the plate (ModelPlateButton). A Participant or a Viewer (`inspect`) has Export alone.
import { useLayoutEffect, useRef, useState } from 'react';
import { ToolButton } from './model-tool-parts';
import { useStripFold } from './useStripFold';
import { STRIP_RAIL_SCROLL } from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelUi } from '@/lib/model-editor/model-ui';
import { ModelGlyphs } from './model-icons';
import { ModelShapeBar } from './ModelShapeBar';
import { importModelFiles, MODEL_IMPORT_ACCEPT } from '@/lib/model-editor/model-import';
import { ModelFileCard } from './ModelFileCard';

export function ModelTools({
  model: view,
  inspect = false,
}: {
  model: ModelEditorView;
  inspect?: boolean;
}) {
  // A strip with no room for every tool, even as glyphs, folds the edit tools behind More.
  const probe = useRef<HTMLDivElement>(null);
  // A phone's strip never folds: its categories keep their names and swipe sideways, as the palette's own do.
  const phone = useIsMobileViewport();
  // The strip shows glyphs alone while it has no room for names (the palette's useBarLabels marks it).
  const [glyphsAlone, setGlyphsAlone] = useState(false);
  const fold = useStripFold(probe, !inspect && !phone, !glyphsAlone);
  useLayoutEffect(() => {
    // The mark sits on the span the palette wraps the tools in, set and cleared as the strip's room changes.
    const holder = probe.current?.parentElement;
    if (!holder) return;
    const read = () => setGlyphsAlone(holder.hasAttribute('data-strip-glyphs'));
    read();
    const watch = new MutationObserver(read);
    watch.observe(holder, { attributes: true, attributeFilter: ['data-strip-glyphs'] });
    return () => watch.disconnect();
  }, []);

  // Import: a model (STL, 3MF, OBJ) or a drawing (SVG, PNG, JPEG, WebP) from the person's files.
  const picker = useRef<HTMLInputElement>(null);
  const importButton = (
    <>
      <ToolButton
        label="Import a Model or Drawing"
        wide="Import"
        onClick={() => picker.current?.click()}
      >
        {ModelGlyphs.import()}
      </ToolButton>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        accept={MODEL_IMPORT_ACCEPT}
        data-model-import=""
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) void importModelFiles(view, files);
        }}
      />
    </>
  );

  const exportButton = (
    <ToolButton
      label="Export for 3D Printing"
      wide="Export"
      onClick={() => modelUi.openDialog('export')}
    >
      {ModelGlyphs.export()}
    </ToolButton>
  );

  return (
    <div
      ref={probe}
      data-model-tools=""
      role="toolbar"
      aria-label="3D Tools"
      aria-orientation="horizontal"
      className={
        phone
          ? `flex min-w-0 items-center gap-0.5 ${STRIP_RAIL_SCROLL}`
          : 'flex items-center gap-0.5'
      }
      // A phone's strip: the tools are the part that gives way and swipes sideways, as the palette's rail does.
      {...(phone ? { 'data-strip-rail': '' } : {})}
    >
      {inspect ? null : (
        <ModelShapeBar
          model={view}
          labels={phone || !glyphsAlone}
          shown={!phone && fold >= 1 ? 2 : null}
        />
      )}
      <ModelFileCard>
        {inspect ? null : importButton}
        {exportButton}
      </ModelFileCard>
    </div>
  );
}
