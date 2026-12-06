import { describe, expect, it } from 'vitest';

import { COMPARED_TOOLS, comparisonProblems } from '@liveworkspace/comparisons';
import { THEMES } from '@livehuddle/document';
import { TEMPLATES } from '@livehuddle/templates';

import { COMPARISONS } from './alternatives';

// livehuddle's comparisons (packages/comparisons/README.md): the list drives the routes, their
// metadata, the hub and the sitemap, so its shape is checked by the shared comparisonProblems.
// product-claims.test.ts keeps out claims found false.
describe('the comparisons', () => {
  it('hold everything every page needs', () => {
    expect(comparisonProblems(COMPARISONS)).toEqual([]);
  });
});

// The comparisons write the catalogue's sizes out ("23 templates", "twenty-four themes"); every
// mention must match it, so a template added fails here until the comparisons follow.
describe('counts on the comparisons', () => {
  const copy = JSON.stringify(COMPARISONS.alternatives);
  const counted = (pattern: RegExp, words: Record<string, number> = {}) =>
    [...copy.matchAll(pattern)].map((m) =>
      /^\d+$/.test(m[1]!) ? Number(m[1]) : words[m[1]!.toLowerCase()],
    );

  it('match the templates', () => {
    const counts = counted(/(\d+) (?:ready-made |starter )?templates/g);
    expect(counts.length).toBeGreaterThan(0);
    for (const n of counts) expect(n).toBe(TEMPLATES.length);
  });

  it('match the themes a picker offers (the seasonal ones are their looks’ own)', () => {
    const offered = THEMES.filter((t) => !('seasonal' in t && t.seasonal)).length;
    const counts = counted(/\b(\d+|twenty-[a-z]+) (?:one-click )?(?:whole-canvas )?themes\b/gi, {
      'twenty-four': 24,
      'twenty-five': 25,
    });
    for (const n of counts) expect(n).toBe(offered);
  });
});

// Claims the comparisons once made that left livehuddle: comments, mentions and assigned actions went on
// 2026-11-11 (docs/specs/002-project-scope/not-in-livehuddle.md "Comments, actions, links and notes"), the
// facilitator baton no longer runs a clock ("The Session strip's Timer"), and an avatar's Reactions burst on
// your own screen only (docs/specs/008-canvas/avatar-mode.md), so no page says the room sees them.
describe('the comparisons offer nothing that left livehuddle', () => {
  const GONE = [
    /\bcomments?\b/i,
    /\bmentions?\b/i,
    /assigned actions?/i,
    /baton/i,
    /(?:everyone|whole (?:hall|room)) can throw/i,
  ];
  it.each(COMPARISONS.alternatives.map((a) => [a.slug, JSON.stringify(a)] as const))(
    '%s',
    (_slug, text) => {
      expect(GONE.filter((p) => p.test(text)).map(String)).toEqual([]);
    },
  );
});

// liveworkspace.app/compare lists every app's comparisons from the package's directory, so it must name this
// list's tools, in this order (packages/comparisons/README.md).
describe('the directory liveworkspace.app reads', () => {
  it('names the same tools in the same order', () => {
    expect(COMPARED_TOOLS.livehuddle.map(({ slug, name }) => ({ slug, name }))).toEqual(
      COMPARISONS.alternatives.map(({ slug, name }) => ({ slug, name })),
    );
  });
});
