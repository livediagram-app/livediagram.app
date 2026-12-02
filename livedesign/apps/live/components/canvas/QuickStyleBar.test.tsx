// @vitest-environment jsdom
// The Quick Style bar (docs/specs/008-canvas/quick-style-panel.md "Where it sits", "Sections", "Accessibility"): on a
// desktop a sidebar docked on the canvas's left with every row inline; on a phone its rows in the page's Appearance,
// each opening its own sheet, its value drawn as its icon.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFreehand, type Element } from '@livedesign/design';
import type { QuickStyleApi } from '@/hooks/canvas/useQuickStyle';
import type { QuickStyleView } from '@/lib/quick-style';
import { heldPenStyle, strokesPenStyle } from '@/lib/quick-style-pen';
import { strokesHighlighterStyle, toolHighlighterStyle } from '@/lib/quick-style-highlighter';
import { DEFAULT_WHITEBOARD_PREFS } from '@/lib/whiteboard-prefs';
import {
  clearQuickStyleBarSlot,
  clearQuickStyleSidebarSlot,
  setQuickStyleBarSlot,
  setQuickStyleSidebarSlot,
  useQuickStylePhoneRows,
} from '@/lib/quick-style-bar-slots';
import { track } from '@/lib/telemetry';
import { QuickStyleBar } from './QuickStyleBar';

let mobile = false;
vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => mobile,
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const swatches = Array.from({ length: 7 }, (_, slot) => ({
  slot: slot as 0,
  name: slot === 0 ? 'Theme default' : `Colour ${slot}`,
  color: '#0ea5e9',
}));

function api(
  sections: Partial<NonNullable<QuickStyleApi['view']>['sections']> = {},
): QuickStyleApi {
  return {
    view: {
      targetIds: ['a'],
      sections: {
        stroke: { value: 'ink', swatches, ink: '#1c1917', paint: '#1c1917' },
        background: { value: 0, swatches, paint: 'transparent' },
        textColour: { value: null, swatches, ink: '#1c1917', paint: null },
        width: { value: 'medium' },
        style: { value: null, options: ['solid', 'dashed', 'dotted'] },
        textAlign: { value: 'left' },
        iconAlign: { value: 'above' },
        ...sections,
      },
    },
    setStroke: vi.fn(),
    setBackground: vi.fn(),
    setWidth: vi.fn(),
    setStrokeStyle: vi.fn(),
    setTextAlign: vi.fn(),
    setIconAlign: vi.fn(),
    setTextColour: vi.fn(),
    setPenColour: vi.fn(),
    setPenWidth: vi.fn(),
    setHighlighterColour: vi.fn(),
    setHighlighterWidth: vi.fn(),
    clearStyles: vi.fn(),
    setSwatchOverride: vi.fn(),
    clearSwatchOverride: vi.fn(),
    setColour: vi.fn(),
  };
}

// A phone's place in the page's title-bar row, and a desktop's down the canvas's left.
let slot: HTMLDivElement;
let sidebarSlot: HTMLDivElement;
beforeEach(() => {
  mobile = false;
  slot = document.createElement('div');
  sidebarSlot = document.createElement('div');
  document.body.append(slot, sidebarSlot);
  setQuickStyleBarSlot('p1', { el: slot });
  setQuickStyleSidebarSlot(sidebarSlot);
});
afterEach(() => {
  cleanup();
  clearQuickStyleBarSlot('p1', slot);
  clearQuickStyleSidebarSlot(sidebarSlot);
  slot.remove();
  sidebarSlot.remove();
});

const bar = () => screen.getByRole('complementary', { name: 'Quick Style' });
// Each row's name, in order: a colour row a group, a glyph row a radio group.
const rowNames = () =>
  [...bar().querySelectorAll('[role="group"], [role="radiogroup"]')].map((r) =>
    r.getAttribute('aria-label'),
  );
const row = (name: string) =>
  within(bar()).queryByRole('group', { name }) ?? within(bar()).getByRole('radiogroup', { name });

