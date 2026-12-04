'use client';

// Insights, ready (docs/specs/030-knowledgebase/insights.md "The view, as built"): the dashboard of topics, or the
// page of the topic the address names. Every figure is from the one overview read, so moving between them reads
// nothing. Opening a topic starts the scroll at the top and focuses its page; going back puts the dashboard where it
// was left, the topic's tile focused (insights.md "A topic's page", Work Tracker 1543).
import { useEffect, useMemo, useRef } from 'react';
import type {
  KnowledgeLikelySource,
  KnowledgeOverviewResponse,
  KnowledgeQuestion,
  KnowledgeSuggestion,
} from '@liveknowledge/api-schema';
import type { AskRights } from '@/lib/knowledge-ask/ask-rights';
import type { AttentionFilter } from '@/lib/knowledge-ask/dashboard-figures';
import { showInsightsTopic, type InsightsTopic } from '@/lib/knowledge-ask/insights-topic';
import { useInsightsTopic } from '@/lib/knowledge-ask/useInsightsTopic';
import { track } from '@/lib/telemetry';
import { agentsUnderAiEditing } from '@/lib/knowledge-ask/overview-words';
import { useAiEditingLevel } from '@/components/knowledge-settings/useAiEditingLevel';
import { useReviewEvery } from '@/components/knowledge-settings/useReviewEvery';
import { InsightsTopicPage } from './InsightsTopicPage';
import { InsightsTopics } from './InsightsTopics';

/** What the dashboard's controls do: InsightsView's handlers, each checking its right again. */
export type DashboardActions = {
  openPage: (tab: string, block?: string) => void;
  // With Pro on, Most Read's period (tiers.md "AI Knowledge History").
  setPeriod?: (days: number) => void;
  connect: () => void;
  openAiSettings: () => void;
  dismissConflict: (id: string) => void;
  askOwners: (id: string) => void;
  draft: (question: KnowledgeQuestion) => void;
  dismissQuestion: (key: string) => void;
  /** Connect an unanswered question's likely item: an Editor's, absent otherwise. */
  connectLikely?: ((likely: KnowledgeLikelySource) => void) | undefined;
  accept: (suggestion: KnowledgeSuggestion) => void;
  dismissSuggestion: (suggestion: KnowledgeSuggestion) => void;
  remindOwners: () => void;
  addContext: () => void;
  removeContext: (tab: string) => void;
};

export function InsightsDashboard({
  overview: read,
  documentId,
  rights,
  busy,
  drafting,
  canEmailOwners,
  now,
  actions,
  connectingLikely = null,
}: {
  overview: KnowledgeOverviewResponse;
  /** The knowledgebase open: its Review Period is the live settings store's, as the rail's is, so a change of it
   *  (here, or the room's op) shows at once with no new read. Absent, the read's period stands. */
  documentId?: string;
  rights: AskRights;
  busy: ReadonlySet<string>;
  drafting: string | null;
  canEmailOwners: boolean;
  now: number;
  actions: DashboardActions;
  connectingLikely?: string | null;
}) {
  const live = useReviewEvery(documentId);
  const reviewEvery = documentId ? live : read.reviewEvery;
  // AI Editing, live from the settings store: the agents' chips and the Agents tile's "may write" follow it at once
  // (insights.md "Connected agents", Work Tracker 1542).
  const level = useAiEditingLevel(documentId);
  // Whether verification is on (verification.md "Under a Review Period of Never") follows the period held now.
  const overview = useMemo(() => {
    const agents = agentsUnderAiEditing(read.agents, level);
    return read.reviewEvery === reviewEvery && agents === read.agents
      ? read
      : { ...read, reviewEvery, agents };
  }, [read, reviewEvery, level]);
  const { topic, show } = useInsightsTopic();
  const root = useRef<HTMLDivElement>(null);
  const topicPage = useRef<HTMLDivElement>(null);
  const drawn = useRef<InsightsTopic | null | undefined>(undefined);
  // Where the dashboard was left for a topic: its scroll and the topic opened.
  const left = useRef<{ top: number; topic: InsightsTopic } | null>(null);
  // On a change of topic (not the first draw, nor a read landing): a topic's page starts at the top and takes the
  // focus, so a screen reader says where they are and Tab starts in it; back on the dashboard, the scroll is where it
  // was left and the topic's tile has the focus.
  useEffect(() => {
    const first = drawn.current === undefined;
    drawn.current = topic;
    if (first) return;
    const scroller = root.current?.closest('[data-insights]');
    if (topic) {
      scroller?.scrollTo?.({ top: 0 });
      topicPage.current?.focus({ preventScroll: true });
      return;
    }
    const was = left.current;
    left.current = null;
    scroller?.scrollTo?.({ top: was?.top ?? 0 });
    if (was)
      root.current
        ?.querySelector<HTMLElement>(`[data-topic-open="${was.topic}"]`)
        ?.focus({ preventScroll: true });
  }, [topic]);
  const open = (to: InsightsTopic, at?: AttentionFilter) => {
    track('UI', 'Opened', 'InsightsTopic');
    const scroller = root.current?.closest('[data-insights]');
    left.current = { top: scroller?.scrollTop ?? 0, topic: to };
    showInsightsTopic(to, at ? { show: at } : {});
  };
  return (
    <div ref={root} className="flex flex-col gap-4 sm:gap-5">
      {topic ? (
        <InsightsTopicPage
          ref={topicPage}
          topic={topic}
          show={show}
          // The filter replaces the address: a press is no history entry.
          onShow={(to) => showInsightsTopic('attention', { show: to, replace: true })}
          overview={overview}
          rights={rights}
          level={level}
          busy={busy}
          drafting={drafting}
          canEmailOwners={canEmailOwners}
          now={now}
          actions={actions}
          connectingLikely={connectingLikely}
        />
      ) : (
        <InsightsTopics overview={overview} onOpen={open} />
      )}
    </div>
  );
}
