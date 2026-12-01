// @vitest-environment jsdom
// Who may connect a file from Embed File (docs/specs/030-knowledgebase/links-and-embeds.md "Connected files in the
// sidebar"; liveworkspace connected-tabs.md "Who may connect"): an Editor of the whole knowledgebase only. The index
// makes a connection only on a grant at `edit`, so a Participant, who writes pages, is never offered one.
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  createEditorChromeStore,
  EditorChromeContext,
  type EditorContextValue,
} from '@/app/document/[id]/EditorContext';
import { resolveEditorCapabilities } from '@/lib/editor-capabilities';
import { useEmbedConnectHost } from './useEmbedConnectHost';

vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({ useIsOfflineDocument: () => false }));

function hostFor(level: 'edit' | 'participate' | 'view') {
  const value = {
    accountUserId: 'user_ada',
    documentId: 'kb1',
    can: resolveEditorCapabilities(level),
    isStructureReadOnly: level === 'view',
    embedMode: false,
    workbench: null,
    connectedTabs: { connected: new Map(), grant: async () => null },
  } as unknown as EditorContextValue;
  const store = createEditorChromeStore(value);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorChromeContext.Provider value={store}>{children}</EditorChromeContext.Provider>
  );
  return renderHook(() => useEmbedConnectHost(), { wrapper }).result.current;
}

describe('Embed File’s connect', () => {
  it('is an Editor’s', () => {
    expect(hostFor('edit')?.hostKind).toBe('knowledgebase');
  });

  it('is never a Participant’s or a Viewer’s: the index would refuse it', () => {
    expect(hostFor('participate')).toBeUndefined();
    expect(hostFor('view')).toBeUndefined();
  });
});
