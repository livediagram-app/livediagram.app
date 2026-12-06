// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import {
  ITEM_TYPES,
  TRASH_STATUS,
  labelFieldsOf,
  labelUsageByField,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';
import { ItemFieldEditor, type ItemFieldContext } from './ItemFieldEditor';
import { BuiltInKindField } from './BuiltInKindField';

// docs/specs/026-plan/item-types.md "Custom field kinds": a custom Labels field offers the labels the plan's cards
// carry in that same field, most used first, with its own spelling rule; the built-in Labels keeps its own pool.
// The card panel and New {Type}'s required fields offer the same.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const plan = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('./PlanContext', () => ({ usePlan: () => plan.value }));

const BUG: ItemTypeDef = {
  ...ITEM_TYPES[1],
  id: 'bug',
  label: 'Bug',
  fields: ['title', 'status', 'labels', 'f-area'],
  custom: [{ id: 'f-area', label: 'Area', kind: 'labels' }],
};
const PERSON = { id: 'p', name: 'P', color: '#000' };
let n = 0;
const card = (fields: Item['fields']): Item => ({
  id: `item${++n}`,
  type: 'bug',
  key: n,
  rank: 'i',
  fields: { title: 'T', status: 'todo', ...fields },
  rev: 1,
  createdAt: 0,
  updatedAt: 0,
  createdBy: PERSON,
  updatedBy: PERSON,
});
const PLAN_CARDS = [
  card({ labels: ['Urgent'], 'f-area': ['Checkout', 'Search'] }),
  card({ 'f-area': ['Checkout'] }),
  card({ 'f-area': ['Billing'], status: TRASH_STATUS }),
];
const items = new Map(PLAN_CARDS.map((c) => [c.id, c]));

beforeEach(() => {
  plan.value = { items, types: [BUG], people: [] };
});
afterEach(cleanup);

function ctx(item: Item): ItemFieldContext {
  return {
    item,
    type: BUG,
    statuses: [],
    people: [],
    canEdit: true,
    labels: labelUsageByField(items.values(), labelFieldsOf([BUG])),
    onSave: vi.fn(),
    onPatch: vi.fn(),
    onOpenItem: vi.fn(),
  };
}
const offered = () =>
  within(screen.getByRole('listbox', { name: 'Labels on this plan' }))
    .queryAllByRole('option')
    .map((o) => o.getAttribute('aria-label'));

describe('a custom Labels field in the card panel', () => {
  it('offers the labels other cards hold in that field, most used first, none from the Trash', () => {
    render(<ItemFieldEditor f="f-area" ctx={ctx(card({}))} />);
    fireEvent.focus(screen.getByRole('combobox'));
    expect(offered()).toEqual(['Checkout, on 2 cards', 'Search, on 1 card']);
  });

  it('takes the field’s own spelling: typing "checkout" adds the plan’s "Checkout"', () => {
    const c = ctx(card({}));
    render(<ItemFieldEditor f="f-area" ctx={c} />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'checkout' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(c.onSave).toHaveBeenCalledWith('f-area', ['Checkout']);
  });

  it('keeps the built-in Labels to its own pool', () => {
    const c = ctx(card({}));
    render(<ItemFieldEditor f="labels" ctx={c} />);
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    expect(offered()).toEqual(['Urgent, on 1 card']);
    // "search" is the Area field's label, not the built-in's: typed as it is.
    fireEvent.change(input, { target: { value: 'search' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(c.onSave).toHaveBeenCalledWith('labels', ['search']);
  });

  it('offers nothing for a field missing from the map', () => {
    const c = { ...ctx(card({})), labels: new Map() };
    render(<ItemFieldEditor f="f-area" ctx={c} />);
    fireEvent.focus(screen.getByRole('combobox'));
    expect(screen.getByText(/No labels yet/)).toBeTruthy();
  });
});

describe('a custom Labels field in New {Type}’s required fields', () => {
  it('offers the same labels, with the same spelling rule', () => {
    const onSave = vi.fn();
    render(
      <BuiltInKindField
        id="r"
        field="f-area"
        label="Area"
        kind="labels"
        value={undefined}
        onSave={onSave}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    expect(offered()).toEqual(['Checkout, on 2 cards', 'Search, on 1 card']);
    fireEvent.change(input, { target: { value: 'SEARCH' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSave).toHaveBeenCalledWith(['Search']);
  });

  it('offers nothing outside a plan', () => {
    plan.value = null;
    render(
      <BuiltInKindField
        id="r"
        field="f-area"
        label="Area"
        kind="labels"
        value={undefined}
        onSave={vi.fn()}
      />,
    );
    fireEvent.focus(screen.getByRole('combobox'));
    expect(screen.getByText(/No labels yet/)).toBeTruthy();
  });
});
