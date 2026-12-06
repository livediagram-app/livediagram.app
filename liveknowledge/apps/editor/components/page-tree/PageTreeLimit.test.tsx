// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setProForTests } from '@liveworkspace/subscription-ui/testing';
import { forgetKnowledgeTiersForTests, setKnowledgeTier } from '@/lib/knowledge-tier';
import { PageTreeLimit } from './PageTreeLimit';

// The knowledgebase's page bound at the tree's foot (docs/specs/030-knowledgebase/tiers.md): the fixed bound of one
// knowledgebase, the same on every tier and to anyone, metered from 80% with the notice at it and no offer; nothing
// with Pro off. An owner's pages over all their knowledgebases are not limited.

beforeEach(() => setProForTests(true));
afterEach(() => {
  cleanup();
  setProForTests(null);
  forgetKnowledgeTiersForTests();
});

const tabs = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));
const shown = (n: number) => render(<PageTreeLimit tabs={tabs(n)} />);
const open = () =>
  act(() => setKnowledgeTier('kb', { pagesMax: 500, historyDays: 30, owner: 'p:user_bo' }));

describe('PageTreeLimit', () => {
  it('draws nothing with Pro off, or under 80%', () => {
    expect(shown(450).container.innerHTML).toBe('');
    cleanup();
    open();
    expect(shown(399).container.innerHTML).toBe('');
  });

  it('meters the knowledgebase’s pages from 80%, and says the bound at it, with no offer', () => {
    open();
    shown(420);
    expect(screen.getByText('420 of 500')).toBeTruthy();
    expect(screen.getByRole('meter', { name: 'Pages' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    cleanup();
    shown(500);
    expect(screen.getByText('This Knowledgebase holds 500 pages, the most one can.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
