'use client';

// The selection menu (liveworkspace/docs/specs/004-index/send-to-plan.md "The selection menu", Work Tracker 1462):
// Cut, Copy and Paste, then one group of what to do with the words: Comment and Add Action where the app notes words,
// Send to Plan and Send to Diagram, for the words picked in an article's writing. Drawn by the editor's SendToPlanHost
// from the one open request (selection-menu-store), on the shared PortalMenu: at the pointer for a right-click, under
// the words from the keyboard or from the press that picked them, docked to the screen's edge on a touch screen.
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import {
  lucideCircleCheck,
  lucideClipboardPaste,
  lucideCopy,
  lucideMessageSquare,
  lucideScissors,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { keyLabel } from '../../lib/key-label';
import { MenuActionRow, MenuGroupSeparator, PortalMenu } from '../primitives/PortalMenu';
import { SendToPlanMenuIcon } from '../send-to-plan/send-menu-item';
import { SendToDiagramIcon } from '../send-to-diagram/SendToDiagramIcon';
import { canReadClipboard } from './selection-clipboard';
import {
  closeSelectionMenu,
  currentSelectionMenu,
  onSelectionMenuChange,
  SELECTION_MENU_ATTR,
  type SelectionMenuRequest,
} from './selection-menu-store';

// Frames to wait for the placed menu before giving up on focusing its first row.
const FOCUS_TRIES = 10;

const CutIcon = lucideGlyph(lucideScissors, 16);
const CopyIcon = lucideGlyph(lucideCopy, 16);
const PasteIcon = lucideGlyph(lucideClipboardPaste, 16);
const CommentIcon = lucideGlyph(lucideMessageSquare, 16);
const ActionIcon = lucideGlyph(lucideCircleCheck, 16);

// A row's shortcut, as this computer spells it (⌘C, Ctrl+C), quiet at the row's right edge.
function Keys({ k }: { k: string }) {
  return (
    <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">{keyLabel(k)}</span>
  );
}

/** The open selection menu, if any: mounted once, by SendToPlanHost. */
export function SelectionMenuHost() {
  // The server draws none: nothing opens it before the page is live.
  const request = useSyncExternalStore(
    onSelectionMenuChange,
    currentSelectionMenu,
    currentSelectionMenu,
  );
  if (!request) return null;
  // Docked, it follows the words as the handles move: the same menu, moved, rather than drawn again.
  return <SelectionMenu key={request.docked ? 'docked' : request.id} request={request} />;
}

export function SelectionMenu({ request }: { request: SelectionMenuRequest }) {
  const { actions, docked } = request;
  // Docked, or opened by the press that picked the words: focus stays where it is (moving it could clear the words a
  // touch picked, and would take ⌘C and the note keys from words a mouse just picked).
  const still = docked || !!request.quiet;
  const close = () => closeSelectionMenu(request.id);
  const then = (fn: () => void) => () => {
    close();
    fn();
  };
  // Escape closes it wherever focus is (a docked menu leaves focus in the writing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSelectionMenu(request.id);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [request.id]);
  // Not docked, focus goes to the first row, as the menu key promises. The shared menu leaves focus in the writing
  // while it is being edited (useMenu), where Arrow keys would move the caret and Enter replace the words. The rows
  // put the caret back on the words before they act (article-selection-menu's restore).
  const rows = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (still) return;
    // The menu shows once it is placed, a frame or two after it mounts: keep trying until a row has focus.
    let tries = FOCUS_TRIES;
    let frame = 0;
    const focusFirst = () => {
      const box = rows.current;
      if (box?.contains(document.activeElement)) return;
      box
        ?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')
        ?.focus({ preventScroll: true });
      if (!box?.contains(document.activeElement) && --tries > 0)
        frame = requestAnimationFrame(focusFirst);
    };
    focusFirst();
    return () => cancelAnimationFrame(frame);
  }, [still, request.id]);
  // Comment and Add Action: live where the words may take a note, greyed with the reason where the session may note
  // but not there (the Title, a table).
  const notes = !!(actions.comment || actions.addAction || actions.noteWhy);
  // A touch screen has no keys to show.
  const keys = (k: string) => (docked ? undefined : <Keys k={k} />);
  // Comment or Add Action: its verb on the words, or greyed with why these words take none (a greyed row never runs
  // its press).
  const noteRow = (label: string, icon: ReactNode, k: string, verb?: (() => void) | null) => (
    <MenuActionRow
      plain
      label={label}
      icon={icon}
      aside={verb ? keys(k) : undefined}
      disabled={!verb}
      why={verb ? null : actions.noteWhy}
      onClick={then(verb ?? close)}
    />
  );
  return (
    <PortalMenu
      anchor={request.anchor}
      point={request.at}
      placement={request.placement}
      onClose={close}
      label="Selection"
      landmark="Selection actions"
      initialFocus={still ? 'none' : 'first'}
    >
      <div ref={rows} {...{ [SELECTION_MENU_ATTR]: '' }} className="contents">
        {actions.cut ? (
          <MenuActionRow
            plain
            label="Cut"
            icon={<CutIcon />}
            aside={keys('Mod-x')}
            onClick={then(actions.cut)}
          />
        ) : null}
        <MenuActionRow
          plain
          label="Copy"
          icon={<CopyIcon />}
          aside={keys('Mod-c')}
          onClick={then(actions.copy)}
        />
        {actions.paste ? (
          <MenuActionRow
            plain
            label="Paste"
            icon={<PasteIcon />}
            aside={keys('Mod-v')}
            disabled={!canReadClipboard()}
            onClick={then(actions.paste)}
          />
        ) : null}
        {notes || actions.sendToPlan || actions.sendToDiagram ? <MenuGroupSeparator /> : null}
        {notes ? (
          <>
            {noteRow('Comment', <CommentIcon />, 'Mod-Alt-m', actions.comment)}
            {noteRow('Add Action', <ActionIcon />, 'Mod-Alt-a', actions.addAction)}
          </>
        ) : null}
        {actions.sendToPlan ? (
          <MenuActionRow
            plain
            label="Send to Plan"
            icon={<SendToPlanMenuIcon />}
            onClick={then(actions.sendToPlan)}
          />
        ) : null}
        {actions.sendToDiagram ? (
          <MenuActionRow
            plain
            label="Send to Diagram"
            icon={<SendToDiagramIcon />}
            onClick={then(actions.sendToDiagram)}
          />
        ) : null}
      </div>
    </PortalMenu>
  );
}
