// @vitest-environment jsdom

// Who sees the welcome wizard, and when (docs/specs/030-knowledgebase/welcome-wizard.md "When it shows, and to whom",
// "Share roles"): the knowledgebase's creator, an Editor, once its start and any dialog the start opened have closed.
// A Participant or a Viewer (never offered its settings), a knowledgebase not just made in this tab, and a wizard
// waiting on the start never.
import type { ReactNode } from 'react';
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createEditorChromeStore,
  EditorChromeContext,
  type EditorContextValue,
} from '@/app/document/[id]/EditorContext';
import { resolveEditorCapabilities } from '@/lib/editor-capabilities';
import { closeSetup, openSetup } from '@/lib/knowledge-setup/setup-open';
import { offerWelcome } from '@/lib/knowledge-welcome/welcome-offer';
import { offerKnowledgebaseStart } from '@/components/start/knowledgebase-start';
import { WelcomeHost } from './WelcomeHost';
import { useWelcomeShown, welcomeShownOf, type WelcomeGate } from './useWelcomeShown';

vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({ useIsOfflineDocument: () => false }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const DOC = 'kb-welcome-gate';
const TAB = 'tab-start-here';

afterEach(() => {
  sessionStorage.clear();
  closeSetup();
});

function storeFor(level: 'edit' | 'participate' | 'view', more: Partial<EditorContextValue> = {}) {
  const value = {
    documentId: DOC,
    documentName: 'Team Handbook',
    selfParticipant: { id: 'user_ada' },
    sessionShareCode: null,
    accountUserId: 'user_ada',
    can: resolveEditorCapabilities(level),
    isStructureReadOnly: level === 'view',
    isReadOnly: level === 'view',
    hydrated: true,
    embedMode: false,
    workbench: null,
    sessionCommunity: null,
    zenMode: false,
    pendingDraw: null,
    activeTabConnected: false,
    importOpen: false,
    // A page with something on it: the start never shows over it.
    activeTab: { id: TAB, elements: [{ id: 'e1' }] },
    tabs: [],
    ...more,
  } as unknown as EditorContextValue;
  return createEditorChromeStore(value);
}

function shownFor(store: ReturnType<typeof storeFor>) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorChromeContext.Provider value={store}>{children}</EditorChromeContext.Provider>
  );
  return renderHook(() => useWelcomeShown(), { wrapper });
}

describe('useWelcomeShown', () => {
  it('shows for the Editor who made the knowledgebase in this tab', () => {
    offerWelcome(DOC);
    expect(shownFor(storeFor('edit')).result.current).toBe(true);
  });

  it('never shows for a Participant or a Viewer, even offered', () => {
    offerWelcome(DOC);
    expect(shownFor(storeFor('participate')).result.current).toBe(false);
    expect(shownFor(storeFor('view')).result.current).toBe(false);
  });

  it('never shows on a knowledgebase not just made in this tab', () => {
    expect(shownFor(storeFor('edit')).result.current).toBe(false);
  });

  it('waits while Describe to Set Up or Import is open, then shows', () => {
    offerWelcome(DOC);
    act(() => openSetup('set-up'));
    const hook = shownFor(storeFor('edit'));
    expect(hook.result.current).toBe(false);
    act(() => closeSetup());
    expect(hook.result.current).toBe(true);
    expect(shownFor(storeFor('edit', { importOpen: true })).result.current).toBe(false);
  });

  it('waits for the start while it is offered and may show', () => {
    offerWelcome(DOC);
    offerKnowledgebaseStart(TAB);
    // The start is offered but cannot show over a page with writing: the wizard does not wait on it.
    expect(shownFor(storeFor('edit')).result.current).toBe(true);
  });
});

describe('welcomeShownOf', () => {
  const SHOWN: WelcomeGate = {
    offered: true,
    settingsOffered: true,
    startShowing: false,
    pickQueued: false,
    dialogOpen: false,
  };
  it('needs every gate open', () => {
    expect(welcomeShownOf(SHOWN)).toBe(true);
    for (const key of ['startShowing', 'pickQueued', 'dialogOpen'] as const)
      expect(welcomeShownOf({ ...SHOWN, [key]: true })).toBe(false);
    for (const key of ['offered', 'settingsOffered'] as const)
      expect(welcomeShownOf({ ...SHOWN, [key]: false })).toBe(false);
  });
});

describe('WelcomeHost', () => {
  it('draws the wizard for the Editor once offered, its code loaded then', async () => {
    offerWelcome(DOC);
    const store = storeFor('edit');
    render(
      <EditorChromeContext.Provider value={store}>
        <WelcomeHost />
      </EditorChromeContext.Provider>,
    );
    expect(
      await screen.findByRole('dialog', { name: 'Welcome to Team Handbook' }, { timeout: 5000 }),
    ).toBeTruthy();
    // An Editor not kept Offline is offered AI Editing: three steps.
    expect(screen.getByText(/^Three quick choices/)).toBeTruthy();
  });

  it('draws nothing for a Viewer', () => {
    offerWelcome(DOC);
    const { container } = render(
      <EditorChromeContext.Provider value={storeFor('view')}>
        <WelcomeHost />
      </EditorChromeContext.Provider>,
    );
    expect(container.innerHTML).toBe('');
  });
});
