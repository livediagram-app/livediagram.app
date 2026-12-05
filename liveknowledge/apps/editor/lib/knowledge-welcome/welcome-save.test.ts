// The welcome wizard's Finish (docs/specs/030-knowledgebase/welcome-wizard.md "Skip, Back and Finish") and its words:
// nothing changed writes nothing; the settings are one write of only what changed; Offline goes the Review Period's
// own way; the theme goes through the style's door after the write, never after a failure; each change says its
// event.
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_KNOWLEDGE_STYLE } from '@liveknowledge/document';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

import {
  saveWelcomeChoices,
  welcomeSteps,
  type WelcomeChoices,
  type WelcomeDoors,
} from './welcome-save';
import {
  dueAtFrom,
  reviewMeaning,
  reviewTrackShare,
  welcomeSubtitle,
  welcomeTitle,
} from './welcome-words';

const HELD: WelcomeChoices = {
  theme: 'brand',
  level: 'suggest',
  unverifies: false,
  reviewEvery: 90,
};
const STYLE = { ...DEFAULT_KNOWLEDGE_STYLE, theme: 'brand', accent: '#123456' };

function doorsFor(failure?: Error) {
  const doors = {
    setSettings: vi.fn(async (_w: unknown, _d: string, change: object) => {
      if (failure) throw failure;
      return { reviewEvery: 90, ...change };
    }),
    applyPeriod: vi.fn(async () => 90 as const),
    store: { take: vi.fn(() => true) },
    markStale: vi.fn(),
    changeStyle: vi.fn(() => true),
    track: vi.fn(),
  };
  return doors as typeof doors & WelcomeDoors;
}

const target = (offline = false) => ({
  who: { ownerId: 'user_o', shareCode: null },
  documentId: 'kb-1',
  offline,
  pages: () => [],
});

describe('saveWelcomeChoices', () => {
  it('writes nothing when nothing changed', async () => {
    const doors = doorsFor();
    const beforeTheme = vi.fn();
    const changed = await saveWelcomeChoices(target(), STYLE, HELD, HELD, doors, beforeTheme);
    expect(changed).toEqual({ theme: false, period: false, level: false, unverifies: false });
    expect(doors.setSettings).not.toHaveBeenCalled();
    expect(doors.changeStyle).not.toHaveBeenCalled();
    expect(beforeTheme).not.toHaveBeenCalled();
    expect(doors.track).not.toHaveBeenCalled();
  });

  it('saves the period and AI Editing in one write of only what changed, then the theme through its door', async () => {
    const doors = doorsFor();
    const order: string[] = [];
    doors.setSettings.mockImplementation(async (_w, _d, change) => {
      order.push('settings');
      return { reviewEvery: 30, ...change };
    });
    doors.changeStyle.mockImplementation(() => {
      order.push('style');
      return true;
    });
    const chosen = { theme: 'ocean', level: 'any', unverifies: true, reviewEvery: 30 } as const;
    await saveWelcomeChoices(target(), STYLE, HELD, chosen, doors, () => order.push('put back'));
    expect(doors.setSettings).toHaveBeenCalledTimes(1);
    expect(doors.setSettings).toHaveBeenCalledWith({ ownerId: 'user_o', shareCode: null }, 'kb-1', {
      reviewEvery: 30,
      aiEditing: 'any',
      aiEditUnverifies: true,
    });
    expect(doors.store.take).toHaveBeenCalledWith(
      'kb-1',
      expect.objectContaining({ reviewEvery: 30 }),
    );
    expect(doors.markStale).toHaveBeenCalledWith('kb-1');
    // The theme on its own accent: the old one does not follow it.
    expect(doors.changeStyle).toHaveBeenCalledWith({ ...DEFAULT_KNOWLEDGE_STYLE, theme: 'ocean' });
    expect(order).toEqual(['settings', 'put back', 'style']);
    expect(doors.track.mock.calls).toEqual([
      ['UI', 'Used', 'ReviewPeriodChanged'],
      ['UI', 'Changed', 'AiEditingAny'],
      ['UI', 'Toggled', 'AiEditUnverifiesOn'],
      ['Tab', 'Changed', 'Colours'],
    ]);
  });

  it('sends only the level when only the level changed', async () => {
    const doors = doorsFor();
    await saveWelcomeChoices(target(), STYLE, HELD, { ...HELD, level: 'unverified' }, doors);
    expect(doors.setSettings.mock.calls[0]![2]).toEqual({ aiEditing: 'unverified' });
    expect(doors.markStale).not.toHaveBeenCalled();
    expect(doors.track.mock.calls).toEqual([['UI', 'Changed', 'AiEditingUnverified']]);
  });

  it('kept Offline, writes the period the panel’s way and never the settings route', async () => {
    const doors = doorsFor();
    const t = target(true);
    await saveWelcomeChoices(t, STYLE, HELD, { ...HELD, reviewEvery: 'never' }, doors);
    expect(doors.setSettings).not.toHaveBeenCalled();
    expect(doors.applyPeriod).toHaveBeenCalledWith(t, 'never', expect.any(Number));
  });

  it('a failed write throws and changes no theme', async () => {
    const doors = doorsFor(new Error('offline'));
    const beforeTheme = vi.fn();
    await expect(
      saveWelcomeChoices(
        target(),
        STYLE,
        HELD,
        { ...HELD, theme: 'ocean', reviewEvery: 30 },
        doors,
        beforeTheme,
      ),
    ).rejects.toThrow('offline');
    expect(doors.changeStyle).not.toHaveBeenCalled();
    expect(beforeTheme).not.toHaveBeenCalled();
    expect(doors.store.take).not.toHaveBeenCalled();
  });

  it('says nothing of the theme when the style’s door is not bound', async () => {
    const doors = doorsFor();
    doors.changeStyle.mockReturnValue(false);
    await saveWelcomeChoices(target(), STYLE, HELD, { ...HELD, theme: 'ocean' }, doors);
    expect(doors.track).not.toHaveBeenCalled();
  });
});

