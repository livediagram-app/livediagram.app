'use client';

// The selection bar's ⋯ menu (docs/specs/032-model/model-pages.md "The selection bar"): Mirror and Align, each a full
// width row; a row opens its choices in the same menu, a row back at their top. M and L open it at their choices.
import { useEffect, useState } from 'react';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import * as act from '@/lib/model-editor/model-actions';
import { ModelAlignGrid } from './ModelAlignGrid';
import { ModelGlyphs } from './model-icons';
import { Item } from './model-tool-parts';

export type MorePane = 'list' | 'mirror' | 'align';

const AXES = ['X', 'Y', 'Z'] as const;
const MIRROR_WORDS = ['Left to Right', 'Front to Back', 'Top to Bottom'] as const;

export function ModelMoreMenu({
  model: view,
  alone,
  start,
  onStarted,
  close,
}: {
  model: ModelEditorView;
  // One unit selected: Align lines it up on the plate rather than with others.
  alone: boolean;
  // The pane it opens on (a key's), handed back to the list once read.
  start: MorePane;
  onStarted: () => void;
  close: () => void;
}) {
  const [pane, setPane] = useState(start);
  useEffect(() => onStarted(), [onStarted]);
  if (pane === 'list')
    return (
      <div className="p-1">
        <Item
          glyph={ModelGlyphs.mirror()}
          name="Mirror"
          line="Flip it on X, Y or Z"
          shortcut="M"
          onPick={() => setPane('mirror')}
        />
        <Item
          glyph={ModelGlyphs.align()}
          name="Align"
          line={alone ? 'Line it up on the plate' : 'Line the parts up with each other'}
          shortcut="L"
          onPick={() => setPane('align')}
        />
      </div>
    );
  return (
    <div className="p-1">
      <button
        type="button"
        onClick={() => setPane('list')}
        className="mb-1 flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs font-semibold text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m15 6-6 6 6 6" />
        </svg>
        {pane === 'mirror' ? 'Mirror' : 'Align'}
      </button>
      {pane === 'mirror' ? (
        ([0, 1, 2] as const).map((axis) => (
          <Item
            key={axis}
            name={`${AXES[axis]}: ${MIRROR_WORDS[axis]}`}
            shortcut={AXES[axis]}
            onPick={() => {
              act.mirror(view, axis);
              close();
            }}
          />
        ))
      ) : (
        <ModelAlignGrid model={view} alone={alone} onDone={close} />
      )}
    </div>
  );
}
