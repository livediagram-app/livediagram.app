import { describe, expect, it } from 'vitest';
import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';
import { publishLimitOf, publishLimitSentence } from './publish-limit';

// Public Knowledgebases (docs/specs/030-knowledgebase/publishing.md "What the dialog shows"): the refusal's numbers
// and the notice's words.

describe('publishLimitOf', () => {
  it('reads a refused publish’s numbers', () => {
    const body = { error: 'publish_limit_reached', limit: 'publicKnowledgebases', used: 1, max: 1 };
    expect(publishLimitOf(new ApiError('publish', 409, 'publish_limit_reached', body))).toEqual({
      used: 1,
      max: 1,
      guest: false,
    });
    expect(
      publishLimitOf(
        new ApiError('publish', 409, 'publish_limit_reached', { ...body, guest: true }),
      ),
    ).toMatchObject({ guest: true });
  });

  it('is null for any other failure, or one with no numbers', () => {
    expect(publishLimitOf(new Error('no'))).toBeNull();
    expect(publishLimitOf(new ApiError('publish', 409, 'address_taken', {}))).toBeNull();
    expect(publishLimitOf(new ApiError('publish', 409, 'publish_limit_reached'))).toBeNull();
    expect(
      publishLimitOf(new ApiError('publish', 409, 'publish_limit_reached', { used: 1 })),
    ).toBeNull();
  });
});

describe('publishLimitSentence', () => {
  it('words Free, which publishes none, with the offer, and without it', () => {
    expect(publishLimitSentence(0, 'pro')).toBe(
      'Publishing to the web comes with Pro. Pro publishes as many as you like.',
    );
    expect(publishLimitSentence(0, 'team')).toBe(
      'Publishing to the web comes with Pro. Pro for Teams publishes as many as you like.',
    );
    expect(publishLimitSentence(0, null)).toBe('Publishing to the web comes with Pro.');
  });

  it('words a counted figure no tier has, with the offer, and without it', () => {
    expect(publishLimitSentence(3, null)).toBe(
      'You have 3 public Knowledgebases, the most it publishes. Unpublish one to publish this.',
    );
    expect(publishLimitSentence(1, 'pro')).toBe(
      'You have 1 public Knowledgebase, the most it publishes. Unpublish one to publish this, or publish as many as you like with Pro.',
    );
  });
});
