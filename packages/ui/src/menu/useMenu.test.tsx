// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MenuTreeContext } from './menu-tree';
import { useMenu } from './useMenu';
import type { MenuInitialFocus } from './menu-keys';

function Menu({
  onClose,
  trigger = null,
  initialFocus,
  label,
  children,
}: {
  onClose: () => void;
  trigger?: HTMLElement | null;
  initialFocus?: MenuInitialFocus;
  label?: string;
  children: ReactNode;
}) {
  const { attach, tree, surfaceProps } = useMenu({ onClose, trigger, initialFocus, label });
  return (
    <MenuTreeContext.Provider value={tree}>
      <div ref={attach} {...surfaceProps}>
        {children}
      </div>
    </MenuTreeContext.Provider>
  );
}

// A trigger that opens a menu of three verbs; a button after it to Tab to.
function Harness({
  onPick = () => {},
  initialFocus,
  extra,
}: {
  onPick?: (verb: string) => void;
  initialFocus?: MenuInitialFocus;
  extra?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
  const pick = (verb: string) => () => {
    onPick(verb);
    setOpen(false);
  };
  return (
    <>
      <button ref={setTrigger} aria-label="Folder actions" onClick={() => setOpen((o) => !o)}>
        ⋯
      </button>
      {open ? (
        <Menu onClose={() => setOpen(false)} trigger={trigger} initialFocus={initialFocus}>
          <button role="menuitem" tabIndex={-1} onClick={pick('rename')}>
            Rename
          </button>
          <button role="menuitem" tabIndex={-1} aria-disabled="true" onClick={pick('move')}>
            Change Folder
          </button>
          <button role="menuitem" tabIndex={-1} onClick={pick('delete')}>
            Delete
          </button>
          {extra}
        </Menu>
      ) : null}
      <button>After</button>
    </>
  );
}

const open = () => {
  const trigger = screen.getByRole('button', { name: 'Folder actions' });
  trigger.focus();
  fireEvent.click(trigger);
  return screen.getByRole('menu');
};
const key = (k: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement!, { key: k, ...init });
const focused = () => document.activeElement?.textContent;

describe('useMenu', () => {
  it('moves focus to the first item on open and names the menu by its trigger', () => {
    render(<Harness />);
    const menu = open();
    expect(focused()).toBe('Rename');
    expect(menu.getAttribute('aria-label')).toBe('Folder actions');
    expect(menu.getAttribute('data-menu-surface')).toBe('command');
  });

  it('points the trigger at the open menu with aria-controls', () => {
    render(<Harness />);
    const menu = open();
    expect(
      screen.getByRole('button', { name: 'Folder actions' }).getAttribute('aria-controls'),
    ).toBe(menu.id);
  });

  it('walks the items with the arrows, wrapping, and Home / End', () => {
    render(<Harness />);
    open();
    key('ArrowDown');
    expect(focused()).toBe('Change Folder');
    key('ArrowDown');
    key('ArrowDown');
    expect(focused()).toBe('Rename');
    key('ArrowUp');
    expect(focused()).toBe('Delete');
    key('Home');
    expect(focused()).toBe('Rename');
    key('End');
    expect(focused()).toBe('Delete');
  });

  it('finds an item by its first letters', () => {
    render(<Harness />);
    open();
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    key('d');
    expect(focused()).toBe('Delete');
    key('c');
    // 'dc' within the window matches nothing: focus stays.
    expect(focused()).toBe('Delete');
    now.mockReturnValue(2000);
    key('c');
    expect(focused()).toBe('Change Folder');
    now.mockRestore();
  });

  // Work Tracker 1380: a space inside a search joined nothing and pressed the focused row.
  it('takes a space typed mid-search into the search, never pressing the row', () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    open();
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    key('d');
    key('e');
    expect(focused()).toBe('Delete');
    key(' ');
    expect(onPick).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeTruthy();
    // After the pause a space is a press again.
    now.mockReturnValue(2000);
    key(' ');
    expect(onPick).toHaveBeenLastCalledWith('delete');
    now.mockRestore();
  });

  it('activates with Enter and Space, and returns focus to the trigger', () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    open();
    key('Enter');
    expect(onPick).toHaveBeenLastCalledWith('rename');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Folder actions' }));
    open();
    key('End');
    key(' ');
    expect(onPick).toHaveBeenLastCalledWith('delete');
  });

  it('never activates a disabled item', () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    open();
    key('ArrowDown');
    key('Enter');
    expect(onPick).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('closes on Escape and returns focus to the trigger', () => {
    render(<Harness />);
    open();
    key('Escape');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Folder actions' }));
  });

  it('returns focus to the trigger when the hook stays mounted and only the surface goes', () => {
    // The account menu's shape: useMenu lives in the control, the surface is drawn under `open &&`, so
    // the surface has left the page (focus on the body) before the effect's cleanup runs.
    function Kept() {
      const [open, setOpen] = useState(false);
      const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);
      const { attach, surfaceProps } = useMenu({ open, onClose: () => setOpen(false), trigger });
      return (
        <>
          <button ref={setTrigger} aria-label="Account" onClick={() => setOpen((o) => !o)}>
            A
          </button>
          {open && (
            <div ref={attach} {...surfaceProps}>
              <button role="menuitem" tabIndex={-1}>
                Settings
              </button>
            </div>
          )}
        </>
      );
    }
    render(<Kept />);
    const trigger = screen.getByRole('button', { name: 'Account' });
    trigger.focus();
    fireEvent.click(trigger);
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Settings' }));
    key('Escape');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('leaves focus where a click outside put it, when the surface goes', () => {
    function Kept() {
      const [open, setOpen] = useState(true);
      const { attach, surfaceProps } = useMenu({ open, onClose: () => setOpen(false) });
      return (
        <>
          <input aria-label="Elsewhere" onFocus={() => setOpen(false)} />
          {open && (
            <div ref={attach} {...surfaceProps}>
              <button role="menuitem" tabIndex={-1}>
                Settings
              </button>
            </div>
          )}
        </>
      );
    }
    render(<Kept />);
    const elsewhere = screen.getByRole('textbox', { name: 'Elsewhere' });
    act(() => elsewhere.focus());
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
  });

  it('closes on Tab and moves to the control after the trigger', () => {
    render(<Harness />);
    open();
    key('Tab');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(focused()).toBe('After');
  });

  it('closes when focus moves outside, and stays open through a blur to nowhere', () => {
    render(<Harness />);
    open();
    fireEvent.focusOut(document.activeElement!, { relatedTarget: null });
    expect(screen.getByRole('menu')).toBeTruthy();
    const after = screen.getByRole('button', { name: 'After' });
    fireEvent.focusOut(document.activeElement!, { relatedTarget: after });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('stops the keys it handles from reaching listeners outside the menu', () => {
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    render(<Harness />);
    open();
    key('ArrowDown');
    key('x', { ctrlKey: true });
    document.removeEventListener('keydown', outside);
    expect(outside).toHaveBeenCalledTimes(1);
    expect(outside.mock.calls[0]![0]).toHaveProperty('ctrlKey', true);
  });

  it('opens on the last item, or without taking focus, when asked', () => {
    const { unmount } = render(<Harness initialFocus="last" />);
    open();
    expect(focused()).toBe('Delete');
    unmount();
    render(<Harness initialFocus="none" />);
    open();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Folder actions' }));
  });

  it('lands on the checked entry of a one-of-a-set menu', () => {
    render(
      <Menu onClose={() => {}}>
        <button role="menuitemradio" aria-checked="false" tabIndex={-1}>
          Diagram
        </button>
        <button role="menuitemradio" aria-checked="true" tabIndex={-1}>
          Draw
        </button>
      </Menu>,
    );
    expect(focused()).toBe('Draw');
  });

  it('is named by a header it owns before its trigger', () => {
    render(
      <Menu onClose={() => {}} label={undefined}>
        <div data-menu-label="" id="h" aria-hidden="true">
          Retros
        </div>
        <button role="menuitem" tabIndex={-1}>
          Rename
        </button>
      </Menu>,
    );
    expect(screen.getByRole('menu').getAttribute('aria-labelledby')).toBe('h');
  });

  it('leaves the caret in a text edit that holds focus on open', () => {
    function Editing() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <input aria-label="Label" onChange={() => setOpen(true)} />
          {open ? (
            <Menu onClose={() => {}}>
              <button role="menuitem" tabIndex={-1}>
                Bold
              </button>
            </Menu>
          ) : null}
        </>
      );
    }
    render(<Editing />);
    const input = screen.getByRole('textbox', { name: 'Label' });
    input.focus();
    fireEvent.change(input, { target: { value: 'a' } });
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(document.activeElement).toBe(input);
  });

  it('warns when it opens with nothing to focus', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Menu onClose={() => {}}>{null}</Menu>);
    expect(warn).toHaveBeenCalledWith('[menu] opened with no items', expect.anything());
    warn.mockRestore();
  });

  // A menu with more rows than fit scrolls itself to the row focus reaches, never the page (Work Tracker 1600).
  it('keeps the row the keys reach in view in a scrolling menu', () => {
    const ROW = 28;
    const VIEW = 140; // five rows
    const rows = Array.from({ length: 30 }, (_, i) => `Row ${i}`);
    // jsdom has no layout: the surface is VIEW tall and scrolls a list of ROW-tall rows, the first at the top.
    const isSurface = (el: Element) => el.hasAttribute('data-menu-surface');
    const index = (el: Element) => Array.from(el.parentElement!.children).indexOf(el);
    const spies = [
      vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return isSurface(this) ? rows.length * ROW : 0;
      }),
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return isSurface(this) ? VIEW : 0;
      }),
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        const top = isSurface(this) ? 0 : index(this) * ROW - this.parentElement!.scrollTop;
        return new DOMRect(0, top, 160, isSurface(this) ? VIEW : ROW);
      }),
    ];
    try {
      render(
        <Menu onClose={() => {}}>
          {rows.map((name) => (
            <button key={name} role="menuitem" tabIndex={-1}>
              {name}
            </button>
          ))}
        </Menu>,
      );
      const menu = screen.getByRole('menu');
      expect(focused()).toBe('Row 0');
      expect(menu.scrollTop).toBe(0);
      for (let i = 0; i < 9; i++) key('ArrowDown');
      // Row 9 (252 to 280) and its 4 px of room, at the bottom of the 140 px view.
      expect(focused()).toBe('Row 9');
      expect(menu.scrollTop).toBe(9 * ROW + ROW + 4 - VIEW);
      // A row still in view leaves the scroll alone; one above it scrolls back up to it.
      key('ArrowUp');
      expect(menu.scrollTop).toBe(9 * ROW + ROW + 4 - VIEW);
      key('Home');
      expect(focused()).toBe('Row 0');
      expect(menu.scrollTop).toBe(0);
      key('End');
      expect(menu.scrollTop).toBe(rows.length * ROW + 4 - VIEW);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });

  it('opens a scrolling menu with its checked entry in view', () => {
    const ROW = 28;
    const VIEW = 140;
    const isSurface = (el: Element) => el.hasAttribute('data-menu-surface');
    const spies = [
      vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return isSurface(this) ? 30 * ROW : 0;
      }),
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return isSurface(this) ? VIEW : 0;
      }),
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (isSurface(this)) return new DOMRect(0, 0, 160, VIEW);
        const i = Array.from(this.parentElement!.children).indexOf(this);
        return new DOMRect(0, i * ROW - this.parentElement!.scrollTop, 160, ROW);
      }),
    ];
    try {
      render(
        <Menu onClose={() => {}}>
          {Array.from({ length: 30 }, (_, i) => (
            <button key={i} role="menuitemradio" aria-checked={i === 20} tabIndex={-1}>
              {`Row ${i}`}
            </button>
          ))}
        </Menu>,
      );
      expect(focused()).toBe('Row 20');
      expect(screen.getByRole('menu').scrollTop).toBe(20 * ROW + ROW + 4 - VIEW);
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});

