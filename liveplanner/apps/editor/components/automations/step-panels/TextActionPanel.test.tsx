// @vitest-environment jsdom
// docs/specs/026-plan/automations.md "The card's Email field": Send Email's To offers each Email field of the plan.
import '../test-kit';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AutomationAction, ItemTypeDef } from '@liveplanner/items';
import type { AutomationOutline } from '../automation-outline';
import { TextActionPanel, emailFieldRecipients } from './TextActionPanel';

afterEach(cleanup);

const BUG_REPORT: ItemTypeDef = {
  id: 'bug-report',
  label: 'Bug Report',
  fields: ['title', 'f-mail', 'f-page'],
  custom: [
    { id: 'f-mail', label: 'Reporter Email', kind: 'email' },
    { id: 'f-page', label: 'Page URL', kind: 'link' },
  ],
} as unknown as ItemTypeDef;

const outline = {
  types: [BUG_REPORT],
  statuses: [],
  people: [],
  columns: [],
  phases: new Map(),
  labels: [],
  forms: [],
  boards: [],
  items: new Map(),
  snapshots: {},
} as unknown as AutomationOutline;

const email = (to: Extract<AutomationAction, { kind: 'email' }>['to']) =>
  ({ kind: 'email', to, subject: 'Fixed', body: 'b' }) as const;

describe('emailFieldRecipients', () => {
  it('offers each Email field by name, and no other kind', () => {
    expect(emailFieldRecipients(outline)).toEqual([
      { key: 'field:f-mail', label: 'The Card’s Reporter Email', value: { field: 'f-mail' } },
    ]);
  });
});

describe('Send Email To', () => {
  const to = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'To' });

  it("picks the card's Email field", () => {
    const onChange = vi.fn();
    render(
      <TextActionPanel
        action={email({ assignee: true })}
        onChange={onChange}
        outline={outline}
        invalidPath={null}
      />,
    );
    fireEvent.change(to(), { target: { value: 'field:f-mail' } });
    expect(onChange).toHaveBeenCalledWith(email({ field: 'f-mail' }));
  });

  it('reads a field gone from the plan as what it was', () => {
    render(
      <TextActionPanel
        action={email({ field: 'f-gone' })}
        onChange={() => {}}
        outline={outline}
        invalidPath={null}
      />,
    );
    expect(to().value).toBe('field:f-gone');
    expect(screen.getByRole('option', { name: 'A Field No Longer Here' })).toBeTruthy();
  });
});
