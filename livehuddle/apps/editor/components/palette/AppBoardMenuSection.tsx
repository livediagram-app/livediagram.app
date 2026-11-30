'use client';

// An app board's setting in the element menu (docs/specs/009-elements/app-boards.md; team-pieces.md "Plan Board"):
// whether a file is chosen (never its name: the board keeps none) and which tab, Choose, which opens Show on the
// <Board> and closes the menu, Clear, and Open in <app> once chosen. Only an Editor's menu renders it.
import { useSyncExternalStore } from 'react';
import { appBoardFile, type AppBoardKind, type ShapeElement } from '@livehuddle/document';
import { AppBrandMark } from '@livehuddle/ui';
import { MenuAccordionSection } from '@liveworkspace/workbench/components/primitives/PortalMenu';
import { ToolsMenuGlyph } from '@liveworkspace/workbench/components/palette/context-menu-icons';
import { liveEmbedItemHref } from '@liveworkspace/workbench/components/live-embed/live-embed-target';
import { openScreenPicker } from '@/lib/office/screen-picker-store';
import { ScreenSourcePanel } from '@/components/dialogs/screen-source-panel';
import { appBoardWords } from '@/components/canvas/collab/app-board-words';

const preload = () => void ScreenSourcePanel.preload();
const NEVER_CHANGES = () => () => {};
const pageHost = () => window.location.host;

export function AppBoardMenuSection({
  kind,
  target,
  sectionProps,
  onClear,
  onCloseMenu,
}: {
  kind: AppBoardKind;
  target: ShapeElement;
  sectionProps: (id: string) => { open: boolean; onToggle: () => void };
  onClear: () => void;
  onCloseMenu?: () => void;
}) {
  const words = appBoardWords(kind);
  const file = appBoardFile(target);
  const host = useSyncExternalStore(NEVER_CHANGES, pageHost, () => null);
  const href = file && host ? liveEmbedItemHref(words.app, file.liveItem.itemId, host) : null;
  return (
    <MenuAccordionSection title={words.heading} icon={<ToolsMenuGlyph />} {...sectionProps(kind)}>
      <div className="px-3 pt-1">
        <div
          data-plan-board-source={file ? 'plan' : 'none'}
          className="flex min-w-0 items-center gap-2 rounded-md bg-slate-50 px-2 py-1.5 dark:bg-slate-800/60"
        >
          <AppBrandMark app={words.app} className="size-4 shrink-0" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
              {file ? words.planChosen : words.nothingChosen}
            </span>
            {file ? (
              <span className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                {file.liveTab ? words.chosenBoard : words.firstBoard}
              </span>
            ) : null}
          </span>
        </div>
        <div className="flex gap-1.5 py-2">
          <button
            type="button"
            onPointerEnter={preload}
            onFocus={preload}
            onClick={() => {
              openScreenPicker(target.id, 'file');
              onCloseMenu?.();
            }}
            className="h-7 flex-1 cursor-pointer rounded-md bg-brand-700 px-2 text-[11px] font-semibold text-white transition hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-700"
          >
            {file ? words.change : words.choose}
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={!file}
            className="h-7 flex-1 cursor-pointer rounded-md bg-slate-100 px-2 text-[11px] font-medium text-slate-700 transition hover:bg-slate-200 disabled:cursor-default disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {words.clear}
          </button>
        </div>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer noopener"
            data-plan-board-open=""
            className="mb-2 flex h-7 cursor-pointer items-center justify-center rounded-md px-2 text-[11px] font-medium text-brand-700 ring-1 ring-slate-200 transition hover:bg-slate-50 dark:text-brand-300 dark:ring-slate-700 dark:hover:bg-slate-800"
          >
            {words.open(words.app)}
          </a>
        ) : null}
        <p className="pb-1.5 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
          {words.menuLine}
        </p>
      </div>
    </MenuAccordionSection>
  );
}
