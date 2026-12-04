// What changed when a paid tier ended (subscription.md "You're Back on Free"): a team's pooled figures are each
// member's, so the sentence says so rather than passing one member's figure off as the team's.
import { GARDEN, ME, summary } from '@liveworkspace/subscription-ui/testing';
import { describe, expect, it } from 'vitest';
import { lapsedChanges } from './copy';

const what = (changes: ReturnType<typeof lapsedChanges>, key: string) =>
  changes.find((change) => change.key === key)?.what;

describe('lapsedChanges', () => {
  it('says a team’s pooled limits, Image Storage among them, were a member’s', () => {
    const changes = lapsedChanges(summary(GARDEN, 'free'), 'team');
    expect(what(changes, 'images')).toBe(
      '500 MB again, down from 50 GB a member. Every image stays.',
    );
    expect(what(changes, 'rules')).toContain('down from 250 a member.');
  });

  it('says a person’s Pro figures as they were', () => {
    const changes = lapsedChanges(summary(ME, 'free'), 'pro');
    expect(what(changes, 'images')).toBe('500 MB again, down from 50 GB. Every image stays.');
  });

  // Work Tracker 1582.
  it('says the Trash keeps 7 days from now on, and what is there keeps its date', () => {
    const changes = lapsedChanges(summary(ME, 'free'), 'pro');
    expect(what(changes, 'trash')).toBe(
      'What you delete from now on waits 7 days in the Trash, down from 30 days. Everything already there keeps the date it shows.',
    );
  });

  it('leaves the Trash out when the service sends no Trash limit', () => {
    const old = summary(ME, 'free');
    const limits = { ...old.limits, trashDays: undefined as unknown as number };
    expect(what(lapsedChanges({ ...old, limits }, 'pro'), 'trash')).toBeUndefined();
  });
});
