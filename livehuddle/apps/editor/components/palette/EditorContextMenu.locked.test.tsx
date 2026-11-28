// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { EditorContextMenu } from './EditorContextMenu';
import type { EditorContextMenuProps } from './EditorContextMenu.types';

// docs/specs/008-canvas/element-locking.md "Finding and unlocking it", "Locking" and "Share roles": a right-click on a
// locked element opens the Locked element menu, Unlock alone; an unlocked element's and a selection's menus end in
// Lock; without the handlers (a Participant, a Viewer) neither shows.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function open(menu: Record<string, unknown>, elements: Element[], extra: Record<string, unknown>) {
  const given: Record<string, unknown> = {
    menu,
    elements,
    selectionElements: elements,
    onClose: vi.fn(),
    ...extra,
  };
  const props = new Proxy(given, {
    get: (t, k: string) => (k in t ? t[k] : vi.fn()),
    has: () => true,
  }) as unknown as EditorContextMenuProps;
  const Host = () => EditorContextMenu(props);
  render(<Host />);
  return given;
}

const row = (name: string) =>
  screen.queryAllByRole('button').find((b) => b.textContent?.trim() === name) ?? null;

const grass = { ...createShape('grass', 0, 0), id: 'g' } as Element;
const lockedGrass = { ...grass, locked: true } as Element;
const tree = { ...createShape('tree', 0, 0), id: 't' } as Element;
const at = { x: 10, y: 10 };

describe('a locked element’s menu', () => {
  it('is Unlock alone, and unlocking closes it', () => {
    const onUnlockElement = vi.fn();
    const onLockSelection = vi.fn();
    const given = open({ mode: 'element', elementId: 'g', ...at }, [lockedGrass], {
      onUnlockElement,
      onLockSelection,
    });
    expect(screen.queryAllByRole('button').map((b) => b.textContent?.trim())).toEqual(['Unlock']);
    row('Unlock')!.click();
    expect(onUnlockElement).toHaveBeenCalledWith('g');
    expect(given.onClose).toHaveBeenCalled();
    expect(onLockSelection).not.toHaveBeenCalled();
  });

  it('opens nothing for a session that may not unlock', () => {
    open({ mode: 'element', elementId: 'g', ...at }, [lockedGrass], {
      onUnlockElement: undefined,
      onLockSelection: undefined,
    });
    expect(row('Unlock')).toBeNull();
    expect(screen.queryAllByRole('button')).toEqual([]);
  });
});

describe('Lock in the element and selection menus', () => {
  it('ends an unlocked element’s menu, and locks the selection', () => {
    const onLockSelection = vi.fn();
    open({ mode: 'element', elementId: 'g', ...at }, [grass], { onLockSelection });
    row('Lock')!.click();
    expect(onLockSelection).toHaveBeenCalledTimes(1);
  });

  it('ends the selection menu', () => {
    const onLockSelection = vi.fn();
    open({ mode: 'multi', ...at }, [grass, tree], { onLockSelection });
    row('Lock')!.click();
    expect(onLockSelection).toHaveBeenCalledTimes(1);
  });

  it('is absent without onLockSelection', () => {
    open({ mode: 'element', elementId: 'g', ...at }, [grass], { onLockSelection: undefined });
    expect(row('Lock')).toBeNull();
    cleanup();
    open({ mode: 'multi', ...at }, [grass, tree], { onLockSelection: undefined });
    expect(row('Lock')).toBeNull();
  });
});
