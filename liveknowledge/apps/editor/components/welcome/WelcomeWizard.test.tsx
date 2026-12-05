// @vitest-environment jsdom

// The welcome wizard (docs/specs/030-knowledgebase/welcome-wizard.md): its steps in order (two when kept Offline),
// Next, Back and the steps' row, a theme previewed at once, Skip keeping every default and ending the offer, Finish
// saving each setting in one go, and a failed save said in the wizard with the choices kept.
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_KNOWLEDGE_STYLE } from '@liveknowledge/document';
import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

import { track } from '@/lib/telemetry';
import { knowledgeSettingsStore } from '@/lib/knowledge-settings/knowledge-settings-store';
import { knowledgeStyleStore } from '@/lib/knowledge-style/knowledge-style-store';
import { offerWelcome, welcomeOffered } from '@/lib/knowledge-welcome/welcome-offer';
import type { WelcomeDoors } from '@/lib/knowledge-welcome/welcome-save';
import type { WelcomeSession } from './useWelcomeDraft';
import { WelcomeWizard } from './WelcomeWizard';

const DOC = 'kb-welcome';

function doorsFor(failure?: Error) {
  return {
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
}

function open({ aiOffered = true, failure }: { aiOffered?: boolean; failure?: Error } = {}) {
  const session: WelcomeSession = {
    documentId: DOC,
    name: 'Team Handbook',
    who: { ownerId: 'user_o', shareCode: null },
    offline: !aiOffered,
    aiOffered,
    pages: () => [],
  };
  const doors = doorsFor(failure);
  render(<WelcomeWizard session={session} doors={doors as unknown as WelcomeDoors} />);
  return { doors, dialog: screen.getByRole('dialog', { name: 'Welcome to Team Handbook' }) };
}

const button = (name: string) => screen.getByRole('button', { name });
const heading = (name: string) => screen.findByRole('heading', { level: 3, name });

beforeEach(() => offerWelcome(DOC));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  knowledgeStyleStore.set(DOC, DEFAULT_KNOWLEDGE_STYLE);
  knowledgeSettingsStore.take(DOC, { reviewEvery: 90 });
  vi.clearAllMocks();
});

describe('the welcome wizard', () => {
  it('walks Theme, AI Editing and Review Period with Next and Back, each step’s default chosen', async () => {
    open();
    const steps = screen.getByRole('list', { name: 'Steps' });
    expect(
      within(steps)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['1Theme', '2AI Editing', '3Review Period']);
    expect(within(steps).getByRole('button', { name: /Theme/ }).getAttribute('aria-current')).toBe(
      'step',
    );
    expect(screen.getByText(/^Three quick choices/)).toBeTruthy();
    await heading('Choose a Theme');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Lime' }).checked).toBe(true);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();

    fireEvent.click(button('Next'));
    const ai = await heading('How Far May AI Go?');
    // The step's heading takes the focus as it arrives.
    await waitFor(() => expect(document.activeElement).toBe(ai));
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: 'Suggest Edits Only' }).checked,
    ).toBe(true);
    expect(within(steps).getByRole('button', { name: /Theme, done/ })).toBeTruthy();

    fireEvent.click(button('Next'));
    await heading('How Often Should Pages Be Reviewed?');
    expect(screen.getByRole('radio', { name: 'Every 90 Days' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
    expect(button('Finish')).toBeTruthy();

    fireEvent.click(button('Back'));
    await heading('How Far May AI Go?');
    // The steps' row goes straight to any step.
    fireEvent.click(within(steps).getByRole('button', { name: /Review Period/ }));
    await heading('How Often Should Pages Be Reviewed?');
  });

  it('kept Offline, has two steps and no AI Editing', async () => {
    open({ aiOffered: false });
    expect(within(screen.getByRole('list', { name: 'Steps' })).getAllByRole('button')).toHaveLength(
      2,
    );
    expect(screen.getByText(/^Two quick choices/)).toBeTruthy();
    fireEvent.click(button('Next'));
    await heading('How Often Should Pages Be Reviewed?');
  });

  it('previews a theme at once, and Skip puts it back, saves nothing and ends the offer', async () => {
    const { doors } = open();
    fireEvent.click(screen.getByRole('radio', { name: 'Ocean' }));
    expect(knowledgeStyleStore.styleOf(DOC).theme).toBe('ocean');
    expect((await screen.findByRole<HTMLInputElement>('radio', { name: 'Ocean' })).checked).toBe(
      true,
    );

    fireEvent.click(button('Skip'));
    expect(knowledgeStyleStore.styleOf(DOC).theme).toBe('brand');
    expect(welcomeOffered(DOC)).toBe(false);
    expect(doors.setSettings).not.toHaveBeenCalled();
    expect(doors.changeStyle).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('UI', 'Used', 'KnowledgeWelcomeSkipped');
  });

  it('Finish saves every choice in one go and ends the offer', async () => {
    const { doors } = open();
    fireEvent.click(screen.getByRole('radio', { name: 'Ocean' }));
    fireEvent.click(button('Next'));
    await heading('How Far May AI Go?');
    fireEvent.click(screen.getByRole('radio', { name: 'Edit Unverified Pages' }));
    fireEvent.click(button('Next'));
    await heading('How Often Should Pages Be Reviewed?');
    fireEvent.click(screen.getByRole('radio', { name: 'Every 30 Days' }));
    expect((await screen.findByText(/comes due for review on/)).getAttribute('aria-live')).toBe(
      'polite',
    );

    fireEvent.click(button('Finish'));
    await waitFor(() => expect(welcomeOffered(DOC)).toBe(false));
    expect(doors.setSettings).toHaveBeenCalledTimes(1);
    expect(doors.setSettings.mock.calls[0]![2]).toEqual({
      reviewEvery: 30,
      aiEditing: 'unverified',
    });
    expect(doors.changeStyle).toHaveBeenCalledWith(expect.objectContaining({ theme: 'ocean' }));
    expect(track).toHaveBeenCalledWith('UI', 'Used', 'KnowledgeWelcomeFinished');
  });

  it('a failed save says so in the wizard, keeps the choices and the offer', async () => {
    const { doors } = open({ failure: new ApiError('set knowledge settings', 500, 'boom') });
    fireEvent.click(screen.getByRole('radio', { name: 'Ocean' }));
    fireEvent.click(button('Next'));
    await heading('How Far May AI Go?');
    fireEvent.click(button('Next'));
    await heading('How Often Should Pages Be Reviewed?');
    fireEvent.click(screen.getByRole('radio', { name: 'Never' }));
    expect(await screen.findByText(/^Pages never come due/)).toBeTruthy();
    fireEvent.click(button('Finish'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not be saved/);
    expect(welcomeOffered(DOC)).toBe(true);
    expect(doors.changeStyle).not.toHaveBeenCalled();
    // The theme is still previewed, the choice kept.
    expect(knowledgeStyleStore.styleOf(DOC).theme).toBe('ocean');
    expect(screen.getByRole('radio', { name: 'Never' }).getAttribute('aria-checked')).toBe('true');
  });

  it('a refusal says only an Editor can change these', async () => {
    open({ failure: new ApiError('set knowledge settings', 403, 'forbidden') });
    fireEvent.click(button('Next'));
    await heading('How Far May AI Go?');
    fireEvent.click(screen.getByRole('radio', { name: 'Edit Any Page' }));
    fireEvent.click(button('Next'));
    await heading('How Often Should Pages Be Reviewed?');
    fireEvent.click(button('Finish'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/Only an Editor/);
  });
});
