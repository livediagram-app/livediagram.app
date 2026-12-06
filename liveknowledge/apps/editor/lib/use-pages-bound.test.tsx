// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// The open knowledgebase's page bound (docs/specs/030-knowledgebase/tiers.md): its fixed bound, the same on every
// tier, and nothing with Pro off.

const tier = vi.hoisted(() => ({
  info: null as null | { pagesMax: number; historyDays: number; owner?: string },
}));

vi.mock('./use-knowledge-tier', () => ({ useOpenKnowledgeTier: () => tier.info }));

const { usePagesBound } = await import('./use-pages-bound');

afterEach(() => {
  tier.info = null;
});

describe('usePagesBound', () => {
  it('is the knowledgebase’s fixed bound, whatever the owner holds elsewhere, and nothing with Pro off', () => {
    tier.info = { pagesMax: 500, historyDays: 30, owner: 'p:me' };
    expect(renderHook(() => usePagesBound(498)).result.current).toEqual({ max: 500 });
    tier.info = null;
    expect(renderHook(() => usePagesBound(4)).result.current).toBeNull();
  });
});
