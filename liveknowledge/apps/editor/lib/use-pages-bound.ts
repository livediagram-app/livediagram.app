'use client';

// The open knowledgebase's page bound (lib/knowledge-import/import-trim.ts `PagesBound`): its fixed bound, the same on
// every tier (docs/specs/030-knowledgebase/tiers.md).
import { useCallback } from 'react';
import type { PagesBound } from './knowledge-import/import-trim';
import { useOpenKnowledgeTier } from './use-knowledge-tier';

/** The bound for the open knowledgebase; it answers null with Pro off. */
export function usePagesBoundOf(): (existing: number) => PagesBound | null {
  const pagesMax = useOpenKnowledgeTier()?.pagesMax ?? null;
  return useCallback(() => (pagesMax === null ? null : { max: pagesMax }), [pagesMax]);
}

/** The bound for the open knowledgebase holding `existing` pages; null with Pro off. */
export function usePagesBound(existing: number): PagesBound | null {
  return usePagesBoundOf()(existing);
}
