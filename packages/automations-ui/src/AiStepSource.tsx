'use client';

// An AI step's source line (liveworkspace/docs/specs/018-automations/automations.md "AI"): a rule's run has no
// person's request behind it, so its AI steps always run on built-in AI, never on a key (ai-keys.md "Which key
// wins"). The shared line says so, with the item's daily allowance, and offers no action: no key would change it.
// With Pro on the owner's AI credits are the limit (019 "Credits first, ceilings behind"): the day's figure is left out,
// and the step's cost in credits stands beside it (AiStepCredits).

import { AUTOMATION_AI_PER_DAY } from '@liveworkspace/automations';
import { AiSource } from '@liveworkspace/settings-ui/ai-source';
import { useAutomationsTier } from './tier/automations-tier';

const BUILT_IN = { kind: 'built-in', canChange: false } as const;

export function AiStepSource({ item, extra }: { item: string; extra?: string }) {
  const credits = useAutomationsTier()?.item.on === true;
  const allowance = credits
    ? 'Rules run on built-in AI.'
    : `Rules run on built-in AI: counts toward this ${item}’s ${AUTOMATION_AI_PER_DAY} AI steps a day.`;
  return <AiSource line={BUILT_IN} allowance={`${allowance}${extra ? ` ${extra}` : ''}`} />;
}