describe('QuickStyleBar: the desktop sidebar', () => {
  it('sits in its place down the canvas, every row inline and titled, in order, with no Clear Styles', () => {
    render(<QuickStyleBar quickStyle={api()} pageId="p1" hidden={false} />);
    expect(sidebarSlot.contains(bar())).toBe(true);
    expect(slot.childElementCount).toBe(0);
    expect(within(bar()).getByRole('heading', { name: 'Quick Style' })).toBeTruthy();
    expect(rowNames()).toEqual([
      'Stroke',
      'Fill',
      'Text colour',
      'Stroke width',
      'Stroke style',
      'Text alignment',
      'Icon alignment',
    ]);
    // Inline: nothing to open but the full picker at a colour row's end.
    for (const opener of bar().querySelectorAll('[aria-haspopup]'))
      expect(opener.getAttribute('aria-label')).toMatch(/^More colours, /);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Clear Styles')).toBeNull();
    // Each row's title shows above it.
    expect(within(bar()).getByText('Stroke width')).toBeTruthy();
  });

  it('shows only the rows that apply', () => {
    const quickStyle = api();
    quickStyle.view = {
      targetIds: ['t'],
      sections: { textColour: { value: 0, swatches, ink: '#1c1917', paint: '#0ea5e9' } },
    };
    render(<QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />);
    expect(rowNames()).toEqual(['Text colour']);
  });

  // A Viewer's or a blocked session's view is null (useQuickStyle, editsBlocked), so nothing shows.
  it('stands down when hidden, with no page, no view (a Viewer) or no place for it', () => {
    const { rerender } = render(<QuickStyleBar quickStyle={api()} pageId="p1" hidden />);
    expect(screen.queryByRole('complementary')).toBeNull();
    rerender(<QuickStyleBar quickStyle={api()} pageId={null} hidden={false} />);
    expect(screen.queryByRole('complementary')).toBeNull();
    rerender(<QuickStyleBar quickStyle={{ ...api(), view: null }} pageId="p1" hidden={false} />);
    expect(screen.queryByRole('complementary')).toBeNull();
    rerender(<QuickStyleBar quickStyle={api()} pageId="p1" hidden={false} />);
    expect(bar()).toBeTruthy();
    // The canvas chrome drew no place (zen, an embed): nowhere to sit.
    act(() => clearQuickStyleSidebarSlot(sidebarSlot));
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('chooses a colour, Ink, Transparent and every glyph row in place, each staying for the next', () => {
    const quickStyle = api();
    render(<QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />);
    const strokeRow = within(row('Stroke')).getAllByRole('button');
    expect(strokeRow).toHaveLength(9);
    expect(strokeRow[7]!.getAttribute('aria-label')).toBe('Ink');
    expect(strokeRow[7]!.getAttribute('aria-pressed')).toBe('true');
    expect(strokeRow[8]!.getAttribute('aria-label')).toBe('More colours, stroke');
    fireEvent.click(strokeRow[3]!);
    expect(quickStyle.setStroke).toHaveBeenCalledWith(3);
    fireEvent.click(strokeRow[7]!);
    expect(quickStyle.setStroke).toHaveBeenCalledWith('ink');
    fireEvent.click(within(row('Fill')).getByRole('button', { name: 'Transparent' }));
    expect(quickStyle.setBackground).toHaveBeenCalledWith('transparent');
    fireEvent.click(within(row('Fill')).getByRole('button', { name: 'Colour 2' }));
    expect(quickStyle.setBackground).toHaveBeenCalledWith(2);
    // Transparent has no colour to edit.
    fireEvent.contextMenu(within(row('Fill')).getByRole('button', { name: 'Transparent' }));
    expect(screen.queryByRole('dialog', { name: /Custom colour/ })).toBeNull();
    fireEvent.click(within(row('Text colour')).getByRole('button', { name: 'Ink' }));
    expect(quickStyle.setTextColour).toHaveBeenCalledWith('ink');
    fireEvent.click(within(row('Stroke width')).getByRole('radio', { name: 'Thick' }));
    expect(quickStyle.setWidth).toHaveBeenCalledWith('thick');
    fireEvent.click(within(row('Stroke style')).getByRole('radio', { name: 'Dotted' }));
    expect(quickStyle.setStrokeStyle).toHaveBeenCalledWith('dotted');
    fireEvent.click(within(row('Text alignment')).getByRole('radio', { name: 'Align right' }));
    expect(quickStyle.setTextAlign).toHaveBeenCalledWith('right');
    fireEvent.click(within(row('Icon alignment')).getByRole('radio', { name: 'Icon after label' }));
    expect(quickStyle.setIconAlign).toHaveBeenCalledWith('right');
    // Still there for another pick.
    expect(bar()).toBeTruthy();
    // Nothing to open on a desktop, so nothing counted as opened.
    expect(track).not.toHaveBeenCalledWith('UI', 'Opened', expect.stringMatching(/^QuickStyle/));
  });

  // docs/specs/004-interface-design/colour-picker.md "Skins".
  it("picks any colour from a row's More colours: a stock name on a line, a hex on a fill", async () => {
    const quickStyle = api({ stroke: { value: 2, swatches, ink: '#1c1917', paint: '#0ea5e9' } });
    render(<QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />);
    fireEvent.click(within(row('Stroke')).getByRole('button', { name: 'More colours, stroke' }));
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'More colours, stroke' })).getByRole(
        'button',
        { name: 'Teal' },
      ),
    );
    expect(quickStyle.setColour).toHaveBeenCalledWith('stroke', 'teal');
    fireEvent.click(within(row('Fill')).getByRole('button', { name: 'More colours, fill' }));
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'More colours, fill' })).getByRole(
        'button',
        { name: 'Teal' },
      ),
    );
    expect(quickStyle.setColour).toHaveBeenLastCalledWith(
      'fill',
      expect.stringMatching(/^#[0-9a-f]{6}$/),
    );
  });

  it("edits a theme swatch's custom colour beside the sidebar, Escape closing the editor alone", async () => {
    const quickStyle = api();
    render(<QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />);
    // Ink has no custom colour.
    fireEvent.contextMenu(within(row('Stroke')).getByRole('button', { name: 'Ink' }));
    expect(screen.queryByRole('dialog', { name: /Custom colour/ })).toBeNull();
    fireEvent.contextMenu(within(row('Stroke')).getByRole('button', { name: 'Colour 4' }));
    const editor = await screen.findByRole('dialog', {
      name: 'Custom colour for Colour 4, Stroke',
    });
    const hex = within(editor).getByLabelText('Hex');
    fireEvent.change(hex, { target: { value: '#123456' } });
    fireEvent.keyDown(hex, { key: 'Enter' });
    expect(quickStyle.setSwatchOverride).toHaveBeenCalledWith('stroke', 4, '#123456');
    fireEvent.contextMenu(within(row('Stroke')).getByRole('button', { name: 'Colour 4' }));
    fireEvent.keyDown(await screen.findByRole('dialog', { name: /Custom colour/ }), {
      key: 'Escape',
    });
    expect(screen.queryByRole('dialog', { name: /Custom colour/ })).toBeNull();
    expect(bar()).toBeTruthy();
  });

  it('clears an override from the custom colour popover, and lets it go with its row', async () => {
    const custom = swatches.map((s) =>
      s.slot === (4 as number)
        ? { ...s, name: 'Custom red', override: { themeColor: '#0ea5e9', themeName: 'Colour 4' } }
        : s,
    );
    const quickStyle = api({
      stroke: { value: null, swatches: custom, ink: '#1c1917', paint: null },
    });
    const { rerender } = render(
      <QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />,
    );
    fireEvent.contextMenu(within(row('Stroke')).getByRole('button', { name: 'Custom red' }));
    const editor = await screen.findByRole('dialog', {
      name: 'Custom colour for Colour 4, Stroke',
    });
    fireEvent.click(within(editor).getByRole('button', { name: 'Clear override' }));
    expect(quickStyle.clearSwatchOverride).toHaveBeenCalledWith('stroke', 4);
    // The selection no longer has a Stroke row: the editor goes with it.
    const { stroke: _gone, ...rest } = quickStyle.view!.sections;
    rerender(
      <QuickStyleBar
        quickStyle={{ ...quickStyle, view: { targetIds: ['a'], sections: rest } }}
        pageId="p1"
        hidden={false}
      />,
    );
    expect(screen.queryByRole('dialog', { name: /Custom colour/ })).toBeNull();
  });

  it('opens no browser menu on it, and its presses never reach the canvas', () => {
    const onCanvas = vi.fn();
    document.body.addEventListener('pointerdown', onCanvas);
    document.body.addEventListener('dblclick', onCanvas);
    render(<QuickStyleBar quickStyle={api()} pageId="p1" hidden={false} />);
    expect(fireEvent.contextMenu(bar())).toBe(false);
    fireEvent.pointerDown(bar());
    fireEvent.doubleClick(bar());
    expect(onCanvas).not.toHaveBeenCalled();
    document.body.removeEventListener('pointerdown', onCanvas);
    document.body.removeEventListener('dblclick', onCanvas);
  });

  it('is docked as Contents is, opaque in light and dark, and slides in unless motion is reduced', () => {
    render(<QuickStyleBar quickStyle={api()} pageId="p1" hidden={false} />);
    const cls = bar().className;
    expect(cls).toContain('bg-white');
    expect(cls).toContain('dark:bg-slate-900');
    expect(cls).toContain('rounded-tr-2xl');
    expect(cls).toContain('border-r');
    expect(cls).toContain('motion-safe:starting:-translate-x-3');
    expect(bar().hasAttribute('data-panel-translucent')).toBe(false);
    expect(bar().hasAttribute('data-quick-style-sidebar')).toBe(true);
  });
});

