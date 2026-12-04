// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Slide, Tab } from '@livediagram/document';
import { TEMPLATE_SLIDES, type TemplateKind } from '@livediagram/templates';
import { useTemplateFlow } from './useTemplateFlow';

// docs/specs/012-collaboration/presentation-mode.md "Decks a template seeds": a presented template picked on a tab's
// start puts its slides, in talk order, after whatever the deck already shows; any other template leaves the deck.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// `live` is the tabs as the commit finds them, when they moved on from what the start saw.
async function pick(kind: TemplateKind, start: Tab, live: Tab = start) {
  let tabs: Tab[] = [live];
  const nameDocument = vi.fn();
  const appendSlides = vi.fn<(slides: readonly Slide[]) => void>();
  const { result, rerender } = renderHook(
    ({ shown }: { shown: Tab[] }) =>
      useTemplateFlow({
        activeId: start.id,
        tabs: shown,
        selfParticipant: { id: 'me', name: 'Me', color: '#000' } as never,
        documentName: 'Untitled Document',
        nameDocument,
        getViewportCenter: () => ({ x: 0, y: 0 }),
        commitTabs: (update) => {
          tabs = update(tabs);
        },
        confirmName: vi.fn(),
        setSelectedId: vi.fn(),
        setEditingId: vi.fn(),
        setSelfParticipant: vi.fn(),
        setIdentityPromptOpen: vi.fn(),
        requestFit: vi.fn(),
        putToolDown: vi.fn(),
        appendSlides,
      }),
    { initialProps: { shown: [start] } },
  );
  // The pick starts on the tabs the start saw; by the time its builders have loaded the editor holds `tabs`.
  let picked: Promise<void> | undefined;
  act(() => {
    picked = result.current.chooseTemplate(kind);
  });
  rerender({ shown: tabs });
  await act(async () => {
    await picked;
  });
  return { appendSlides, nameDocument, tab: tabs[0]! };
}

const empty: Tab = { id: 't2', name: 'Tab 2', elements: [] };

describe('chooseTemplate and the deck', () => {
  it("appends a presented template's slides, on its tab, naming what landed", async () => {
    const { appendSlides, tab } = await pick('business-model-canvas', empty);
    expect(appendSlides).toHaveBeenCalledTimes(1);
    const slides = appendSlides.mock.calls[0]![0];
    expect(slides.map((s) => s.name)).toEqual(
      TEMPLATE_SLIDES['business-model-canvas']!.map((s) => s.name),
    );
    const ids = new Set(tab.elements.map((e) => e.id));
    for (const slide of slides) {
      expect(slide.tabId).toBe('t2');
      expect(slide.elementIds.every((id) => ids.has(id))).toBe(true);
    }
  });

  it('leaves the deck alone for a template nobody presents', async () => {
    const { appendSlides } = await pick('swot', empty);
    expect(appendSlides).not.toHaveBeenCalled();
  });

  it('adds nothing when the tab already has work on it', async () => {
    const busy: Tab = {
      ...empty,
      elements: [{ id: 'x', type: 'shape', x: 0, y: 0, width: 10, height: 10 } as never],
    };
    const { appendSlides } = await pick('roadmap', busy);
    expect(appendSlides).not.toHaveBeenCalled();
  });

  // presentation-mode.md blueprint: "A template lands on a tab with work on it: nothing lands, so no slides are
  // appended", the work having come while the builders loaded included.
  it('adds nothing, and names nothing, when the tab gained work while the template loaded', async () => {
    const theirs: Tab = {
      ...empty,
      elements: [{ id: 'theirs', type: 'shape', x: 0, y: 0, width: 10, height: 10 } as never],
    };
    const { appendSlides, nameDocument, tab } = await pick('business-model-canvas', empty, theirs);
    expect(tab.elements.map((e) => e.id)).toEqual(['theirs']);
    expect(appendSlides).not.toHaveBeenCalled();
    expect(nameDocument).not.toHaveBeenCalled();
  });
});
