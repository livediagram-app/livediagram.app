'use client';

// The 3D tools (docs/specs/032-model/model-pages.md "The 3D tools"): in the palette strip while a model page is in
// focus (`placement="strip"`), or a phone's row (`placement="row"`, ModelChrome places it). The part categories (Basic,
// Text, Symbols, Holes, Fixings) open flyouts as livediagram's palette does (ModelShapeBar; one Add menu in a phone's
// row); Move, Turn and Size pick the gizmo; Snap and Export follow. What acts on the selected parts
// is in the bar over them (ModelSelectionToolbar), the camera views beside the zoom (ModelViewStrip) and the plate on
// the plate (ModelPlateButton). A Participant or a Viewer (`inspect`) has Export alone.
import { Fragment, useLayoutEffect, useRef, useState } from 'react';
import { Heading, Item, ToolButton, ToolMenu } from './model-tool-parts';
import { useStripFold } from './useStripFold';
import { CLUSTER_STRIP } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { Divider } from '@/components/palette/strip-rail-items';
import { modelUi, SNAP_STEPS, useModelUi } from '@/lib/model-editor/model-ui';
import { ModelGlyphs, SHAPE_GLYPHS } from './model-icons';
import { ModelShapeBar } from './ModelShapeBar';
import { importModelFiles, MODEL_IMPORT_ACCEPT } from '@/lib/model-editor/model-import';
import { MODEL_CATEGORIES } from './model-catalogue';

type Placement = 'strip' | 'row';

const GIZMO_MODES = [
  ['move', 'Move', 'W'],
  ['turn', 'Turn', 'E'],
  ['size', 'Size', 'R'],
] as const;

export function ModelTools({
  model: view,
  placement = 'strip',
  inspect = false,
}: {
  model: ModelEditorView;
  placement?: Placement;
  inspect?: boolean;
}) {
  const ui = useModelUi();
  const up = placement === 'row';
  const wide = (name: string) => (placement === 'strip' ? name : undefined);

  const snapItems = (close: () => void) =>
    SNAP_STEPS.map((s) => (
      <Item
        key={s}
        name={s ? `${s} mm` : 'Off'}
        checked={ui.snap === s}
        onPick={() => {
          modelUi.setSnap(s);
          close();
        }}
      />
    ));
  // A strip with no room for every tool, even as glyphs, folds the edit tools behind More.
  const probe = useRef<HTMLDivElement>(null);
  const fold = useStripFold(probe, placement === 'strip' && !inspect);
  // The strip shows glyphs alone while it has no room for names (the palette's useBarLabels marks it).
  const [glyphsAlone, setGlyphsAlone] = useState(false);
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
        wide={wide('Import')}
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
      wide={wide('Export')}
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
        placement === 'row'
          ? `${CLUSTER_STRIP} max-w-full flex-row overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`
          : 'flex items-center gap-0.5'
      }
    >
      {inspect ? (
        exportButton
      ) : (
        <>
          {placement === 'strip' ? (
            <ModelShapeBar model={view} labels={!glyphsAlone} shown={fold >= 2 ? 2 : null} />
          ) : (
            // A phone's row: one Add menu of every category, as the strip's flyouts would be off the screen.
            <ToolMenu label="Add" glyph={SHAPE_GLYPHS.box!()} width={280} up={up}>
              {(close) =>
                MODEL_CATEGORIES.map((c) => (
                  <Fragment key={c.id}>
                    <Heading>{c.label}</Heading>
                    {c.tiles!.map((t) => (
                      <Item
                        key={t.id}
                        glyph={t.icon}
                        name={t.label}
                        line={t.description}
                        onPick={() => {
                          close();
                          void t.add(view);
                        }}
                      />
                    ))}
                  </Fragment>
                ))
              }
            </ToolMenu>
          )}
          <Divider />
          {fold >= 1 ? (
            <ToolMenu label="Handles" glyph={ModelGlyphs[ui.mode]()} width={220} up={up}>
              {(close) => (
                <>
                  <Heading>Handles</Heading>
                  {GIZMO_MODES.map(([mode, name, key]) => (
                    <Item
                      key={mode}
                      glyph={ModelGlyphs[mode]()}
                      name={name}
                      shortcut={key}
                      checked={ui.mode === mode}
                      onPick={() => (modelUi.setMode(mode), close())}
                    />
                  ))}
                  <Heading>Snap</Heading>
                  {snapItems(close)}
                </>
              )}
            </ToolMenu>
          ) : (
            <>
              <div role="radiogroup" aria-label="Gizmo" className="flex items-center gap-0.5">
                {GIZMO_MODES.map(([mode, name, key]) => (
                  <ToolButton
                    key={mode}
                    label={name}
                    shortcut={key}
                    on={ui.mode === mode}
                    onClick={() => modelUi.setMode(mode)}
                  >
                    {ModelGlyphs[mode]()}
                  </ToolButton>
                ))}
              </div>
              <ToolMenu
                label="Snap"
                glyph={ModelGlyphs.snap()}
                wide={wide(ui.snap ? `${ui.snap} mm` : 'Off')}
                width={200}
                up={up}
              >
                {snapItems}
              </ToolMenu>
            </>
          )}
          <Divider />
          {importButton}
          {exportButton}
        </>
      )}
    </div>
  );
}