// docs/specs/008-canvas/quick-style-panel.md "On a phone, in Appearance".
describe('QuickStyleBar: on a phone', () => {
  const seen: ReturnType<typeof useQuickStylePhoneRows>[] = [];
  const rows = () => seen.at(-1) ?? null;
  function Appearance() {
    seen.push(useQuickStylePhoneRows());
    return null;
  }
  // The rows' icons, drawn as Appearance draws them, keyed by row name.
  function Icons() {
    const r = useQuickStylePhoneRows();
    return (
      <div>
        {r?.rows.map((x) => (
          <span key={x.id} data-icon-of={x.name}>
            {x.icon}
          </span>
        ))}
      </div>
    );
  }
  const icon = (name: string) => document.querySelector(`[data-icon-of="${name}"]`)!;
  const paintOf = (name: string) =>
    icon(name).querySelector('[data-chip]')!.getAttribute('data-paint');
  beforeEach(() => {
    mobile = true;
    seen.length = 0;
  });

  it("gives its rows to the page's Appearance, each opening its own sheet, and no sidebar", async () => {
    const quickStyle = api();
    const { rerender } = render(
      <>
        <Appearance />
        <QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />
      </>,
    );
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(rows()!.pageId).toBe('p1');
    expect(rows()!.rows.map((r) => [r.name, r.line])).toEqual([
      ['Stroke', 'The outline colour'],
      ['Fill', 'The colour inside'],
      ['Text', 'The colour of the words'],
      ['Width', 'Thin, medium or thick'],
      ['Line', 'Solid, dashed or dotted'],
      ['Align', 'Left, centre or right'],
      ['Icon', 'Before, above or after the label'],
    ]);
    act(() => rows()!.open('width'));
    expect(track).toHaveBeenCalledWith('UI', 'Opened', 'QuickStyleWidth');
    const sheet = await screen.findByRole('dialog', { name: 'Stroke width' });
    // The sheet's heading names the row, so the row shows no title of its own.
    expect(within(sheet).getAllByText('Stroke width')).toHaveLength(1);
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Thick' }));
    expect(quickStyle.setWidth).toHaveBeenCalledWith('thick');
    act(() => rows()!.open('nothing'));
    rerender(
      <>
        <Appearance />
        <QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden />
      </>,
    );
    expect(rows()).toBeNull();
  });

  it("keeps a marker's In hand line in its untitled sheet", async () => {
    const pen = heldPenStyle(DEFAULT_WHITEBOARD_PREFS.pens[1]!, { board: 'light', ink: '#1c1917' });
    render(
      <>
        <Appearance />
        <QuickStyleBar
          quickStyle={{ ...api(), view: { targetIds: [], sections: {}, pen } }}
          pageId="p1"
          hidden={false}
        />
      </>,
    );
    expect(rows()!.rows.map((r) => r.name)).toEqual(['Marker', 'Size']);
    act(() => rows()!.open('penWidth'));
    const sheet = await screen.findByRole('dialog', { name: 'Marker width' });
    expect(within(sheet).getByText('In hand: Marker 2')).toBeTruthy();
    expect(within(sheet).getAllByText('Marker width')).toHaveLength(1);
  });

  it('draws each value as its row icon: chips for colours, the glyph in force, mixed muted', () => {
    render(
      <>
        <Icons />
        <QuickStyleBar quickStyle={api()} pageId="p1" hidden={false} />
      </>,
    );
    expect(paintOf('Stroke')).toBe('#1c1917');
    expect(paintOf('Fill')).toBe('transparent');
    expect(paintOf('Text')).toBe('mixed');
    expect(icon('Width').querySelector('[data-mixed]')).toBeNull();
    expect(icon('Line').querySelector('[data-mixed]')).not.toBeNull();
    expect(icon('Align').querySelector('[data-mixed]')).toBeNull();
    expect(icon('Icon').querySelector('[data-mixed]')).toBeNull();
  });

  it('mutes every glyph icon while the selection disagrees', () => {
    render(
      <>
        <Icons />
        <QuickStyleBar
          quickStyle={api({
            width: { value: null },
            style: { value: 'flowing', options: ['solid', 'dashed', 'flowing'] },
            textAlign: { value: null },
            iconAlign: { value: null },
          })}
          pageId="p1"
          hidden={false}
        />
      </>,
    );
    for (const name of ['Width', 'Align', 'Icon'])
      expect(icon(name).querySelector('[data-mixed]'), name).not.toBeNull();
    expect(icon('Line').querySelector('[data-mixed]')).toBeNull();
  });

  it("draws the marker's and the highlighter's values on their icons", () => {
    const strokes = strokesPenStyle(
      [
        freehand('a', { penWidth: 1.5, strokeColor: '#AA0000' }),
        freehand('b', { penWidth: 2.5, strokeColor: '#aa0000' }),
      ],
      PALETTE,
    )!;
    const highlights = strokesHighlighterStyle([
      freehand('c', { pen: 'highlighter', strokeColor: '#fde047' }),
      freehand('d', { pen: 'highlighter', strokeColor: '#fde047', penWidth: 22 }),
    ])!;
    render(
      <>
        <Icons />
        <QuickStyleBar
          quickStyle={withView({
            targetIds: [],
            sections: {},
            pen: strokes,
            highlighter: highlights,
          })}
          pageId="p1"
          hidden={false}
        />
      </>,
    );
    expect(paintOf('Marker')).toBe('#aa0000');
    expect(icon('Size').querySelector('[data-mixed]')).not.toBeNull();
    expect(paintOf('Highlighter')).toBe('#fde047');
    expect(icon('Thickness').querySelector('[data-mixed]')).not.toBeNull();
  });

  it('draws a split dot when the strokes disagree, or a stock name it cannot draw', () => {
    const disagree = strokesPenStyle(
      [freehand('a', { penWidth: 1.5 }), freehand('b', { penWidth: 1.5, penColour: 'red' })],
      PALETTE,
    )!;
    const { unmount } = render(
      <>
        <Icons />
        <QuickStyleBar
          quickStyle={withView({ targetIds: [], sections: {}, pen: disagree })}
          pageId="p1"
          hidden={false}
        />
      </>,
    );
    expect(paintOf('Marker')).toBe('mixed');
    unmount();
    const unknown = { ...disagree, colour: { value: 'grey', options: disagree.colour.options } };
    render(
      <>
        <Icons />
        <QuickStyleBar
          quickStyle={withView({ targetIds: [], sections: {}, pen: unknown })}
          pageId="p1"
          hidden={false}
        />
      </>,
    );
    expect(paintOf('Marker')).toBe('mixed');
  });
});

