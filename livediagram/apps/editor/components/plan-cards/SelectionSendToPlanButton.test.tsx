// @vitest-environment jsdom
// Send to Plan on a multi-selection (send-to-plan.md "A selection of several", make-plan-cards.md "Where", Work
// Tracker 1594): two or more shapes with words open Make Plan Cards' preview read from the selection; fewer keep the
// shared button and its picker; a session that may not send has neither. The toolbar shows it for every role
// (MultiSelectionToolbar has no role gate on it), so a Participant or a Viewer keeps the way in.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livediagram/document';

const may = vi.hoisted(() => ({ value: true }));
const sendElements = vi.hoisted(() => vi.fn());
vi.mock('@liveworkspace/workbench/components/send-to-plan/send-to-plan-entry', () => ({
  canSendHere: () => may.value,
}));
vi.mock('@liveworkspace/workbench/components/send-to-plan/send-menu-item', () => ({
  SendToPlanMenuIcon: () => <span data-icon="" />,
  canSendElements: (els: readonly { label?: unknown }[]) =>
    may.value && els.some((e) => typeof e.label === 'string' && e.label.trim() !== ''),
  sendElements,
}));

import { SelectionSendToPlanButton } from './SelectionSendToPlanButton';
import { MultiSelectionToolbar, multiToolbarActs } from '@/components/canvas/MultiSelectionToolbar';
import { onMakePlanCards } from '@/lib/plan-cards/make-entry';
import { box } from '@/lib/plan-cards/test-elements';

const two = [box('a', 'A'), box('b', 'B')];
const text = (id: string, label: string) =>
  ({ id, type: 'text', x: 0, y: 0, width: 10, height: 10, label }) as unknown as Element;
const send = () => screen.findByRole('button', { name: 'Send selected elements to a plan' });

afterEach(() => {
  cleanup();
  may.value = true;
  sendElements.mockClear();
});

describe('SelectionSendToPlanButton', () => {
  it('opens Make Plan Cards read from the selection for two shapes with words', async () => {
    const asked = vi.fn();
    const off = onMakePlanCards(asked);
    render(<SelectionSendToPlanButton elements={two} className="" />);
    fireEvent.click(await send());
    expect(asked).toHaveBeenCalledWith({ only: ['a', 'b'] });
    expect(sendElements).not.toHaveBeenCalled();
    off();
  });

  it('keeps the picker for fewer than two shapes, or words only in texts', async () => {
    const off = onMakePlanCards(() => {});
    const { rerender } = render(
      <SelectionSendToPlanButton elements={[box('a', 'A'), text('t', 'Note')]} className="" />,
    );
    fireEvent.click(await send());
    expect(sendElements).toHaveBeenCalledTimes(1);
    rerender(
      <SelectionSendToPlanButton elements={[text('t', 'One'), text('u', 'Two')]} className="" />,
    );
    fireEvent.click(await send());
    expect(sendElements).toHaveBeenCalledTimes(2);
    off();
  });

  it('keeps the picker without a Make Plan Cards host, and shows nothing when the session may not send', async () => {
    const { container, rerender } = render(
      <SelectionSendToPlanButton elements={two} className="" />,
    );
    fireEvent.click(await send());
    expect(sendElements).toHaveBeenCalledTimes(1);
    may.value = false;
    rerender(<SelectionSendToPlanButton elements={[...two]} className="" />);
    expect(container.innerHTML).toBe('');
  });

  it("is the toolbar's one Send to Plan, for an Editor and a read-only session alike", async () => {
    const asked = vi.fn();
    const off = onMakePlanCards(asked);
    const props = {
      allLocked: false,
      selectedElements: two,
      onDuplicate: () => {},
      onDelete: () => {},
      onToggleLock: () => {},
      onExport: () => {},
    };
    // An Editor's toolbar: the filter and the menu given.
    const { rerender } = render(
      <MultiSelectionToolbar {...props} onFilter={() => {}} onOpenContextMenu={() => {}} />,
    );
    expect(
      await screen.findAllByRole('button', { name: 'Send selected elements to a plan' }),
    ).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Make plan cards/i })).toBeNull();
    expect(screen.getByRole('button', { name: 'Delete selected elements' })).toBeTruthy();
    // A Participant's or a Viewer's (readOnly): the same one entry, and nothing that edits.
    rerender(<MultiSelectionToolbar {...props} readOnly />);
    fireEvent.click(await send());
    expect(asked).toHaveBeenCalledWith({ only: ['a', 'b'] });
    for (const name of [
      'More actions',
      'Duplicate selected elements',
      'Export selected elements',
      'Lock selected elements',
      'Delete selected elements',
    ])
      expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    off();
  });

  it('shows the read-only toolbar only while a send applies', () => {
    expect(multiToolbarActs(false, [])).toBe(true);
    expect(multiToolbarActs(true, two)).toBe(true);
    expect(multiToolbarActs(true, [box('a', ''), box('b', '')])).toBe(false);
    may.value = false;
    expect(multiToolbarActs(true, two)).toBe(false);
  });
});
