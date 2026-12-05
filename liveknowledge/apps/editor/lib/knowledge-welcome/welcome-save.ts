// The welcome wizard's Finish (docs/specs/030-knowledgebase/welcome-wizard.md "Skip, Back and Finish"): every choice
// that differs from what is stored, saved in one go through the doors the settings already have. The Review Period
// and AI Editing are one write of the knowledgebase's settings (Offline: the period's own path); the theme is one
// change of the Knowledgebase Style through its door, made only once that write has landed, so a failure leaves
// nothing half-saved. Apart from React, so its rules are tested as plain functions.
import type { AiEditing, ReviewEvery } from '@liveknowledge/knowledge';
import type { KnowledgeStyle } from '@liveknowledge/document';
import { apiSetKnowledgeSettings } from '@/lib/api/knowledge';
import { markSummaryStale } from '@/lib/knowledge-home/home-data';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { applyPeriod, type PeriodTarget } from '@/lib/knowledge-settings/review-period-change';
import { changeKnowledgeStyle } from '@/lib/knowledge-style/style-change';
import { withTheme } from '@/lib/knowledge-style/knowledge-looks';
import { track } from '@/lib/telemetry';
import type { WelcomeStep } from './welcome-words';

/** What the wizard sets: the theme, AI Editing's level and its option, and the Review Period. */
export type WelcomeChoices = {
  theme: string;
  level: AiEditing;
  unverifies: boolean;
  reviewEvery: ReviewEvery;
};

/** The steps a session is shown: AI Editing only where it may be set (an Editor, not kept Offline). */
export function welcomeSteps(aiOffered: boolean): readonly WelcomeStep[] {
  return aiOffered ? ['theme', 'ai', 'review'] : ['theme', 'review'];
}

export type WelcomeDoors = {
  setSettings: typeof apiSetKnowledgeSettings;
  applyPeriod: typeof applyPeriod;
  store: Pick<typeof knowledgeSettingsStore, 'take'>;
  markStale: typeof markSummaryStale;
  changeStyle: typeof changeKnowledgeStyle;
  track: typeof track;
};

export const WELCOME_DOORS: WelcomeDoors = {
  setSettings: apiSetKnowledgeSettings,
  applyPeriod,
  store: knowledgeSettingsStore,
  markStale: markSummaryStale,
  changeStyle: changeKnowledgeStyle,
  track,
};

const LEVEL_EVENT: Record<AiEditing, string> = {
  suggest: 'AiEditingSuggest',
  unverified: 'AiEditingUnverified',
  any: 'AiEditingAny',
};

/** Which settings differ, for the log line and the tests. */
export function welcomeChanges(held: WelcomeChoices, chosen: WelcomeChoices) {
  return {
    theme: chosen.theme !== held.theme,
    period: chosen.reviewEvery !== held.reviewEvery,
    level: chosen.level !== held.level,
    unverifies: chosen.unverifies !== held.unverifies,
  };
}

/**
 * Save what differs. `saved` is the style as stored, so the theme is a change from it: one undo step. `beforeTheme`
 * puts the saved style back on screen (the preview) just before that change, so the preview stays up while the
 * settings are written. Throws the settings write's error, with nothing after it done; answers which settings changed.
 */
export async function saveWelcomeChoices(
  target: PeriodTarget,
  saved: KnowledgeStyle,
  held: WelcomeChoices,
  chosen: WelcomeChoices,
  doors: WelcomeDoors = WELCOME_DOORS,
  beforeTheme: () => void = () => {},
): Promise<ReturnType<typeof welcomeChanges>> {
  const changed = welcomeChanges(held, chosen);
  const { documentId } = target;
  // Each change said before it is stored, as its own door says it, so an opt-out still reaches the wire.
  if (changed.period) doors.track('UI', 'Used', 'ReviewPeriodChanged');
  if (target.offline) {
    // Kept in this browser: AI Editing is never offered here, and the period goes the panel's way.
    if (changed.period) await doors.applyPeriod(target, chosen.reviewEvery, Date.now());
  } else if (changed.period || changed.level || changed.unverifies) {
    if (changed.level) doors.track('UI', 'Changed', LEVEL_EVENT[chosen.level]);
    if (changed.unverifies)
      doors.track(
        'UI',
        'Toggled',
        chosen.unverifies ? 'AiEditUnverifiesOn' : 'AiEditUnverifiesOff',
      );
    const stored = await doors.setSettings(target.who, documentId, {
      ...(changed.period ? { reviewEvery: chosen.reviewEvery } : {}),
      ...(changed.level ? { aiEditing: chosen.level } : {}),
      ...(changed.unverifies ? { aiEditUnverifies: chosen.unverifies } : {}),
    });
    doors.store.take(documentId, stored);
    // Home's numbers for this knowledgebase moved with its period: its next visit reads them again.
    if (changed.period) doors.markStale(documentId);
  }
  if (changed.theme) {
    beforeTheme();
    if (doors.changeStyle(withTheme(saved, chosen.theme))) doors.track('Tab', 'Changed', 'Colours');
  }
  return changed;
}