const PALETTE = { board: 'light' as const, ink: '#1c1917' };
const withView = (view: QuickStyleView): QuickStyleApi => ({ ...api(), view });
const freehand = (id: string, extra: Record<string, unknown>) =>
  ({
    ...createFreehand(
      [
        { x: 0, y: 0 },
        { x: 9, y: 9 },
      ],
      false,
    ),
    id,
    ...extra,
  }) as Element;

// docs/specs/023-draw-mode/drawing-tools.md "The Quick Style bar".
describe('QuickStyleBar: the marker rows', () => {
  const second = heldPenStyle(DEFAULT_WHITEBOARD_PREFS.pens[1]!, PALETTE);

  it('styles the marker in hand, saying so, with nothing selected', () => {
    const quickStyle = withView({ targetIds: [], sections: {}, pen: second });
    render(<QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />);
    expect(rowNames()).toEqual(['Marker colour', 'Marker width']);
    expect(within(bar()).getAllByText('In hand: Marker 2')).toHaveLength(2);
    expect(
      within(row('Marker colour'))
        .getAllByRole('button')
        .map((r) => r.getAttribute('aria-label')),
    ).toEqual([
      'Ink',
      'Red',
      'Orange',
      'Yellow',
      'Green',
      'Teal',
      'Blue',
      'Violet',
      'Pink',
      'More colours, marker colour',
    ]);
    fireEvent.click(within(row('Marker colour')).getByRole('button', { name: 'Red' }));
    expect(quickStyle.setPenColour).toHaveBeenCalledWith('red');
    expect(
      within(row('Marker width'))
        .getAllByRole('radio')
        .map((r) => r.getAttribute('aria-label')),
    ).toEqual(['Fine', 'Medium', 'Bold', 'Thick', 'Heavy', 'Broad']);
    fireEvent.click(within(row('Marker width')).getByRole('radio', { name: 'Broad' }));
    expect(quickStyle.setPenWidth).toHaveBeenCalledWith('broad');
  });

  it('gives Marker 1 its one colour, the ink', () => {
    const first = heldPenStyle(DEFAULT_WHITEBOARD_PREFS.pens[0]!, PALETTE);
    render(
      <QuickStyleBar
        quickStyle={withView({ targetIds: [], sections: {}, pen: first })}
        pageId="p1"
        hidden={false}
      />,
    );
    expect(within(row('Marker colour')).getAllByRole('button')).toHaveLength(1);
  });

  it('styles selected strokes first, with no In hand line', () => {
    const strokes = strokesPenStyle(
      [
        freehand('a', { penWidth: 1.5, strokeColor: '#AA0000' }),
        freehand('b', { penWidth: 2.5, strokeColor: '#aa0000' }),
      ],
      PALETTE,
    )!;
    const quickStyle = api();
    quickStyle.view = { ...quickStyle.view!, pen: strokes };
    render(<QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />);
    expect(rowNames().slice(0, 3)).toEqual(['Marker colour', 'Marker width', 'Stroke']);
    expect(within(bar()).queryByText(/In hand/)).toBeNull();
  });
});

