import { useState } from 'react';

// Shared accordion scaffolding for the editor context menu's element and multi-selection branches: an
// at-most-one-open accordion (sectionProps). The colour rows and side flyouts that once shared it left with the
// Appearance flyout (docs/specs/002-project-scope/not-in-livehuddle.md
// "Element looks, layers, opacity and rotation").
//
// The menu opens with the element's own section laid open (docs/specs/008-canvas/canvas-and-palette.md "Selection
// popover"; the owner, 2026-11-29: "I have to go into a menu and then sub menu"): until a row is toggled, every
// section but Size is open. A piece's menu holds at most one section of its own (more fold behind the row that opens
// its settings dialog), and Size is a measurement, rarely the reason for the menu.
const AUTO = Symbol('auto');
const NOT_AUTO: ReadonlySet<string> = new Set(['size']);

export function useContextMenuScaffold(start: 'auto' | 'closed' = 'auto') {
  // Which collapsible section is open, at most one once a row is toggled (null = all collapsed, AUTO = as opened).
  // Rows sit flush; the MenuGroupSeparator bands are the only rules. The settings dialog starts `closed`: its card
  // surface opens the first section as it arrives (MenuCardSurface), so only one is ever open.
  const [openSection, setOpenSection] = useState<string | null | typeof AUTO>(
    start === 'auto' ? AUTO : null,
  );
  const sectionProps = (id: string) => {
    const open = openSection === AUTO ? !NOT_AUTO.has(id) : openSection === id;
    return {
      open,
      onToggle: () => setOpenSection(open ? null : id),
      flush: true,
    };
  };
  return { sectionProps };
}
