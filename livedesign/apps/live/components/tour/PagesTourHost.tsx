'use client';

import { lucideGlyph } from '@liveworkspace/ui';
import { lucidePanelsTopLeft } from '@liveworkspace/icons/lucide';

import { useEffect, useRef, useState } from 'react';
import { pagesOf, type PageKind } from '@livedesign/design';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { PAGES_TOUR_RELAUNCH_EVENT, pagesKindSeen, markPagesKindSeen } from '@/lib/pages-tour';
import { track } from '@/lib/telemetry';
import { setActiveTour, useActiveTour } from '@liveworkspace/workbench/lib/tour-active';
import { rebaseUserPreferences } from '@/lib/user-preferences';
import type { PageTourApi, PageTourStep } from './page-tour-api';
import { resetPageTour, tidyPageTour } from './page-tour-dom';
import { pickTourPage, type TourPage } from './pages-tour-page';
import { PAGE_PANEL, PAGE_TOUR_HELP } from './PageTour';
import { isOnScreen } from '@liveworkspace/workbench/components/tour/tour-dom';
import { stepTelemetryType } from '@liveworkspace/workbench/components/tour/tour-step';
import { TourStage } from './TourStage';
import {
  useTourEngine,
  type TourOutcome,
} from '@liveworkspace/workbench/components/tour/useTourEngine';
import {
  TOUR_OFFER_RANK,
  stepsLength,
  useOfferTour,
} from '@liveworkspace/workbench/components/tour/tour-offer';
import { useStartPanelOpen } from '@liveworkspace/workbench/components/start/start-panel-open';
import { helpArticleHref } from '@/lib/help-articles';
import { useLogoCombineDemo } from './useLogoCombineDemo';
import { clearCombineDemo } from './logo-combine-demo';

// The telemetry `type` of a step view, naming its track: ('logo', 'add-page') → 'PagesTourStepLogoAddPage'.
export function pagesTourStepTelemetryType(kind: PageKind, stepId: string): string {
  return stepTelemetryType('PagesTourStep', `${kind}-${stepId}`);
}

// Each track's card names its page kind, never the mode.
const EYEBROW: Record<PageKind, string> = {
  logo: 'Logo tour',
  wireframe: 'Wireframe tour',
  photo: 'Photo tour',
  model: '3D Model tour',
};

