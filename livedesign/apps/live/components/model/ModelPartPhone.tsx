'use client';

// On a phone, the Part panel goes where Quick Style goes (docs/specs/008-canvas/quick-style-panel.md "On a phone, in
// Appearance"; docs/specs/032-model/model-pages.md "The Part panel"): one row, Part, on the model page's Appearance
// sheet while a part is selected, opening the panel in a sheet of its own from the page's title bar.
import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { setQuickStylePhoneRows, useQuickStyleBarSlot } from '@/lib/quick-style-bar-slots';
import { track } from '@/lib/telemetry';
import { TitlePopoverButton, titleButtonClass } from '../canvas/TitlePopoverButton';
import { ModelPartPanel } from './ModelPartPanel';
import { ModelGlyphs } from './model-icons';

export function ModelPartPhone({ model, chosen }: { model: ModelEditorView; chosen: boolean }) {
  const pageId = chosen ? model.focusId : null;
  const slot = useQuickStyleBarSlot(pageId);
  const [ask, setAsk] = useState(0);
  useLayoutEffect(() => {
    if (!pageId || !slot) return;
    setQuickStylePhoneRows(pageId, {
      pageId,
      rows: [
        {
          id: 'part',
          name: 'Part',
          line: 'Size, position, colour and more',
          icon: ModelGlyphs.cube(),
        },
      ],
      open: () => {
        track('UI', 'Opened', 'ModelPartSheet');
        setAsk((n) => n + 1);
      },
    });
    return () => setQuickStylePhoneRows(pageId, null);
  }, [pageId, slot]);
  if (!pageId || !slot) return null;
  return createPortal(
    <TitlePopoverButton
      headless
      name="Part"
      labelled={false}
      className={titleButtonClass}
      icon={null}
      width={320}
      openRequest={ask}
    >
      <ModelPartPanel model={model} sheet />
    </TitlePopoverButton>,
    slot.el,
  );
}
