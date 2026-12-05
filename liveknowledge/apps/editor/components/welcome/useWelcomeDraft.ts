'use client';

// The welcome wizard's state (docs/specs/030-knowledgebase/welcome-wizard.md): the step, which way the last move went
// (for the step motion), the steps visited, and the choices, each first read from its store. Picking a theme previews
// it on this screen at once (the style store, as Knowledgebase Style previews); Skip, Finish and the modal going all
// put the saved style back first, so nothing is left previewed that was not saved.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AiEditing, ReviewEvery } from '@liveknowledge/knowledge';
import type { KnowledgeStyle } from '@liveknowledge/document';
import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { useToast } from '@/hooks/ui/useToast';
import type { KnowledgeCaller } from '@/lib/api/knowledge';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { withTheme } from '@/lib/knowledge-style/knowledge-looks';
import { knowledgeStyleStore } from '@/lib/knowledge-style/knowledge-style-store';
import { closeWelcome } from '@/lib/knowledge-welcome/welcome-offer';
import {
  WELCOME_DOORS,
  saveWelcomeChoices,
  welcomeSteps,
  type WelcomeChoices,
  type WelcomeDoors,
} from '@/lib/knowledge-welcome/welcome-save';
import {
  SAVED_TOAST,
  SAVE_FAILED,
  SAVE_REFUSED,
  type WelcomeStep,
} from '@/lib/knowledge-welcome/welcome-words';
import { track } from '@/lib/telemetry';

export type WelcomeSession = {
  documentId: string;
  /** The knowledgebase's name, for the title. */
  name: string;
  who: KnowledgeCaller;
  offline: boolean;
  /** AI Editing may be set here: an Editor, not kept Offline. */
  aiOffered: boolean;
  /** The pages as the editor holds them, for the period's own count when Offline. */
  pages: () => readonly { knowledge?: unknown }[];
};

function heldChoices(documentId: string): { style: KnowledgeStyle; choices: WelcomeChoices } {
  const style = knowledgeStyleStore.styleOf(documentId);
  const ai = knowledgeSettingsStore.aiEditingOf(documentId);
  return {
    style,
    choices: {
      theme: style.theme,
      level: ai.level,
      unverifies: ai.unverifies,
      reviewEvery: knowledgeSettingsStore.reviewEveryOf(documentId),
    },
  };
}

export function useWelcomeDraft(session: WelcomeSession, doors: WelcomeDoors = WELCOME_DOORS) {
  const { documentId } = session;
  const toast = useToast();
  const steps = useMemo(() => welcomeSteps(session.aiOffered), [session.aiOffered]);
  // What is stored when the wizard opens: the choices start here, and Skip leaves everything as it is.
  const [held] = useState(() => heldChoices(documentId));
  const [choices, setChoices] = useState<WelcomeChoices>(held.choices);
  const [at, setAt] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [visited, setVisited] = useState<ReadonlySet<WelcomeStep>>(() => new Set([steps[0]!]));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  // The theme on screen: the saved one, or one previewed.
  const previewing = useRef(false);
  const preview = useCallback(
    (theme: string) => {
      previewing.current = theme !== held.choices.theme;
      knowledgeStyleStore.set(
        documentId,
        previewing.current ? withTheme(held.style, theme) : held.style,
      );
    },
    [documentId, held],
  );
  const putBack = useCallback(() => {
    if (!previewing.current) return;
    previewing.current = false;
    knowledgeStyleStore.set(documentId, held.style);
  }, [documentId, held.style]);
  // The modal going (another knowledgebase, the editor closing) leaves nothing previewed.
  useEffect(() => putBack, [putBack]);

  const go = useCallback(
    (index: number) => {
      const next = Math.max(0, Math.min(steps.length - 1, index));
      if (next === at) return;
      setDirection(next < at ? 'back' : 'forward');
      setAt(next);
      setVisited((was) => new Set([...was, steps[next]!]));
    },
    [at, steps],
  );

  const choose = useCallback(
    (change: Partial<WelcomeChoices>) => {
      setFailure(null);
      setChoices((was) => ({ ...was, ...change }));
      if (change.theme !== undefined) preview(change.theme);
    },
    [preview],
  );

  const skip = useCallback(() => {
    if (busy) return;
    putBack();
    track('UI', 'Used', 'KnowledgeWelcomeSkipped');
    closeWelcome(documentId);
  }, [busy, putBack, documentId]);

  const finish = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    track('UI', 'Used', 'KnowledgeWelcomeFinished');
    try {
      const changed = await saveWelcomeChoices(
        { who: session.who, documentId, offline: session.offline, pages: session.pages },
        held.style,
        held.choices,
        choices,
        doors,
        // The saved style back just before the theme is changed from it, so the change is one undo step.
        putBack,
      );
      debugLog('[welcome] saved', { documentId, ...changed });
      closeWelcome(documentId);
      toast.success(SAVED_TOAST);
    } catch (err) {
      // The choices stay on screen, the theme still previewed: nothing was saved.
      console.warn('[welcome] save failed', { documentId, error: String(err) });
      setFailure(err instanceof ApiError && err.status === 403 ? SAVE_REFUSED : SAVE_FAILED);
      setBusy(false);
    }
  }, [busy, putBack, doors, session, documentId, held, choices, toast]);

  return useMemo(
    () => ({
      steps,
      at,
      step: steps[at]!,
      direction,
      visited,
      choices,
      busy,
      failure,
      go,
      setTheme: (theme: string) => choose({ theme }),
      setLevel: (level: AiEditing) => choose({ level }),
      setUnverifies: (unverifies: boolean) => choose({ unverifies }),
      setReviewEvery: (reviewEvery: ReviewEvery) => choose({ reviewEvery }),
      skip,
      finish,
    }),
    [steps, at, direction, visited, choices, busy, failure, go, choose, skip, finish],
  );
}

export type WelcomeDraft = ReturnType<typeof useWelcomeDraft>;
