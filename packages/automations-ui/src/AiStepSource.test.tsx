// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTOMATION_AI_PER_DAY } from '@liveworkspace/automations';

// An AI step's source line (018 "AI"; 019 "Credits first, ceilings behind", Work Tracker 1588): with Pro off it
// names the item's day of AI steps; with Pro on the owner's AI credits are the limit, so no day's figure shows.
const tier = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('./tier/automations-tier', () => ({ useAutomationsTier: () => tier.value }));
vi.mock('@liveworkspace/settings-ui/ai-source', () => ({
  AiSource: ({ allowance }: { allowance: string }) => <p>{allowance}</p>,
}));

const { AiStepSource } = await import('./AiStepSource');

afterEach(() => {
  tier.value = null;
});

describe('AiStepSource', () => {
  it('names the item’s day of AI steps with Pro off', () => {
    render(<AiStepSource item="plan" />);
    expect(
      screen.getByText(
        `Rules run on built-in AI: counts toward this plan’s ${AUTOMATION_AI_PER_DAY} AI steps a day.`,
      ),
    ).toBeTruthy();
  });

  it('leaves the day’s figure out with Pro on, keeping what follows', () => {
    tier.value = { item: { on: true } };
    render(<AiStepSource item="plan" extra="One credit a step." />);
    const line = screen.getByText('Rules run on built-in AI. One credit a step.');
    expect(line.textContent).not.toMatch(new RegExp(String(AUTOMATION_AI_PER_DAY)));
  });
});
