'use client';

// The welcome wizard (docs/specs/030-knowledgebase/welcome-wizard.md): after a new knowledgebase's start, its creator
// picks its theme, AI Editing and Review Period in three short steps, each the setting its own door changes later. A
// centred modal of one steady height (a sheet on a phone) under the shared hero header, the steps' row, the step
// sliding in, and Skip, Back and Next or Finish. Fetched only when it first shows (WelcomeHost).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button, DialogFooter, HoverCard } from '@liveknowledge/ui';
import { Callout } from '@liveworkspace/ui/callout';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { useEditorChromeStore } from '@/app/document/[id]/EditorContext';
import { useAskSession } from '@/components/ask/useAskSession';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { pageKnowledgeStore } from '@/lib/knowledge/page-knowledge-store';
import { knowledgeStyleStore } from '@/lib/knowledge-style/knowledge-style-store';
import {
  BACK,
  FINISH,
  NEXT,
  SAVING,
  SKIP,
  SKIP_HINT,
  STEP_WORDS,
  welcomeSubtitle,
  welcomeTitle,
} from '@/lib/knowledge-welcome/welcome-words';
import { AiEditingStep } from './AiEditingStep';
import { ReviewPeriodStep } from './ReviewPeriodStep';
import { ThemeStep } from './ThemeStep';
import { WelcomeStepRow } from './WelcomeStepRow';
import type { WelcomeDoors } from '@/lib/knowledge-welcome/welcome-save';
import { useWelcomeDraft, type WelcomeSession } from './useWelcomeDraft';
import { welcomeHeroArt } from './welcome-art';

/** The wizard for the open knowledgebase, drawn by WelcomeHost while it shows. */
export function WelcomeWizardHost() {
  const ask = useAskSession();
  const chrome = useEditorChromeStore();
  const offline = useIsOfflineDocument(ask?.documentId ?? null);
  const session = useMemo<WelcomeSession | null>(
    () =>
      ask
        ? {
            documentId: ask.documentId,
            name: ask.name,
            who: ask.who,
            offline,
            aiOffered: ask.rights.manageAgents,
            pages: () =>
              chrome.get().tabs.map((tab) => ({ knowledge: pageKnowledgeStore.fieldsOf(tab) })),
          }
        : null,
    [ask, offline, chrome],
  );
  if (!session) return null;
  // Another knowledgebase is another wizard, its own choices from its own stores.
  return <WelcomeWizard key={session.documentId} session={session} />;
}

export function WelcomeWizard({
  session,
  doors,
}: {
  session: WelcomeSession;
  /** The writes, for a test to stand in for. */
  doors?: WelcomeDoors;
}) {
  const titleId = useId();
  const headingId = useId();
  const lineId = useId();
  const draft = useWelcomeDraft(session, doors);
  const { step, steps, at, busy } = draft;
  const words = STEP_WORDS[step];
  const last = at === steps.length - 1;
  // The style as saved when the wizard opened: every theme card is drawn in its typefaces.
  const [saved] = useState(() => knowledgeStyleStore.styleOf(session.documentId));

  // The step's heading takes the focus as it arrives (not on the first, where the dialog's own focus stands).
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) {
      moved.current = true;
      return;
    }
    heading.current?.focus();
  }, [at]);

  return (
    <Dialog
      open
      onClose={draft.skip}
      titleId={titleId}
      size="2xl"
      phoneSheet
      // One height whatever step shows, never taller than the window.
      className="h-[min(40rem,calc(100dvh-2rem))] max-h-[calc(100dvh-2rem)] max-sm:h-[min(44rem,88dvh)] max-sm:max-h-[88dvh]"
    >
      <HeroDialogHeader
        art={welcomeHeroArt}
        titleId={titleId}
        title={welcomeTitle(session.name)}
        subtitle={welcomeSubtitle(steps.length)}
        onClose={draft.skip}
        underHandle
      />
      <WelcomeStepRow steps={steps} at={at} disabled={busy} onGo={draft.go} />
      <div
        key={step}
        className={`scrollbar-slim flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-6 ${
          draft.direction === 'back' ? 'animate-view-back' : 'animate-view-forward'
        }`}
        data-welcome-body={step}
      >
        <div>
          <h3
            ref={heading}
            id={headingId}
            tabIndex={-1}
            className="text-[17px] font-semibold leading-6 text-slate-900 outline-none dark:text-slate-50"
          >
            {words.heading}
          </h3>
          <p id={lineId} className="mt-1 text-[13px] leading-5 text-slate-600 dark:text-slate-400">
            {words.line}
          </p>
        </div>
        {step === 'theme' ? (
          <ThemeStep
            style={saved}
            theme={draft.choices.theme}
            labelledBy={headingId}
            disabled={busy}
            onPick={draft.setTheme}
          />
        ) : step === 'ai' ? (
          <AiEditingStep
            level={draft.choices.level}
            unverifies={draft.choices.unverifies}
            labelledBy={headingId}
            disabled={busy}
            onLevel={draft.setLevel}
            onUnverifies={draft.setUnverifies}
          />
        ) : (
          <ReviewPeriodStep
            every={draft.choices.reviewEvery}
            labelledBy={headingId}
            describedBy={lineId}
            disabled={busy}
            onPick={draft.setReviewEvery}
          />
        )}
        {draft.failure ? (
          <Callout tone="error" size="md" role="alert">
            {draft.failure}
          </Callout>
        ) : null}
      </div>
      <DialogFooter>
        <HoverCard title={SKIP} description={SKIP_HINT} className="mr-auto">
          <Button variant="ghost" onClick={draft.skip} disabled={busy} data-welcome-skip="">
            {SKIP}
          </Button>
        </HoverCard>
        {at > 0 ? (
          <Button variant="secondary" onClick={() => draft.go(at - 1)} disabled={busy}>
            {BACK}
          </Button>
        ) : null}
        {last ? (
          <Button
            variant="primary"
            onClick={() => void draft.finish()}
            disabled={busy}
            data-welcome-finish=""
          >
            {busy ? SAVING : FINISH}
          </Button>
        ) : (
          <Button variant="primary" onClick={() => draft.go(at + 1)} data-welcome-next="">
            {NEXT}
          </Button>
        )}
      </DialogFooter>
    </Dialog>
  );
}