// docs/specs/008-canvas/highlighter.md "Settings".
describe('QuickStyleBar: the Highlighter rows', () => {
  it('sets the armed Highlighter’s next stroke, saying so', () => {
    const quickStyle = withView({
      targetIds: [],
      sections: {},
      highlighter: toolHighlighterStyle('#fde047', 14),
    });
    render(<QuickStyleBar quickStyle={quickStyle} pageId="p1" hidden={false} />);
    expect(rowNames()).toEqual(['Highlighter colour', 'Highlighter width']);
    expect(within(bar()).getAllByText('In hand: Highlighter').length).toBeGreaterThan(0);
    const colour = row('Highlighter colour');
    expect(
      within(colour).getByRole('button', { name: 'Yellow' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(within(colour).getByRole('button', { name: 'Pink' }));
    expect(quickStyle.setHighlighterColour).toHaveBeenCalledWith('#f9a8d4');
    const width = row('Highlighter width');
    expect(within(width).getByRole('radio', { name: 'Medium' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.click(within(width).getByRole('radio', { name: 'Bold' }));
    expect(quickStyle.setHighlighterWidth).toHaveBeenCalledWith('bold');
  });

  it('styles selected highlights without an In hand line', () => {
    const highlights = strokesHighlighterStyle([
      freehand('a', { pen: 'highlighter', strokeColor: '#fde047' }),
      freehand('b', { pen: 'highlighter', strokeColor: '#fde047', penWidth: 22 }),
    ])!;
    render(
      <QuickStyleBar
        quickStyle={withView({ targetIds: [], sections: {}, highlighter: highlights })}
        pageId="p1"
        hidden={false}
      />,
    );
    expect(within(bar()).queryByText(/In hand/)).toBeNull();
  });
});
