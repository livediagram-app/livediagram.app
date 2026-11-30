'use client';

// One connection in Connected Agents (docs/specs/030-knowledgebase/insights.md "Connected agents"): its name,
// how it connects, when it was last seen, what it may do here as chips (its role's scopes read through AI Editing,
// the one control of what agents change, Work Tracker 1542) and its reads. Nothing on the card changes it.
import type { ReactNode } from 'react';
import type { KnowledgeAgent, KnowledgeAiEditing } from '@liveknowledge/api-schema';
import {
  agentAbilityChips,
  agentDoor,
  lastSeenText,
  readsText,
  type AgentDoor,
} from '@/lib/knowledge-ask/overview-words';
import { AgentIcon, CliIcon, McpIcon, TokenIcon } from './insights-icons';
import { INSIGHTS_CHIP, INSIGHTS_MUTED } from './InsightsSection';

const DOOR_ICON: Record<AgentDoor, ReactNode> = {
  mcp: <McpIcon />,
  cli: <CliIcon />,
  token: <TokenIcon />,
  named: <AgentIcon />,
};
// A page it read most: a small chip that opens the page.
const PAGE_LINK =
  'block max-w-full cursor-pointer truncate rounded-md bg-slate-100 px-2 py-0.5 text-left text-xs text-slate-800 transition-colors hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 phone:min-h-11 phone:py-2 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700';
export function AgentCard({
  agent,
  level,
  now,
  onOpenPage,
}: {
  agent: KnowledgeAgent;
  // The knowledgebase's AI Editing, live: the chips follow a change of it at once.
  level: KnowledgeAiEditing;
  now: number;
  onOpenPage: (tab: string) => void;
}) {
  const { door, how } = agentDoor(agent);
  return (
    <li
      data-agent={agent.name}
      className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-700"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-brand-300 dark:bg-slate-800"
        >
          {DOOR_ICON[door]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            {agent.name}
          </p>
          <p className={`line-clamp-2 text-xs ${INSIGHTS_MUTED}`}>{how}</p>
          {/* Connected, then when it was last seen, on one line under how it connects. */}
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-300">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Connected</span>
            </span>
            {agent.lastSeenAt ? (
              <>
                <span aria-hidden className={INSIGHTS_MUTED}>
                  ·
                </span>
                <span className={INSIGHTS_MUTED}>{lastSeenText(agent.lastSeenAt, now)}</span>
              </>
            ) : null}
          </p>
        </div>
      </div>
      <ul aria-label="What it may do" className="mt-3 flex flex-wrap gap-1.5">
        {agentAbilityChips(agent, level).map((scope) => (
          <li key={scope} className={INSIGHTS_CHIP}>
            {scope}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] font-medium text-slate-900 dark:text-slate-100">
        {readsText(agent.readsThisWeek)}
      </p>
      {agent.topPages.length > 0 ? (
        <ol className="mt-1.5 flex flex-wrap gap-1.5" aria-label="The pages it read most">
          {agent.topPages.slice(0, 3).map((page) => (
            <li key={page.tab} className="min-w-0 max-w-full">
              <button type="button" onClick={() => onOpenPage(page.tab)} className={PAGE_LINK}>
                {page.title || 'Untitled Page'}
              </button>
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}
