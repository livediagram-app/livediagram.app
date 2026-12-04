// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tab } from '@liveplanner/project';
import { markPendingStarterRules } from '@/lib/pending-starter-rules';
import { useTemplateFlow } from './useTemplateFlow';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));
vi.mock('@/lib/pending-starter-rules', () => ({ markPendingStarterRules: vi.fn() }));

// docs/specs/026-plan/plan-templates.md "Example cards" and "Starter rules": they come with the template's tabs, so a
// pick that lands nothing (the tab gained a collaborator's work while the builders loaded) makes neither, and leaves
// the plan's name as it was.

const empty: Tab = { id: 't1', name: 'Tab 1', elements: [] };
const theirs: Tab = {
  ...empty,
  elements: [{ id: 'theirs', type: 'shape', x: 0, y: 0, width: 10, height: 10 } as never],
};

// `live` is the tab as the commit finds it; the start saw it empty.
async function pick(live: Tab) {
  let tabs: Tab[] = [live];
  const seedCards = vi.fn();
  const nameProject = vi.fn();
  const markTabLoaded = vi.fn();
  const { result, rerender } = renderHook(
    ({ shown }: { shown: Tab[] }) =>
      useTemplateFlow({
        activeId: empty.id,
        tabs: shown,
        selfParticipant: { id: 'me', name: 'Me', color: '#000' } as never,
        projectName: 'Untitled Plan',
        nameProject,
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
        returnToHand: vi.fn(),
        markTabLoaded,
        bringCardTypes: vi.fn(),
        seedCards,
        startForm: vi.fn(),
      }),
    { initialProps: { shown: [empty] } },
  );
  // The pick starts on the tabs the start saw; by the time its builders have loaded the editor holds `tabs`.
  let picked: Promise<void> | undefined;
  act(() => {
    picked = result.current.chooseTemplate('kanban');
  });
  rerender({ shown: tabs });
  await act(async () => {
    await picked;
  });
  return { tabs, seedCards, nameProject, markTabLoaded };
}

describe('chooseTemplate follows only a template that landed', () => {
  beforeEach(() => vi.mocked(markPendingStarterRules).mockClear());

  it('seeds the example cards, the starter rules and the name when it lands', async () => {
    const { tabs, seedCards, nameProject } = await pick(empty);
    expect(tabs[0]!.elements.length).toBeGreaterThan(0);
    expect(seedCards).toHaveBeenCalledTimes(1);
    expect(markPendingStarterRules).toHaveBeenCalledWith('t1', 'kanban');
    expect(nameProject).toHaveBeenCalled();
  });

  it('makes none of them when the tab gained work while the template loaded', async () => {
    const { tabs, seedCards, nameProject, markTabLoaded } = await pick(theirs);
    expect(tabs).toEqual([theirs]);
    expect(seedCards).not.toHaveBeenCalled();
    expect(markPendingStarterRules).not.toHaveBeenCalled();
    expect(nameProject).not.toHaveBeenCalled();
    expect(markTabLoaded).not.toHaveBeenCalled();
  });
});
