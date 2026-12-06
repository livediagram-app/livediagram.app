// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createShape, type BoxedElement, type Element } from '@livediagram/document';
import { EditorContextMenu } from './EditorContextMenu';
import { MultiPlacementSections } from './MultiPlacementSections';
import type { EditorContextMenuProps } from './EditorContextMenu.types';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

// docs/specs/008-canvas/split-and-combine.md: Split into N Shapes closes the element menu's placement band, Combine
// N Shapes the multi-selection menu's; each is drawn only when the host hands it a count of two or more.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

const list: Element = { ...createShape('square', 0, 0), id: 'list', label: 'a, b, c' };

function openElementMenu(given: Record<string, unknown>) {
  const target: Record<string, unknown> = {
    menu: { mode: 'element', elementId: 'list', x: 10, y: 10 },
    elements: [list],
    layers: [],
    ...given,
  };
  const props = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : vi.fn()),
    has: () => true,
  }) as unknown as EditorContextMenuProps;
  const Host = () => EditorContextMenu(props);
  render(<Host />);
}

function openPlacement(given: Partial<EditorContextMenuProps>) {
  render(
    <MultiPlacementSections
      props={
        {
          onCommitRotation: vi.fn(),
          onPreviewRotation: vi.fn(),
          onPreviewStyleEnd: vi.fn(),
          ...given,
        } as unknown as EditorContextMenuProps
      }
      sel={[list]}
      boxedSel={[list as BoxedElement]}
      morphable={[]}
      sectionProps={() => ({ open: false, onToggle: () => {}, flush: true })}
      onClose={() => {}}
    />,
  );
}

describe('the Split into Shapes row', () => {
  it('names the count and runs the split', async () => {
    const onSplitShape = vi.fn();
    openElementMenu({ splitCount: 3, onSplitShape });
    fireEvent.click(await screen.findByText('Split into 3 Shapes'));
    expect(onSplitShape).toHaveBeenCalled();
  });

  it('is not drawn without a split to offer', () => {
    openElementMenu({ splitCount: undefined, onSplitShape: undefined });
    expect(screen.queryByText(/Split into/)).toBeNull();
  });
});

describe('the Combine Shapes row', () => {
  it('names the count and runs the combine', async () => {
    const onCombineShapes = vi.fn();
    openPlacement({ combineCount: 4, onCombineShapes });
    fireEvent.click(await screen.findByText('Combine 4 Shapes'));
    expect(onCombineShapes).toHaveBeenCalled();
  });

  it('is not drawn without a combine to offer', () => {
    openPlacement({});
    expect(screen.queryByText(/Combine/)).toBeNull();
  });
});
