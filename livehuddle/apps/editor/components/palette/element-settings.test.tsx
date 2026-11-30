// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createShape, SHAPE_KINDS, type Element } from '@livehuddle/document';
import { EditorContextMenu } from './EditorContextMenu';
import type { EditorContextMenuProps } from './EditorContextMenu.types';
import { editorSettingsAbilities, hasElementSettings } from './element-settings';

// docs/specs/008-canvas/canvas-and-palette.md "One settings dialog, no element menu": the settings dialog never opens
// empty, and Lock alone never counts (the owner, 2026-11-30: "Fish Tank has a modal with no options in it, this should
// never happen"). For every kind, the rule the toolbar's Settings button reads agrees with what the dialog draws.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

// An Editor's dialog: every callback the host hands it, a Poster's picker among them.
function openSettings(el: Element) {
  const given: Record<string, unknown> = {
    menu: { mode: 'element', elementId: el.id, x: 10, y: 10, tools: true },
    elements: [el],
    selectionElements: [el],
    tabs: [],
    activeTabId: 't',
    layers: [],
    theme: undefined,
  };
  const props = new Proxy(given, {
    get: (t, k: string) => (k in t ? t[k] : vi.fn()),
    has: () => true,
  }) as unknown as EditorContextMenuProps;
  const Host = () => EditorContextMenu(props);
  render(<Host />);
  return document.querySelector('[data-context-menu]');
}

// Something to press or type in: a section's header, a tile, a field.
const controls = (body: Element | globalThis.Element) =>
  (body as globalThis.Element).querySelectorAll('button, input, select, textarea').length;

const elementsToCheck = (): Element[] => [
  ...[...SHAPE_KINDS].map((kind) => ({ ...createShape(kind as never, 0, 0), id: kind })),
  { id: 'image', type: 'image', x: 0, y: 0, width: 80, height: 60 } as unknown as Element,
  {
    id: 'link-card',
    type: 'link-card',
    x: 0,
    y: 0,
    width: 200,
    height: 80,
    link: null,
  } as unknown as Element,
];

describe('an element’s settings', () => {
  it('opens for every kind exactly when it has a section, never with Lock alone', () => {
    const opened: string[] = [];
    const closed: string[] = [];
    for (const el of elementsToCheck()) {
      const expected = hasElementSettings(editorSettingsAbilities([el], true), el);
      const body = openSettings(el);
      const label = el.type === 'shape' ? el.shape : el.type;
      expect(!!body, label).toBe(expected);
      if (body) expect(controls(body), `${label} has a control`).toBeGreaterThan(0);
      (body ? opened : closed).push(label);
      cleanup();
    }
    // Both sides are well filled: the rooms, pictures and links open; the plants, lamps and the pieces whose only
    // setting is their facing (on the toolbar, the owner 2026-11-30) do not.
    expect(opened).toEqual(expect.arrayContaining(['room', 'image', 'link-card']));
    expect(closed).toEqual(
      expect.arrayContaining(['plant', 'umbrella-stand', 'floor-lamp', 'fish-tank', 'sofa']),
    );
  });

  it('has nothing for a Fish Tank (its facing is the toolbar’s), a Plant or an Umbrella Stand', () => {
    const can = (el: Element) => hasElementSettings(editorSettingsAbilities([el], true), el);
    expect(can({ ...createShape('fish-tank', 0, 0), id: 'f' })).toBe(false);
    expect(can({ ...createShape('plant', 0, 0), id: 'p' })).toBe(false);
    expect(can({ ...createShape('umbrella-stand', 0, 0), id: 'u' })).toBe(false);
    expect(can({ ...createShape('room', 0, 0), id: 'r' })).toBe(true);
  });

  it('offers the Receptionist only on the tab’s first Avatar Pad', () => {
    const a = { ...createShape('avatar-pad', 0, 0), id: 'a' };
    const b = { ...createShape('avatar-pad', 200, 0), id: 'b' };
    const can = editorSettingsAbilities([a, b], true);
    expect(hasElementSettings(can, a)).toBe(true);
    expect(hasElementSettings(can, b)).toBe(false);
  });
});
