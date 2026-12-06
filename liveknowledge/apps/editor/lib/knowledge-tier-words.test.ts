import { afterEach, describe, expect, it } from 'vitest';
import { fullSentence, trimmedToast, trimOffer } from './knowledge-import/import-trim';
import {
  aiCreditsOf,
  creditsLine,
  creditsResetWords,
  creditsUsedSentence,
  forgetAiCreditsForTests,
  noteAiCredits,
  noteAiCreditsUsed,
} from './knowledge-credits';
import {
  forgetKnowledgeTiersForTests,
  knowledgeTierOf,
  openPagesMax,
  pagesMaxOf,
  setKnowledgeTier,
} from './knowledge-tier';

// The words and the figures of a knowledgebase's tier in the editor (docs/specs/030-knowledgebase/tiers.md).

afterEach(() => {
  forgetKnowledgeTiersForTests();
  forgetAiCreditsForTests();
});

describe('the tier store', () => {
  it('holds the open knowledgebase’s limit, 500 with Pro off', () => {
    expect(openPagesMax()).toBe(500);
    setKnowledgeTier('kb', { pagesMax: 100, historyDays: 30, owner: 'p:user_o' });
    expect(openPagesMax()).toBe(100);
    expect(pagesMaxOf('other')).toBe(500);
    setKnowledgeTier('kb', null);
    expect(knowledgeTierOf('kb')).toBeNull();
    expect(openPagesMax()).toBe(500);
    expect(knowledgeTierOf(null)).toBeNull();
  });
});

const BOUND = { max: 500 };

describe('import over the limit', () => {
  it('words the offer against the knowledgebase’s fixed bound', () => {
    expect(trimOffer(600, 500, BOUND)).toEqual({
      title: '500 more pages fit',
      detail:
        "A Knowledgebase holds 500 pages. We'll import the first 500, in the export's order, and leave out the other 100.",
      importLabel: 'Import First 500',
    });
    expect(trimOffer(3, 1, { max: 1 }).title).toBe('1 more page fits');
  });

  it('words a full knowledgebase and the finished note', () => {
    expect(fullSentence(BOUND)).toBe('This Knowledgebase holds 500 pages, the most one can.');
    expect(trimmedToast(42, 42)).toBe(
      'Imported 42 of 84 pages. The other 42 were left out: this Knowledgebase is full.',
    );
  });
});

describe('AI credits', () => {
  it('says the line, then the month once an answer told it', () => {
    expect(creditsLine(null)).toBe('Uses 1 AI credit');
    noteAiCredits('kb', null);
    expect(aiCreditsOf('kb')).toBeNull();
    noteAiCredits('kb', { used: 38, limit: 1000 });
    expect(creditsLine(aiCreditsOf('kb'))).toBe('Uses 1 AI credit · 962 left this month');
    expect(aiCreditsOf('kb')?.usedUp).toBe(false);
    noteAiCreditsUsed('kb', 50, 50);
    expect(aiCreditsOf('kb')).toEqual({ used: 50, limit: 50, usedUp: true });
    expect(aiCreditsOf(undefined)).toBeNull();
  });

  it('says what the operation costs before it starts', () => {
    expect(creditsLine(null, 2)).toBe('Uses 2 AI credits');
    expect(creditsLine({ used: 10, limit: 50, usedUp: false }, 2)).toBe(
      'Uses 2 AI credits · 40 left this month',
    );
  });

  it('words the used-up notice for who may act and who may not', () => {
    const now = new Date(Date.UTC(2026, 10, 22));
    expect(creditsResetWords(now)).toBe('1 December');
    expect(creditsResetWords(new Date(Date.UTC(2026, 11, 5)))).toBe('1 January');
    expect(creditsUsedSentence(true, 'set up', 1000, now)).toBe(
      "This month's AI credits are used. They start again on 1 December. Add your own Claude key to set up now, or Pro gives 1,000 a month.",
    );
    expect(creditsUsedSentence(false, 'ask', 1000)).toBe(
      "The owner's AI credits for this month are used.",
    );
  });
});
