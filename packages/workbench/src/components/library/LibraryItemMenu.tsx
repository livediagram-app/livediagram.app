'use client';

// The More button on a Library tile's corner and its menu, Rename and Delete (liveworkspace/docs/specs/006-media/libraries.md
// "Who may do what"): the palette's tiles and livedocuments' saved page designs. A command menu (docs/specs/004-interface-design/menus.md)
// on the shared hooks: opening puts focus on Rename, the arrows, Home and End walk the rows, Escape closes this menu alone
// (never the dialog it sits in) and hands focus back to More, Tab closes it, an outside press closes it.

import { useRef } from 'react';
import { MenuTreeContext, useClickOutside, useMenu, useMenuButton } from '@liveworkspace/ui';
import { LibraryDeleteIcon, LibraryMoreIcon, LibraryRenameIcon } from './library-icons';

const MENU_ROW =
  'flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100 focus-visible:outline-none dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800';

export function LibraryItemMenu({
  title,
  className,
  buttonClassName,
  onRename,
  onDelete,
}: {
  // The item's name: the button reads "More for <title>", the menu "<title> actions".
  title: string;
  // Where the button sits on its tile.
  className: string;
  // The button's look, given whether its menu is open.
  buttonClassName: (open: boolean) => string;
  onRename: () => void;
  onDelete: () => void;
}) {
  const { open, close, toggle, initialFocus, trigger, onTriggerKeyDown, setTrigger } =
    useMenuButton();
  const root = useRef<HTMLDivElement>(null);
  useClickOutside(root, close, open);
  return (
    <div ref={root} className={className}>
      <button
        ref={setTrigger}
        type="button"
        aria-label={`More for ${title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={onTriggerKeyDown}
        className={buttonClassName(open)}
      >
        <LibraryMoreIcon />
      </button>
      {open ? (
        <ItemMenu
          title={title}
          trigger={trigger}
          initialFocus={initialFocus}
          onClose={close}
          onRename={onRename}
          onDelete={onDelete}
        />
      ) : null}
    </div>
  );
}

function ItemMenu({
  title,
  trigger,
  initialFocus,
  onClose,
  onRename,
  onDelete,
}: {
  title: string;
  trigger: HTMLElement | null;
  initialFocus: ReturnType<typeof useMenuButton>['initialFocus'];
  onClose: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const { attach, surfaceProps, tree } = useMenu({
    onClose,
    trigger,
    initialFocus,
    label: `${title} actions`,
  });
  return (
    <MenuTreeContext.Provider value={tree}>
      <div
        ref={attach}
        {...surfaceProps}
        className="absolute right-0 top-7 z-10 w-28 rounded-md border border-slate-200 bg-white p-1 shadow-lg outline-none dark:border-slate-700 dark:bg-slate-900"
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={MENU_ROW}
          onClick={() => {
            onClose();
            onRename();
          }}
        >
          <LibraryRenameIcon /> Rename
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          className={MENU_ROW}
          onClick={() => {
            onClose();
            onDelete();
          }}
        >
          <LibraryDeleteIcon /> Delete
        </button>
      </div>
    </MenuTreeContext.Provider>
  );
}
