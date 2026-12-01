// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@liveknowledge/document';
import type { TemplateKind } from '@liveknowledge/templates';
import { useTemplateFlow } from './useTemplateFlow';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));

// A template picked on the first tab names a document still on a default name after itself; a name someone
// gave it, or a later tab's template, never does.

// `gained`: the first tab had a collaborator's element by the time the commit ran (the start saw it empty).
async function pick(kind: TemplateKind, documentName: string, onTab = 't1', gained = false) {
  const seen: Tab[] = [
    { id: 't1', name: 'Tab 1', elements: [] },
    { id: 't2', name: 'Tab 2', elements: [] },
  ];
  let tabs: Tab[] = gained
    ? seen.map((t, i) =>
        i === 0 ? { ...t, elements: [{ id: 'theirs', type: 'shape' }] as Tab['elements'] } : t,
      )
    : seen;
  const nameDocument = vi.fn();
  const { result, rerender } = renderHook(
    ({ shown }: { shown: Tab[] }) =>
      useTemplateFlow({
        activeId: onTab,
        tabs: shown,
        selfParticipant: { id: 'me', name: 'Me', color: '#000' } as never,
        documentName,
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
        markTabLoaded: vi.fn(),
      }),
    { initialProps: { shown: seen } },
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
  return nameDocument;
}

describe('chooseTemplate names the document', () => {
  it('after the template, while its name is still a default one', async () => {
    expect(await pick('meeting-notes', 'Untitled Knowledgebase')).toHaveBeenCalledWith(
      'Untitled Meeting Notes',
    );
    // A blank made by /new ("Untitled Slide Deck") is a default name too.
    expect(await pick('status-report', 'Untitled Slide Deck')).toHaveBeenCalledWith(
      'Untitled Status Report',
    );
  });

  it('names nothing when the template landed nothing (the tab gained work while it loaded)', async () => {
    expect(
      await pick('meeting-notes', 'Untitled Knowledgebase', 't1', true),
    ).not.toHaveBeenCalled();
  });

  it('keeps a name someone gave it', async () => {
    expect(await pick('meeting-notes', 'Q3 roadmap')).not.toHaveBeenCalled();
  });

  it("leaves the document's name to its first tab", async () => {
    expect(await pick('meeting-notes', 'Untitled Knowledgebase', 't2')).not.toHaveBeenCalled();
  });

  it('does nothing when the name would not change', async () => {
    expect(await pick('meeting-notes', 'Untitled Meeting Notes')).not.toHaveBeenCalled();
  });
});
