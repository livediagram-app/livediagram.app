'use client';

// Step 2, AI Editing (docs/specs/030-knowledgebase/welcome-wizard.md): AI Editing's own three cards, pictures, words
// and switch, exactly as its dialog draws them, and its quiet line about roles under them. The level held is chosen.
import type { AiEditing } from '@liveknowledge/knowledge';
import { lucideInfo } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveknowledge/ui';
import { AiEditingChoices } from '@/components/ai-editing/AiEditingChoices';
import { AGENTS_NOTE } from '@/components/ai-editing/ai-editing-words';

const InfoIcon = lucideGlyph(lucideInfo, 14);

export function AiEditingStep({
  level,
  unverifies,
  labelledBy,
  disabled,
  onLevel,
  onUnverifies,
}: {
  level: AiEditing;
  unverifies: boolean;
  labelledBy: string;
  disabled: boolean;
  onLevel: (level: AiEditing) => void;
  onUnverifies: (on: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <AiEditingChoices
        level={level}
        unverifies={unverifies}
        disabled={disabled}
        labelledBy={labelledBy}
        onLevel={onLevel}
        onUnverifies={onUnverifies}
      />
      <p className="flex items-start gap-2 px-1 text-xs leading-[18px] text-slate-600 dark:text-slate-400">
        <span aria-hidden className="mt-0.5 flex shrink-0">
          <InfoIcon />
        </span>
        {AGENTS_NOTE}
      </p>
    </div>
  );
}
