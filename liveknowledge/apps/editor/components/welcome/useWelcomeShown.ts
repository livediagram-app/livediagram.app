'use client';

// Whether the welcome wizard shows now (docs/specs/030-knowledgebase/welcome-wizard.md "When it shows, and to whom"):
// offered in this tab for this knowledgebase, to an Editor who may change its settings, and only once the start screen
// and any dialog it opened (Describe to Set Up, Import) have closed, so the two are one first run, never on screen
// together. Each input is a short value, so a keystroke renders nothing here.
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { settingsOfferedOf } from '@/components/knowledge-settings/useSettingsOffered';
import {
  useKnowledgebaseStartOffered,
  useQueuedStructurePick,
} from '@/components/start/knowledgebase-start';
import { templateStartShownOf } from '@/components/start/useTemplateStartShown';
import { useSetupOpen } from '@/lib/knowledge-setup/setup-open';
import { useWelcomeOffered } from '@/lib/knowledge-welcome/welcome-offer';

export type WelcomeGate = {
  offered: boolean;
  /** An Editor of the whole knowledgebase, outside an embed, a workbench pane and a Community view. */
  settingsOffered: boolean;
  /** The start screen is up (it may show, and is offered on the active page). */
  startShowing: boolean;
  /** A structure asked for by link is waiting to be picked on the start. */
  pickQueued: boolean;
  /** Describe to Set Up or Import is open. */
  dialogOpen: boolean;
};

export function welcomeShownOf(gate: WelcomeGate): boolean {
  return (
    gate.offered &&
    gate.settingsOffered &&
    !gate.startShowing &&
    !gate.pickQueued &&
    !gate.dialogOpen
  );
}

export function useWelcomeShown(): boolean {
  const documentId = useEditorChrome((s) => s.documentId);
  const tabId = useEditorChrome((s) => s.activeTab.id);
  const offered = useWelcomeOffered(documentId);
  const settingsOffered = useEditorChrome(settingsOfferedOf);
  const startMay = useEditorChrome(templateStartShownOf);
  const startOffered = useKnowledgebaseStartOffered(tabId);
  const pickQueued = useQueuedStructurePick(tabId) !== null;
  const setupOpen = useSetupOpen() !== null;
  const importOpen = useEditorChrome((s) => s.importOpen);
  return welcomeShownOf({
    offered,
    settingsOffered,
    startShowing: startMay && startOffered,
    pickQueued,
    dialogOpen: setupOpen || importOpen,
  });
}