describe('the steps and words', () => {
  it('has AI Editing only where it may be set', () => {
    expect(welcomeSteps(true)).toEqual(['theme', 'ai', 'review']);
    expect(welcomeSteps(false)).toEqual(['theme', 'review']);
    expect(welcomeSubtitle(3)).toMatch(/^Three quick choices/);
    expect(welcomeSubtitle(2)).toMatch(/^Two quick choices/);
  });

  it('names the knowledgebase once it has a name', () => {
    expect(welcomeTitle('Team Handbook')).toBe('Welcome to Team Handbook');
    expect(welcomeTitle('Untitled Knowledgebase')).toBe('Welcome to Your Knowledgebase');
    expect(welcomeTitle('  ')).toBe('Welcome to Your Knowledgebase');
    expect(welcomeTitle(null)).toBe('Welcome to Your Knowledgebase');
  });

  it('says when a page verified today comes due, and what Never means', () => {
    const now = Date.UTC(2026, 11, 5, 12);
    expect(dueAtFrom(90, now)).toBe(now + 90 * 86_400_000);
    expect(dueAtFrom('never', now)).toBeUndefined();
    expect(reviewMeaning(30, now)).toMatch(
      /^A page verified today comes due for review on .+, and its owner is reminded\.$/,
    );
    expect(reviewMeaning('never', now)).toMatch(/^Pages never come due/);
  });

  it('fills the track by the period, a year all of it, Never none', () => {
    expect(reviewTrackShare(365)).toBe(1);
    expect(reviewTrackShare('never')).toBe(0);
    expect(reviewTrackShare(30)).toBeLessThan(reviewTrackShare(90));
    expect(reviewTrackShare(90)).toBeLessThan(reviewTrackShare(180));
    expect(reviewTrackShare(30)).toBeGreaterThan(0.2);
  });
});
