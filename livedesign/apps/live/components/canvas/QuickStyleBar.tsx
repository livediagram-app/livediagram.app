'use client';

// The Quick Style bar (docs/specs/008-canvas/quick-style-panel.md): the few most-used style choices for the selected
// shapes, arrows, paths, text and marks (or the marker or highlighter in hand). On a desktop, a sidebar docked on the
// canvas's left with every row's choices inline (QuickStyleSidebar). On a phone its rows join the page's Appearance
// sheet ("On a phone, in Appearance"), each opening its own bottom sheet.

import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import type { QuickSwatchRole, QuickSwatchSlot } from '@livedesign/design';
import type { QuickStyleApi } from '@/hooks/canvas/useQuickStyle';
import {
  setQuickStylePhoneRows,
  useQuickStyleBarSlot,
  useQuickStyleSidebarSlot,
} from '@/lib/quick-style-bar-slots';
import { track } from '@/lib/telemetry';
import { SwatchOverridePopover } from '@liveworkspace/workbench/components/canvas/SwatchOverridePopover';
import { TitlePopoverButton, titleButtonClass } from './TitlePopoverButton';
import {
  QUICK_BAR_SECTIONS,
  type QuickBarSectionId,
  QuickSectionIcon,
  QuickSectionRow,
  sectionOfRole,
  sectionPopoverWidth,
  sectionShows,
  sectionTitle,
} from './quick-style-sections';
import { QuickStyleSidebar } from './QuickStyleSidebar';

// The swatch whose custom-colour popover is open.
type Editing = { role: QuickSwatchRole; slot: QuickSwatchSlot; anchor: HTMLButtonElement };

export function QuickStyleBar({
  quickStyle,
  pageId,
  hidden,
}: {
  quickStyle: QuickStyleApi;
  // The page it sits on (quickStyleBarPage).
  pageId: string | null;
  // Zen, embeds, split view, turned off, or a context menu open: the bar stands down.
  hidden: boolean;
}) {
  const isMobile = useIsMobileViewport();
  const { view } = quickStyle;
  const active = !hidden && view !== null && pageId !== null;
  // A phone's sheets mount in its page's title-bar row; a desktop's sidebar in its place down the canvas's left.
  const slot = useQuickStyleBarSlot(active && isMobile ? pageId : null);
  const sidebarSlot = useQuickStyleSidebarSlot();
  const [editing, setEditing] = useState<Editing | null>(null);
  // On a phone: each row's sheet opens as its count rises (TitlePopoverButton's openRequest).
  const [asks, setAsks] = useState<Partial<Record<QuickBarSectionId, number>>>({});
  const phone = active && isMobile && slot !== null;
  const desk = active && !isMobile && sidebarSlot !== null;
  const shown = phone || desk;
  const sections = view ? QUICK_BAR_SECTIONS.filter((s) => sectionShows(s.id, view)) : [];

  // On a phone, the rows its page's Appearance lists, each with its value as its icon; taken back as the bar goes.
  useLayoutEffect(() => {
    if (!phone || !pageId || !view) return;
    setQuickStylePhoneRows(pageId, {
      pageId,
      rows: sections.map((s) => ({
        id: s.id,
        name: s.name,
        line: s.line,
        icon: <QuickSectionIcon id={s.id} view={view} />,
      })),
      open: (id) => {
        const section = QUICK_BAR_SECTIONS.find((s) => s.id === id);
        if (!section) return;
        track('UI', 'Opened', `QuickStyle${section.name}`);
        setAsks((was) => ({ ...was, [section.id]: (was[section.id] ?? 0) + 1 }));
      },
    });
    return () => setQuickStylePhoneRows(pageId, null);
    // oxlint-disable-next-line react/exhaustive-deps -- `sections` follows `view`, so it is keyed on `view`
  }, [phone, pageId, view]);

  // A custom-colour popover outlives neither the bar nor its swatch.
  const editedColours = editing && view ? view.sections[sectionOfRole(editing.role)] : undefined;
  if (editing && (!shown || !editing.anchor.isConnected || !editedColours)) setEditing(null);
  if (!shown || !view) return null;
  const editedSwatch = editing ? editedColours?.swatches[editing.slot] : undefined;
  // A row's choices: under its title in the desktop sidebar, or alone in a phone's sheet, which the title names.
  const body = (id: QuickBarSectionId, showTitle: boolean) => (
    <div data-quick-style-row={id} onContextMenu={(e) => e.preventDefault()}>
      <QuickSectionRow
        id={id}
        view={view}
        quickStyle={quickStyle}
        showTitle={showTitle}
        onEditSwatch={(role, swatchSlot, anchor) => setEditing({ role, slot: swatchSlot, anchor })}
      />
    </div>
  );
  const editor =
    editing && editedSwatch ? (
      <SwatchOverridePopover
        key={`${editing.role}-${editing.slot}`}
        anchor={editing.anchor}
        label={`Custom colour for ${editedSwatch.override?.themeName ?? editedSwatch.name}, ${sectionTitle(sectionOfRole(editing.role))}`}
        colour={editedSwatch.color}
        overridden={editedSwatch.override !== undefined}
        themeNote={`Theme colour: ${editedSwatch.override?.themeName ?? editedSwatch.name}`}
        onSave={(hex) => quickStyle.setSwatchOverride(editing.role, editing.slot, hex)}
        onClear={() => quickStyle.clearSwatchOverride(editing.role, editing.slot)}
        onClose={() => setEditing(null)}
      />
    ) : null;

  if (phone && slot) {
    return createPortal(
      <>
        {sections.map((section) => (
          <TitlePopoverButton
            key={section.id}
            headless
            name={section.title}
            labelled={false}
            className={titleButtonClass}
            icon={null}
            width={sectionPopoverWidth(section.id)}
            openRequest={asks[section.id] ?? 0}
          >
            {body(section.id, false)}
          </TitlePopoverButton>
        ))}
        {editor}
      </>,
      slot.el,
    );
  }

  if (!sidebarSlot) return null;
  return createPortal(
    <>
      <QuickStyleSidebar sections={sections} row={(id) => body(id, true)} />
      {editor}
    </>,
    sidebarSlot,
  );
}
