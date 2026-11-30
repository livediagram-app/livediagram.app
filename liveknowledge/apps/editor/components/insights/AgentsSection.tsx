'use client';

// Connected Agents (docs/specs/030-knowledgebase/insights.md "Connected agents"): a card for each connection
// seen here in the last 30 days (AgentCard.tsx), at most AGENTS_CAP before Show All, Connect an Agent, and the line
// that says what AI Editing lets every one of them change (AiEditingLine.tsx).
import type { KnowledgeAgent, KnowledgeAiEditing } from '@liveknowledge/api-schema';
import { Button, CompactEmptyState } from '@liveknowledge/ui';
import { AgentCard } from './AgentCard';
import { AiEditingLine } from './AiEditingLine';
import { AddIcon, AgentIcon } from './insights-icons';
import { InsightsSection } from './InsightsSection';
import { useShowAll } from './useShowAll';

export const AGENTS_CAP = 4;

export function AgentsSection({
  agents,
  level,
  canChangeAiEditing,
  now,
  onConnect,
  onOpenPage,
}: {
  agents: readonly KnowledgeAgent[];
  // The knowledgebase's AI Editing, live.
  level: KnowledgeAiEditing;
  // An Editor of the whole knowledgebase: Change opens AI Editing.
  canChangeAiEditing: boolean;
  now: number;
  onConnect: () => void;
  onOpenPage: (tab: string) => void;
}) {
  const { shown, toggle } = useShowAll(agents, AGENTS_CAP);
  return (
    <InsightsSection
      id="ai-agents"
      title="Connected Agents"
      icon={<AgentIcon />}
      about="Agents that read or wrote here in the last 30 days. An agent can open only what its person or token can."
      count={agents.length}
      action={
        agents.length === 0 ? undefined : (
          <Button
            variant="secondary"
            size="xs"
            onClick={onConnect}
            className="cursor-pointer phone:min-h-11"
          >
            <AddIcon />
            Connect an Agent
          </Button>
        )
      }
    >
      {agents.length === 0 ? (
        <CompactEmptyState
          icon={<AgentIcon />}
          title="No Agents Yet"
          description="Connect a coding agent or an assistant and it can search and read these pages."
          action={
            <Button variant="secondary" size="xs" onClick={onConnect}>
              Connect an Agent
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          <AiEditingLine level={level} canChange={canChangeAiEditing} />
          <ul className="grid gap-3 sm:grid-cols-2">
            {shown.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                level={level}
                now={now}
                onOpenPage={onOpenPage}
              />
            ))}
          </ul>
          {toggle}
        </div>
      )}
    </InsightsSection>
  );
}
