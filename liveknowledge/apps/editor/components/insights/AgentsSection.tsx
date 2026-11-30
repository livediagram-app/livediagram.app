'use client';

// Connected Agents (docs/specs/030-knowledgebase/insights.md "Connected agents"): a card for each connection
// seen here in the last 30 days (AgentCard.tsx), at most AGENTS_CAP before Show All, Connect an Agent, and the line
// that says what AI Editing lets every one of them change (AiEditingLine.tsx).
import type { KnowledgeAgent, KnowledgeAiEditing } from '@liveknowledge/api-schema';
import { Button, CompactEmptyState, Tooltip } from '@liveknowledge/ui';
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
  canConnect,
  now,
  onConnect,
  onOpenPage,
}: {
  agents: readonly KnowledgeAgent[];
  // The knowledgebase's AI Editing, live.
  level: KnowledgeAiEditing;
  // An Editor of the whole knowledgebase: Change opens AI Editing.
  canChangeAiEditing: boolean;
  // Where an agent can connect at all (signed in, not Offline): Connect an Agent is drawn only then.
  canConnect: boolean;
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
        agents.length === 0 || !canConnect ? undefined : (
          // Its icon alone on a phone, so it stays on the heading's row; its name is its label and tooltip.
          <Tooltip label="Connect an Agent">
            <Button
              variant="secondary"
              size="xs"
              onClick={onConnect}
              aria-label="Connect an Agent"
              className="cursor-pointer phone:min-h-11 phone:min-w-11"
            >
              <AddIcon />
              <span className="phone:sr-only">Connect an Agent</span>
            </Button>
          </Tooltip>
        )
      }
    >
      {agents.length === 0 ? (
        <CompactEmptyState
          icon={<AgentIcon />}
          title="No Agents Yet"
          description="Connect a coding agent or an assistant and it can search and read these pages."
          action={
            canConnect ? (
              <Button variant="secondary" size="xs" onClick={onConnect}>
                Connect an Agent
              </Button>
            ) : undefined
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
