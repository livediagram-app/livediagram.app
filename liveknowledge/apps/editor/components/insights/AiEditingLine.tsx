'use client';

// What agents may change, under Connected Agents (docs/specs/030-knowledgebase/insights.md "What agents may change"):
// the knowledgebase's AI Editing, the one control of it (Work Tracker 1542), and for an Editor a Change that opens
// the AI Editing dialog.
import type { AiEditing } from '@liveknowledge/knowledge';
import { Tooltip } from '@liveknowledge/ui';
import { AI_EDITING_LINE_AFTER, aiEditingLabel } from '@/components/ai-editing/ai-editing-words';
import { openAiEditing } from '@/lib/knowledge-settings/ai-editing-open';
import { AiEditingSmallIcon } from './insights-icons';
import { INSIGHTS_MUTED } from './InsightsSection';

const CHANGE =
  'shrink-0 cursor-pointer rounded-md px-1.5 py-0.5 text-[13px] font-semibold text-brand-700 underline-offset-2 transition-colors hover:bg-brand-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 phone:min-h-11 phone:px-2.5 dark:text-brand-300 dark:hover:bg-brand-950/40';

export function AiEditingLine({ level, canChange }: { level: AiEditing; canChange: boolean }) {
  return (
    <div
      data-ai-editing-line={level}
      className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60"
    >
      <span aria-hidden className="mt-0.5 shrink-0 text-brand-700 dark:text-brand-300">
        <AiEditingSmallIcon />
      </span>
      <p className={`min-w-0 flex-1 text-[13px] leading-5 ${INSIGHTS_MUTED}`}>
        <span className="font-semibold text-slate-900 dark:text-white">
          AI Editing: {aiEditingLabel(level)}.
        </span>{' '}
        {AI_EDITING_LINE_AFTER}
      </p>
      {canChange ? (
        <Tooltip label="Choose how far agents may change pages">
          <button
            type="button"
            aria-label="Change AI Editing"
            onClick={openAiEditing}
            className={CHANGE}
          >
            Change
          </button>
        </Tooltip>
      ) : null}
    </div>
  );
}
