import { describe, expect, it } from 'vitest';
import { ApiError } from './api/api-error';
import { linkTabFailure } from './link-tab-failure';

describe('linkTabFailure', () => {
  const scope = new ApiError('link tab', 403, 'different_scope');

  it('says a link between two scopes stays in one team', () => {
    expect(linkTabFailure(scope, 'Roadmap', 'Plans', 'canvas')).toBe(
      'Roadmap can only be added to a canvas in the same team as this one.',
    );
    expect(linkTabFailure(scope, null, 'Plans', 'knowledgebase', 'page')).toBe(
      'This page can only be added to a knowledgebase in the same team as this one.',
    );
  });

  it('names both sides for any other failure', () => {
    expect(
      linkTabFailure(new ApiError('link tab', 403, 'forbidden'), 'Roadmap', 'Plans', 'canvas'),
    ).toBe('Could not add Roadmap to Plans.');
    expect(linkTabFailure(new Error('offline'), null, 'that canvas', 'canvas')).toBe(
      'Could not add the tab to that canvas.',
    );
  });
});