// Orchestrates the Pages tour (docs/specs/007-editor/pages-tour.md). Mounted once in EditorView beside TourHost.
// While the person is in Pages mode with an editor they can use, on a tab with a page whose kind is chosen, it offers
// the tour on the footer's Start Tour button ("Start Pages Tour"); a press there, or a Settings row, starts it on the
// page most on screen, a kind they have not taken first, its kind picking the track and its steps loading then. It
// never starts or prompts on its own.
export function PagesTourHost() {
  // The Logo track's Combine demonstration acts on this editor (logo-combine-demo.ts).
  useLogoCombineDemo();
  const ctx = useEditorContext();
  const [subject, setSubject] = useState<TourPage>({ pageId: '', kind: 'wireframe' });
  const apiRef = useLatest<PageTourApi>({ pageId: subject.pageId, ...PAGE_PANEL });

  const [steps, setSteps] = useState<PageTourStep[]>([]);
  const engine = useTourEngine<PageTourApi>({
    steps,
    apiRef,
    onStepView: (step) => track('UI', 'View', pagesTourStepTelemetryType(subject.kind, step.id)),
    onStart: () => track('UI', 'Started', 'PagesTour'),
    onFinish: (outcome) => endTour(outcome),
  });
  const { active } = engine;

  // One tour at a time: publish this one while it is on screen, and start nothing while another is.
  const shown = useActiveTour();
  const otherTour = shown !== null && shown !== 'pages';
  useEffect(() => {
    setActiveTour('pages', active);
  }, [active]);

  const inPages = ctx.editorMode.mode === 'pages';
  // Start Designing on screen holds the offer until a template is picked or the panel closed: the pages it points
  // at are hidden while it is open (docs/specs/007-editor/start-diagramming.md "The tours wait").
  const startPanelOpen = useStartPanelOpen();
  const canWork =
    ctx.hydrated &&
    !startPanelOpen &&
    !ctx.anyWelcomeOpen &&
    !ctx.isReadOnly &&
    !ctx.embedMode &&
    ctx.activeTab.locked !== true;

  // Read through pagesOf, as the canvas reads them, so a malformed stored entry is skipped rather than throwing;
  // a tab that stores no pages has no page to tour.
  const stored = ctx.activeTab.pages;
  // A 3D model page has no tour: its tools explain themselves, and Get Started stays out of the model's way.
  const pages =
    Array.isArray(stored) && stored.length > 0
      ? pagesOf(ctx.activeTab).filter((p) => p.kind !== 'model')
      : [];
  // A page whose kind is chosen: the first page's own kind choice is no page to tour yet.
  const anyChosen = pages.some((p) => !!p.kind);
  // Taken: every kind chosen on the tab is in the synced record its Settings rows read, so the button leaves until
  // one of them is switched back on (docs/specs/007-editor/pages-tour.md "Where it appears").
  const seen = pages.every((p) => !p.kind || pagesKindSeen(ctx.userPreferences, p.kind));

  // Records `kind` as taken, onto the freshest preferences, not this render's: the whole blob is written.
  const markTaken = (kind: PageKind) => {
    const next = rebaseUserPreferences(
      ctx.userPreferences,
      markPagesKindSeen(ctx.userPreferences, kind),
    );
    ctx.setUserPreferences(next);
    ctx.writeUserPreferences(next, ctx.selfParticipant?.id ?? null);
  };

  const endTour = (outcome: TourOutcome) => {
    // What a step placed to show something (the Logo track's Combine shapes) goes however the tour ended.
    clearCombineDemo();
    markTaken(subject.kind);
    debugLog('[pages-tour] end', { outcome, kind: subject.kind });
    track('UI', 'Ended', outcome === 'completed' ? 'PagesTourCompleted' : 'PagesTourSkipped');
  };
  const endTourRef = useLatest(endTour);
  const engineRef = useLatest(engine);
  const prefsRef = useLatest(ctx.userPreferences);

  // A press: the page most on screen, a kind not yet taken first, and its track's steps loaded, then the tour.
  const loadingRef = useRef(false);
  const start = () => {
    if (active || otherTour || loadingRef.current) return;
    const page =
      pickTourPage((kind) => !pagesKindSeen(prefsRef.current, kind)) ?? pickTourPage(() => true);
    if (!page) return;
    loadingRef.current = true;
    void import('./page-tour-steps')
      .then(({ shownPageTourSteps }) => {
        debugLog('[pages-tour] start', { kind: page.kind });
        resetPageTour();
        setSubject(page);
        setSteps(shownPageTourSteps(page.kind, { pageId: page.pageId, ...PAGE_PANEL }, isOnScreen));
        engineRef.current.start();
        // Taken as it starts, so a reload mid-tour does not put it back on the button.
        if (!pagesKindSeen(prefsRef.current, page.kind)) markTaken(page.kind);
      })
      .finally(() => {
        loadingRef.current = false;
      });
  };
  const canStart = inPages && canWork && anyChosen;
  // The footer's Start Tour button: offered whenever the tour could run here, until every kind on the tab is taken.
  useOfferTour(
    'pages',
    canStart
      ? {
          name: 'Pages',
          rank: TOUR_OFFER_RANK.mode,
          start,
          onShown: () => track('UI', 'Opened', 'PagesTourOffer'),
          seen,
          icon: <PagesTourGlyph />,
          // Its length in steps, for the page it would tour, loaded and counted only as Get Started opens.
          length: async () => {
            const page =
              pickTourPage((kind) => !pagesKindSeen(prefsRef.current, kind)) ??
              pickTourPage(() => true);
            if (!page) return undefined;
            const { shownPageTourSteps } = await import('./page-tour-steps');
            return stepsLength(
              shownPageTourSteps(page.kind, { pageId: page.pageId, ...PAGE_PANEL }, isOnScreen)
                .length,
            );
          },
        }
      : null,
  );

  // Settings rerun (a Tours › kind's row, turned on from off + closed): runs the tour in Pages; elsewhere the footer
  // button is there when the person is.
  const startRef = useLatest(start);
  const canStartRef = useLatest(canStart);
  useEffect(() => {
    const onRelaunch = () => {
      if (canStartRef.current) startRef.current();
    };
    window.addEventListener(PAGES_TOUR_RELAUNCH_EVENT, onRelaunch);
    return () => window.removeEventListener(PAGES_TOUR_RELAUNCH_EVENT, onRelaunch);
  }, [canStartRef, startRef]);

  // Ends as skipped when the tour can no longer run where it started: edit rights gone, Pages left, another tab
  // opened, or the tour page deleted or locked. Whatever a step opened is closed.
  const activeId = ctx.activeTab.id;
  const tourPage = pages.find((p) => p.id === subject.pageId);
  const pageGone = !tourPage || tourPage.locked === true;
  const startedOnRef = useRef<string | null>(null);
  useEffect(() => {
    if (!active) {
      startedOnRef.current = null;
      return;
    }
    startedOnRef.current ??= activeId;
    if (!canWork || !inPages || startedOnRef.current !== activeId || pageGone) {
      engineRef.current.stop();
      tidyPageTour(apiRef.current.pageId);
      PAGE_PANEL.closePanel();
      endTourRef.current('skipped');
    }
  }, [active, canWork, inPages, activeId, pageGone, engineRef, endTourRef, apiRef]);

  useEffect(() => () => setActiveTour('pages', false), []);

  return (
    <TourStage
      engine={engine}
      ariaPrefix={EYEBROW[subject.kind]}
      copy={{
        helpHref: helpArticleHref(PAGE_TOUR_HELP[subject.kind].article),
      }}
    />
  );
}

const PagesTourGlyph = lucideGlyph(lucidePanelsTopLeft, 18);
