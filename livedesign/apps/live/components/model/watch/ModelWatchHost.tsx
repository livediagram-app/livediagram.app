'use client';

// 3D Watch It Built (docs/specs/032-model/model-pages.md "Watch It Built"): on a model page an Editor can change,
// offered on the footer's Get Started button until every topic is taken (then Settings › Tours › 3D Model Tour offers
// it again). A press opens Get Started with the
// topics; a pick marks it taken and plays it (ModelWatchPlayer); its end or More Topics comes back to the topics.
import { useCallback, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  GetStartedBody,
  GetStartedPopover,
  getStartedAnchor,
} from '@liveworkspace/workbench/components/tour/GetStartedPopover';
import { TOUR_OFFER_RANK, useOfferTour } from '@liveworkspace/workbench/components/tour/tour-offer';
import {
  useLocalStorageValue,
  writeLocalStorageValue,
} from '@liveworkspace/workbench/hooks/ui/useLocalStorageValue';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { track } from '@/lib/telemetry';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import { markPagesKindSeen, pagesKindSeen } from '@/lib/pages-tour';
import { rebaseUserPreferences } from '@/lib/user-preferences';
import { ModelGlyphs } from '../model-icons';
import { MODEL_TOPICS } from './topics';
import type { ReplayEnd } from './ModelWatchPlayer';

// The player and its replays load on a pick.
const ModelWatchPlayer = dynamic(
  () => import('./ModelWatchPlayer').then((m) => m.ModelWatchPlayer),
  {
    ssr: false,
  },
);

/** Topics taken in this browser, by id. */
export const MODEL_WATCH_KEY = 'livedesign:model-watch-taken';

const ICONS: Record<string, () => React.ReactNode> = {
  'model-basics': () => ModelGlyphs.cube(),
  'model-keyring': ModelGlyphs.text,
  'model-icons': ModelGlyphs.icon,
  'model-plates': ModelGlyphs.plates,
};

export function takenTopics(stored: string | null): Set<string> {
  try {
    const list: unknown = JSON.parse(stored ?? '[]');
    return new Set(Array.isArray(list) ? list.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

type Run = null | { topic: string | null };

export function ModelWatchHost({ view }: { view: ModelEditorView }) {
  const [run, setRun] = useState<Run>(null);
  const taken = takenTopics(useLocalStorageValue(MODEL_WATCH_KEY));
  const ctx = useEditorContext();
  const ready =
    !!view.focusId &&
    view.canEdit &&
    !view.locked &&
    ctx.hydrated &&
    !ctx.anyWelcomeOpen &&
    !ctx.isReadOnly &&
    !ctx.embedMode;
  // Offered until every topic is taken; Settings › Tours › 3D Model Tour offers it again (the synced record).
  const seen = pagesKindSeen(ctx.userPreferences, 'model');
  if (run && !ready) setRun(null);
  const open = () => {
    if (run?.topic === null) return setRun(null);
    if (!ready || run) return;
    track('UI', 'Opened', 'WatchStart');
    setRun({ topic: null });
  };
  useOfferTour(
    'model-watch',
    ready
      ? {
          name: '3D Model',
          label: 'Watch It Built',
          description: 'Pick something to learn and watch a cursor show you. Nothing is saved.',
          rank: TOUR_OFFER_RANK.mode,
          start: open,
          seen,
          ownPanel: true,
        }
      : null,
  );
  const pick = (id: string) => {
    track('UI', 'Started', 'ModelWatchTopic');
    const now = new Set([...taken, id]);
    if (!taken.has(id)) writeLocalStorageValue(MODEL_WATCH_KEY, JSON.stringify([...now]));
    // The last topic taken: the synced record, so the button leaves on every device.
    if (!seen && MODEL_TOPICS.every((t) => now.has(t.id))) {
      const next = rebaseUserPreferences(
        ctx.userPreferences,
        markPagesKindSeen(ctx.userPreferences ?? {}, 'model'),
      );
      ctx.setUserPreferences(next);
      ctx.writeUserPreferences(next, ctx.selfParticipant?.id ?? null);
    }
    setRun({ topic: id });
  };
  const close = useCallback(() => setRun(null), []);
  const ended = useCallback(
    (how: ReplayEnd) => setRun(how === 'skipped' ? null : { topic: null }),
    [],
  );
  if (!run) return null;
  if (run.topic === null) {
    const topics = MODEL_TOPICS.map((t) => ({
      id: t.id,
      title: t.title,
      line: t.line,
      meta: `${t.seconds} s`,
      icon: ICONS[t.id]?.(),
      taken: taken.has(t.id),
    }));
    const anchor = getStartedAnchor();
    return anchor ? (
      <GetStartedPopover anchor={anchor} topics={topics} onPick={pick} onClose={close} />
    ) : (
      <div className="fixed bottom-24 left-1/2 z-[var(--z-toast)] w-[420px] max-w-[calc(100vw-32px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <GetStartedBody topics={topics} onPick={pick} onClose={close} />
      </div>
    );
  }
  const topic = MODEL_TOPICS.find((t) => t.id === run.topic)!;
  return (
    <ModelWatchPlayer
      key={topic.id}
      topic={topic}
      view={view}
      hasMore={MODEL_TOPICS.length > 1}
      onEnded={ended}
    />
  );
}