describe('useMenu submenus', () => {
  function Tree({ onRootClose = () => {} }: { onRootClose?: () => void }) {
    const [rootOpen, setRootOpen] = useState(true);
    const [subOpen, setSubOpen] = useState(false);
    return (
      <>
        <button>Before</button>
        {rootOpen ? (
          <Menu
            onClose={() => {
              onRootClose();
              setRootOpen(false);
            }}
          >
            <button role="menuitem" tabIndex={-1}>
              Rename
            </button>
            <button
              role="menuitem"
              tabIndex={-1}
              aria-haspopup="menu"
              aria-expanded={subOpen}
              aria-controls={subOpen ? 'sub' : undefined}
              onClick={() => setSubOpen((o) => !o)}
            >
              Use as Default for
            </button>
            {subOpen ? <SubMenu onClose={() => setSubOpen(false)} /> : null}
          </Menu>
        ) : null}
        <button>After</button>
      </>
    );
  }
  function SubMenu({ onClose }: { onClose: () => void }) {
    const { attach, surfaceProps } = useMenu({ onClose });
    return (
      <div ref={attach} {...surfaceProps} id="sub">
        <button role="menuitemcheckbox" aria-checked="false" tabIndex={-1}>
          Diagrams
        </button>
        <button role="menuitemcheckbox" aria-checked="true" tabIndex={-1}>
          Whiteboards
        </button>
      </div>
    );
  }

  it('opens with Right Arrow, focuses inside, and Left Arrow comes back to the trigger', () => {
    render(<Tree />);
    key('ArrowDown');
    expect(focused()).toBe('Use as Default for');
    key('ArrowRight');
    expect(focused()).toBe('Diagrams');
    expect(document.getElementById('sub')?.getAttribute('data-menu-parent')).toBe(
      screen.getAllByRole('menu')[0]!.id,
    );
    key('ArrowLeft');
    expect(document.getElementById('sub')).toBeNull();
    expect(focused()).toBe('Use as Default for');
  });

  it('closes only the submenu on Escape', () => {
    render(<Tree />);
    key('ArrowDown');
    key('Enter');
    expect(focused()).toBe('Diagrams');
    key('Escape');
    expect(document.getElementById('sub')).toBeNull();
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(focused()).toBe('Use as Default for');
  });

  it('closes the whole tree on Tab', () => {
    const onRootClose = vi.fn();
    render(<Tree onRootClose={onRootClose} />);
    key('ArrowDown');
    key('ArrowRight');
    key('Tab');
    expect(onRootClose).toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('Enter on an open submenu trigger goes into it rather than closing it', () => {
    render(<Tree />);
    key('ArrowDown');
    key('ArrowRight');
    key('ArrowLeft');
    key('ArrowRight');
    screen.getByText<HTMLElement>('Use as Default for').focus();
    key('Enter');
    expect(focused()).toBe('Diagrams');
  });
});
