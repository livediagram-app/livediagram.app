'use client';

// The knowledgebase's AI Editing level for a component (docs/specs/030-knowledgebase/ai-editing.md): one short value
// read from the settings store, so Insights' agent cards and Connect follow a change at once (the dialog's save, or
// the room's op) with no new read.
import { useSyncExternalStore } from 'react';
import type { AiEditing } from '@liveknowledge/knowledge';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';

const levelOf = (documentId: string | null | undefined): AiEditing =>
  knowledgeSettingsStore.aiEditingOf(documentId).level;

export function useAiEditingLevel(documentId: string | null | undefined): AiEditing {
  return useSyncExternalStore(
    knowledgeSettingsStore.subscribe,
    () => levelOf(documentId),
    () => levelOf(documentId),
  );
}
