'use client';

// A Whiteboard's section in the element menu (docs/specs/009-elements/whiteboard.md "The face"): how many marks it
// holds, Download PNG, and an Editor's Clear Board, asked first. The host passes `onClear` only at `can.level ===
// 'edit'`.

import type { ShapeElement } from '@livehuddle/document';
import { Glyph, Prims } from '@livehuddle/ui';
import { lucidePresentation } from '@liveworkspace/icons/lucide';
import { MENU_ICON_PX } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import { MenuAccordionSection } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { useConfirm } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { track } from '@/lib/telemetry';
import { downloadBoardPng } from '@/lib/whiteboard/paint-board';

type SectionProps = (id: string) => { open: boolean; onToggle: () => void };

const ROW =
  'h-7 w-full cursor-pointer rounded-md bg-slate-100 px-2 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700';
const CLEAR =
  'h-7 w-full cursor-pointer rounded-md bg-rose-50 px-2 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-rose-50 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20 dark:disabled:hover:bg-rose-500/10';

/** "12 Marks on the Board", "1 Mark on the Board", or The Board Is Blank. */
export function whiteboardCountLine(count: number): string {
  if (count === 0) return 'The Board Is Blank';
  return `${count} ${count === 1 ? 'Mark' : 'Marks'} on the Board`;
}

export function WhiteboardMenuSection({
  target,
  sectionProps,
  onClear,
  onCloseMenu,
}: {
  target: ShapeElement;
  sectionProps: SectionProps;
  onClear?: () => void;
  /** Closes the element menu first: it sits a layer above the confirm, so it would cover the confirm's buttons. */
  onCloseMenu: () => void;
}) {
  const confirm = useConfirm();
  const count = target.whiteboardMarks?.length ?? 0;
  const clear = async () => {
    onCloseMenu();
    const ok = await confirm({
      title: 'Clear the whiteboard?',
      message: "This can't be undone. The board empties for everyone in the Space.",
      confirmLabel: 'Clear Board',
    });
    if (ok) onClear?.();
  };
  return (
    <MenuAccordionSection
      title="Whiteboard"
      icon={
        <Glyph size={MENU_ICON_PX} units={24}>
          <Prims prims={lucidePresentation} />
        </Glyph>
      }
      {...sectionProps('whiteboard')}
    >
      <div className="flex flex-col gap-1.5 px-3 pb-2 pt-1" data-whiteboard-menu="">
        <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-300">
          {whiteboardCountLine(count)}
        </p>
        <button
          type="button"
          className={ROW}
          onClick={() => {
            track('Canvas', 'Used', 'WhiteboardExport');
            void downloadBoardPng(target.whiteboardMarks);
          }}
        >
          Download PNG
        </button>
        {onClear ? (
          <button
            type="button"
            onClick={() => void clear()}
            disabled={count === 0}
            className={CLEAR}
          >
            Clear Board
          </button>
        ) : null}
      </div>
    </MenuAccordionSection>
  );
}
