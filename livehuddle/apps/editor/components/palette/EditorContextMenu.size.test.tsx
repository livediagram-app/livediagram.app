// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livehuddle/document';
import { EditorContextMenu } from './EditorContextMenu';
import type { EditorContextMenuProps } from './EditorContextMenu.types';

// docs/specs/008-canvas/element-size.md "Scope": the Size section shows only where the width and height are the
// person's to set. A Diagram Board's Size repeated its Type section's sizes (the owner, 2026-11-30: "a size accordion
// that does nothing").
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

function open(el: Element, tools: boolean) {
  const given: Record<string, unknown> = {
    menu: { mode: 'element', elementId: el.id, x: 10, y: 10, ...(tools ? { tools: true } : {}) },
    elements: [el],
    selectionElements: [el],
    layers: [],
    theme: undefined,
  };
  const props = new Proxy(given, {
    get: (t, k: string) => (k in t ? t[k] : vi.fn()),
    has: () => true,
  }) as unknown as EditorContextMenuProps;
  const Host = () => EditorContextMenu(props);
  render(<Host />);
}

const hasSize = () => screen.queryAllByRole('button').some((b) => b.textContent?.trim() === 'Size');

describe('the element settings’ Size section', () => {
  for (const tools of [true, false]) {
    const where = tools ? 'the settings dialog' : 'the right-click menu';
    it(`is offered for a Room in ${where}`, () => {
      open({ ...createShape('room', 0, 0), id: 'r' }, tools);
      expect(hasSize()).toBe(true);
    });
    it(`is not offered for a Diagram Board, a Screen or a Chair in ${where}`, () => {
      for (const kind of ['diagram-board', 'screen', 'chair'] as const) {
        open({ ...createShape(kind, 0, 0), id: kind }, tools);
        expect(hasSize(), kind).toBe(false);
        cleanup();
      }
    });
  }
});
