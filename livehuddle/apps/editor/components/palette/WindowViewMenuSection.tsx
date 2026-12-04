'use client';

// A Window's View (docs/specs/009-elements/room-builder.md "Its View"): what its glass shows, as picture tiles. In
// the Window's settings dialog and its element menu; an Editor's alone (the host passes no setter otherwise).

import { windowViewOf, type ShapeElement, type WindowView } from '@livehuddle/document';
import { MenuAccordionSection } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { WindowViewMenuGlyph } from '@/components/palette/context-menu-icons';
import { WindowViewTiles } from '@/components/palette/WindowViewTiles';

export function WindowViewMenuSection({
  target,
  sectionProps,
  onSetView,
}: {
  target: ShapeElement;
  sectionProps: (id: string) => { open: boolean; onToggle: () => void };
  onSetView: (view: WindowView) => void;
}) {
  const view = windowViewOf(target);
  return (
    <MenuAccordionSection
      title="View"
      icon={<WindowViewMenuGlyph />}
      {...sectionProps('window-view')}
    >
      <div className="px-2">
        <WindowViewTiles view={view} onSetView={onSetView} />
      </div>
      <p className="px-2 pb-1.5 pt-1 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
        What this window looks out on in 3D. Auto follows the Space: the city, or the countryside on
        Grass. See Through is clear glass.
      </p>
    </MenuAccordionSection>
  );
}
