// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatPrice, LIMIT_ROWS, PRICES, TEAM_SEATS_MIN } from '@liveworkspace/subscription';
import {
  formatDay,
  preloadUpgradeDialog,
  SubscriptionProvider,
} from '@liveworkspace/subscription-ui';
import {
  meResponse,
  serviceFetch,
  setProForTests,
  summary,
  team,
  tokenOf,
  type Service,
} from '@liveworkspace/subscription-ui/testing';
import type { AccountKnown } from '@liveworkspace/subscription-ui';
import sitemap from '@/app/sitemap';
import PricingRoute from '@/app/pricing/page';
import CheckoutRoute from '@/app/subscription/checkout/page';
import BillingRoute from '@/app/subscription/billing/page';
import { Footer } from '../Footer';
import { Header } from '../Header';
import { PricingComparison } from './PricingComparison';
import { teamChoiceLine } from './PricingTeamDialog';
import { PricingTiers, standingSentence } from './PricingTiers';

// The pricing page (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page", "The flag").

vi.mock('@/components/AccountControl', () => ({ AccountControl: () => null }));
// New Team's dialog, standing in for the Explorer's: Create makes the team the test names.
const madeTeam = vi.hoisted(() => ({ id: 'team_new', name: 'New Crew' }));
vi.mock('./PricingNewTeam', () => ({
  // As the real one: made, it tells the page, then closes.
  default: ({
    onMade,
    onClose,
  }: {
    onMade: (team: { id: string; name: string }) => Promise<void>;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label="New Team">
      <button type="button" onClick={() => void onMade(madeTeam).then(onClose)}>
        Create Team
      </button>
      <button type="button" onClick={onClose}>
        Cancel New Team
      </button>
    </div>
  ),
}));
// The person's own AI key, as Settings › AI keeps it: none unless a test sets one.
const aiKey = vi.hoisted(() => ({ answer: { ok: true, data: { key: null } } as unknown }));
vi.mock('@/lib/account-api', () => ({ accountApi: vi.fn(async () => aiKey.answer) }));

beforeAll(async () => {
  await preloadUpgradeDialog();
}, 60_000);
beforeEach(() => setProForTests(true));
afterEach(() => {
  cleanup();
  setProForTests(null);
});

function pricing(service: Service, account: AccountKnown) {
  const { fetcher, calls } = serviceFetch(service);
  const navigate = vi.fn();
  render(
    <SubscriptionProvider
      getToken={tokenOf(account === 'in' ? 'tok' : null)}
      fetch={fetcher}
      navigate={navigate}
      account={account}
    >
      <PricingTiers account={account} />
      <PricingComparison account={account} />
    </SubscriptionProvider>,
  );
  const card = (tier: string) =>
    document.querySelector(`section[aria-labelledby="tier-${tier}"]`) as HTMLElement;
  return { calls, navigate, card };
}

const gbp = (amount: number) => formatPrice(amount, 'GBP');

// Waits here poll a cheap lookup (a selector, a card's text), never a role query over the page: the page is about
// 1,600 nodes, a role query over it costs around 100 ms on a busy machine against the wait's 50 ms poll, and polls
// run back to back leave the render they wait for no time. The role is asserted once the wait is over.

/** The comparison table, found by selector for use inside a wait. */
const comparison = () => document.querySelector('[role="table"]') as HTMLElement;

/** The page's alert, once it is shown. */
async function shownAlert(): Promise<HTMLElement> {
  await waitFor(() => expect(document.querySelector('[role="alert"]')).not.toBeNull());
  return screen.getByRole('alert');
}

describe('with Pro off', () => {
  beforeEach(() => setProForTests(false));

  it('the pricing, checkout and billing pages are not found', () => {
    for (const Route of [PricingRoute, CheckoutRoute, BillingRoute]) {
      expect(() => Route()).toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
    }
  });

  it('there is no Pricing link in the header, the footer or the sitemap', () => {
    expect(renderToStaticMarkup(<Header account={false} />)).not.toContain('Pricing');
    expect(renderToStaticMarkup(<Footer />)).not.toContain('Pricing');
    expect(sitemap().map((entry) => entry.url)).not.toContain(
      'https://www.liveworkspace.app/pricing',
    );
  });
});

describe('with Pro on', () => {
  it('the three pages are there, and Pricing is in the header, the footer and the sitemap', () => {
    for (const Route of [PricingRoute, CheckoutRoute, BillingRoute]) {
      expect(() => Route()).not.toThrow();
    }
    // In the header Pricing is a row of the Product menu (site.md "The header"; its rows: HeaderMenus.test.tsx).
    expect(renderToStaticMarkup(<Header account={false} />)).toContain(
      'data-header-menu="Product"',
    );
    expect(renderToStaticMarkup(<Footer />)).toMatch(/<a href="\/pricing"[^>]*>Pricing<\/a>/);
    expect(sitemap().map((entry) => entry.url)).toContain('https://www.liveworkspace.app/pricing');
  });
});

describe('the pricing page, signed out', () => {
  it('shows the three tiers with the service’s prices, and asks for nothing but the prices', async () => {
    const { calls, card } = pricing({}, 'out');
    await waitFor(() => expect(card('pro').textContent).toContain(gbp(PRICES.GBP.pro)));
    expect(card('free').textContent).toContain(`${gbp(0)}always`);
    expect(card('pro').textContent).toContain(`${gbp(PRICES.GBP.pro)}a month`);
    expect(card('team').textContent).toContain(
      `${gbp(PRICES.GBP.team)}a member a month, ${TEAM_SEATS_MIN} or more`,
    );
    expect(
      within(card('pro')).getByRole('heading', { name: 'Pro (for Individuals)' }),
    ).toBeTruthy();
    expect(within(card('team')).getByRole('heading', { name: 'Pro (for Teams)' })).toBeTruthy();
    // Both Pro cards carry the Pro badge; Free's does not.
    expect(within(card('pro')).getByRole('img', { name: 'Pro' })).toBeTruthy();
    expect(within(card('team')).getByRole('img', { name: 'Pro' })).toBeTruthy();
    expect(within(card('free')).queryByRole('img', { name: 'Pro' })).toBeNull();
    expect(calls).toEqual([{ path: '/prices', method: 'GET', auth: null, body: null }]);
  });

  it('every button goes to sign in or sign up and comes back to /pricing', async () => {
    const { card } = pricing({}, 'out');
    const back = encodeURIComponent('/pricing');
    expect(
      within(card('pro')).getByRole('link', { name: 'Get Pro' }).getAttribute('href'),
    ).toContain(`/sign-in?`);
    expect(
      within(card('pro')).getByRole('link', { name: 'Get Pro' }).getAttribute('href'),
    ).toContain(back);
    expect(
      within(card('team')).getByRole('link', { name: 'Get Pro for Teams' }).getAttribute('href'),
    ).toContain(back);
    expect(
      within(card('free')).getByRole('link', { name: 'Start Free' }).getAttribute('href'),
    ).toContain('/sign-up?');
  });

  it('the comparison has every compared row and no usage column, with the way to see your own', () => {
    pricing({}, 'out');
    const table = screen.getByRole('table', { name: 'What each tier allows' });
    expect(table.querySelectorAll('[data-limit-row]')).toHaveLength(
      LIMIT_ROWS.filter((row) => row.compared !== false).length,
    );
    // Largest Image is the same on every tier, so it is not compared (owner, 2026-11-23).
    expect(table.querySelector('[data-limit-row="imageMaxBytes"]')).toBeNull();
    expect(within(table).queryByRole('columnheader', { name: 'Your Usage Now' })).toBeNull();
    const link = screen.getByRole('link', { name: 'Sign In to See Your Own Usage' });
    expect(link.getAttribute('href')).toContain(encodeURIComponent('/pricing'));
  });
});

describe('the pricing page, signed in', () => {
  const byoCell = (table: HTMLElement) =>
    within(table.querySelector('[data-limit-row="ownAiKey"]') as HTMLElement).getAllByRole(
      'cell',
    )[0]!.textContent;

  it('says whether your own AI key is set in the Bring Your Own AI row', async () => {
    aiKey.answer = {
      ok: true,
      data: { key: { provider: 'anthropic', model: 'm', hint: 'x', setAt: 1 } },
    };
    pricing({}, 'in');
    const table = screen.getByRole('table', { name: 'What each tier allows' });
    await waitFor(() => expect(byoCell(table)).toBe('Configured'));
    cleanup();
    aiKey.answer = { ok: true, data: { key: null } };
    pricing({}, 'in');
    await waitFor(() => expect(byoCell(comparison())).toBe('Not Configured'));
    cleanup();
    // The account API could not say: the cell stays quiet rather than guess.
    aiKey.answer = { ok: false, status: 503, error: 'unavailable' };
    pricing({}, 'in');
    await waitFor(() => expect(byoCell(comparison())).toBe('Not applicable'));
    expect(screen.getByRole('table', { name: 'What each tier allows' })).toBe(comparison());
    aiKey.answer = { ok: true, data: { key: null } };
  });

  it('marks your tier, shows your usage, and Get Pro starts the checkout', async () => {
    const { calls, navigate, card } = pricing(
      { checkoutUrl: '/subscription/checkout?session=c1' },
      'in',
    );
    await waitFor(() => expect(within(card('free')).getByText('Your Tier')).toBeTruthy());
    expect(screen.getByText('Comparing your personal usage')).toBeTruthy();
    const table = screen.getByRole('table', { name: 'What each tier allows' });
    expect(within(table).getByRole('columnheader', { name: 'Your Usage Now' })).toBeTruthy();
    expect(
      within(
        table.querySelector('[data-limit-row="automationRunsPerMonth"]') as HTMLElement,
      ).getAllByRole('cell')[0]!.textContent,
    ).toBe('205 of 500 this month');
    expect(
      within(card('free')).getByRole('link', { name: 'Compare the Limits' }).getAttribute('href'),
    ).toBe('#compare');
    fireEvent.click(within(card('pro')).getByRole('button', { name: 'Get Pro' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(navigate.mock.calls[0]![0]).toContain('/subscription/checkout?session=c1');
    expect(calls.find((call) => call.path === '/checkout')!.body).toMatchObject({
      owner: 'p:user_ada',
    });
  });

  // Choose a Team, once open (a cheap selector to wait on; its role asserted after).
  const chooser = async () => {
    await waitFor(() => expect(document.querySelector('[data-team-choices]')).not.toBeNull());
    return screen.getByRole('dialog', { name: 'Choose a Team' });
  };
  const choice = (teamId: string) =>
    document.querySelector(`[data-team-choice="${teamId}"]`) as HTMLElement;

  it('Pro for Teams’ card holds one button, which opens Choose a Team and starts the chosen team’s checkout', async () => {
    const { calls, navigate, card } = pricing(
      {
        me: meResponse({
          teams: [team('t:team_garden', 'Garden Club', 'admin', 'free', { members: 1 })],
        }),
      },
      'in',
    );
    const button = within(card('team')).getByRole('button', { name: 'Get Pro for Teams' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    // Nothing of the person's teams in the card itself (Work Tracker 1555).
    expect(within(card('team')).queryByLabelText('Team')).toBeNull();
    expect(within(card('team')).queryByRole('combobox')).toBeNull();
    expect(within(card('team')).queryByRole('button', { name: /Create a/ })).toBeNull();
    expect(within(card('team')).getAllByRole('button')).toHaveLength(1);
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    // Its code is fetched as the pointer or focus reaches the button, so the modal opens at once.
    fireEvent.pointerEnter(button);
    fireEvent.focus(button);

    fireEvent.click(button);
    const dialog = await chooser();
    expect(within(dialog).getByRole('heading', { name: 'Choose a Team' })).toBeTruthy();
    const garden = within(choice('team_garden')).getByRole<HTMLInputElement>('radio');
    expect(garden.checked).toBe(true);
    expect(choice('team_garden').textContent).toContain(
      `1 member, so ${TEAM_SEATS_MIN} seats, ${gbp(PRICES.GBP.team * TEAM_SEATS_MIN)} a month`,
    );
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Get Pro for Teams' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/checkout')!.body).toMatchObject({
      owner: 't:team_garden',
    });
  });

  it('Choose a Team picks among several teams, manages a subscribed one, and asks an admin as a member', async () => {
    const { calls, navigate, card } = pricing(
      {
        me: meResponse({
          teams: [
            team('t:team_garden', 'Garden Club', 'member'),
            team('t:team_choir', 'Choir', 'admin', 'team'),
          ],
        }),
      },
      'in',
    );
    const open = async () => {
      const button = within(card('team')).getByRole('button', { name: 'Get Pro for Teams' });
      await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
      fireEvent.click(button);
      return chooser();
    };
    let dialog = await open();
    // No team of theirs is Free and theirs to run: it starts on the one they run.
    expect(within(choice('team_choir')).getByRole<HTMLInputElement>('radio').checked).toBe(true);
    expect(choice('team_choir').textContent).toContain('Has Pro for Teams');
    expect(
      within(choice('team_choir')).getByRole('img', { name: 'Choir Has Pro for Teams' }),
    ).toBeTruthy();
    expect(choice('team_garden').textContent).toContain('Only an admin can subscribe');
    fireEvent.click(within(choice('team_garden')).getByRole('radio'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ask an Admin' }));
    // Choose a Team gives way to Ask an Admin.
    await waitFor(() => expect(document.querySelector('[data-team-choices]')).toBeNull());
    expect(await screen.findByRole('dialog', { name: 'Ask an Admin About Pro' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    dialog = await open();
    // It opens on the team last chosen.
    expect(within(choice('team_garden')).getByRole<HTMLInputElement>('radio').checked).toBe(true);
    fireEvent.click(within(choice('team_choir')).getByRole('radio'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Manage Billing' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/portal')!.body).toMatchObject({
      owner: 't:team_choir',
    });
  });

  it('a team’s line before the prices are known names its members alone', () => {
    expect(teamChoiceLine(team('t:team_garden', 'Garden Club', 'admin'), null)).toBe('6 members');
    expect(
      teamChoiceLine(team('t:team_garden', 'Garden Club', 'member', 'free', { members: 1 }), null),
    ).toBe('1 member. Only an admin can subscribe');
  });

  it('Choose a Team says why nothing can be pressed for a subscribed team’s member, and Cancel closes it', async () => {
    const { card } = pricing(
      { me: meResponse({ teams: [team('t:team_choir', 'Choir', 'member', 'team')] }) },
      'in',
    );
    const button = within(card('team')).getByRole('button', { name: 'Get Pro for Teams' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    const dialog = await chooser();
    const go = within(dialog)
      .getAllByRole('button', { name: 'Get Pro for Teams' })
      .find((b) => dialog.contains(b))!;
    expect(go.hasAttribute('disabled')).toBe(true);
    expect(dialog.querySelector('[data-team-action]')?.textContent).toBe(
      'Choir already has Pro for Teams.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(document.querySelector('[data-team-choices]')).toBeNull());
  });

  it('Choose a Team shows a checkout that would not open, in the modal', async () => {
    const { card } = pricing(
      {
        me: meResponse({ teams: [team('t:team_garden', 'Garden Club', 'admin')] }),
        refuse: { status: 500, error: 'checkout_failed' },
      },
      'in',
    );
    const button = within(card('team')).getByRole('button', { name: 'Get Pro for Teams' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    const dialog = await chooser();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Get Pro for Teams' }));
    await waitFor(() => expect(dialog.querySelector('[role="alert"]')).not.toBeNull());
    // Free to try again, or to pick another.
    expect(
      within(dialog).getByRole('button', { name: 'Get Pro for Teams' }).hasAttribute('disabled'),
    ).toBe(false);
  });

  it('Choose a Team with no team yet makes one with New Team, then comes back with it chosen for its checkout', async () => {
    const service: Service = { me: meResponse() };
    const { calls, navigate, card } = pricing(service, 'in');
    const button = within(card('team')).getByRole('button', { name: 'Get Pro for Teams' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    await waitFor(() =>
      expect(document.querySelector('[data-team-choices="none"]')).not.toBeNull(),
    );
    let dialog = screen.getByRole('dialog', { name: 'Choose a Team' });
    expect(within(dialog).getByText('No Teams Yet')).toBeTruthy();
    // Cancelled, New Team gives Choose a Team back.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create a Team' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel New Team' }));
    await waitFor(() =>
      expect(document.querySelector('[data-team-choices="none"]')).not.toBeNull(),
    );
    dialog = screen.getByRole('dialog', { name: 'Choose a Team' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create a Team' }));
    // The team made: the service now lists it, and Choose a Team comes back with it chosen.
    service.me = meResponse({
      teams: [
        team('t:team_other', 'Other', 'admin', 'free', { members: 2 }),
        team('t:team_new', 'New Crew', 'admin', 'free', { members: 1 }),
      ],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Create Team' }));
    await waitFor(() => expect(choice('team_new')).not.toBeNull());
    expect(within(choice('team_new')).getByRole<HTMLInputElement>('radio').checked).toBe(true);
    dialog = screen.getByRole('dialog', { name: 'Choose a Team' });
    expect(within(dialog).getByRole('button', { name: 'Create a New Team' })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Get Pro for Teams' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.find((call) => call.path === '/checkout')!.body).toMatchObject({
      owner: 't:team_new',
    });
  });

  it('a subscriber: Pro is their tier, and its button manages billing', async () => {
    const { calls, navigate, card } = pricing(
      { me: meResponse({ personal: summary('p:user_ada', 'pro') }) },
      'in',
    );
    await waitFor(() => expect(within(card('pro')).getByText('Your Tier')).toBeTruthy());
    expect(within(card('free')).queryByText('Your Tier')).toBeNull();
    fireEvent.click(within(card('pro')).getByRole('button', { name: 'Manage Billing' }));
    await waitFor(() => expect(navigate).toHaveBeenCalled());
    expect(calls.some((call) => call.path === '/portal')).toBe(true);
  });

  it('a subscriber is told where their subscription stands, in the line under the cards', async () => {
    const day = Date.UTC(2026, 11, 20);
    const line = () => document.querySelector('[data-standing]');
    // A visitor's line, which a subscriber's replaces in place: the page does not move.
    pricing({}, 'out');
    expect(line()).toBeNull();
    expect(screen.getByText(/Monthly, with no yearly commitment/)).toBeTruthy();
    cleanup();

    expect(standingSentence(summary('p:user_ada', 'pro', { periodEnd: day }))).toBe(
      `Your Pro renews on ${formatDay(day)}. Cancel any time in Manage Billing.`,
    );
    expect(
      standingSentence(summary('p:user_ada', 'pro', { state: 'cancelling', periodEnd: day })),
    ).toBe(`Your Pro ends on ${formatDay(day)}. Keep it in Manage Billing.`);
    expect(standingSentence(summary('p:user_ada', 'pro', { periodEnd: null }))).toBeNull();
    expect(standingSentence(summary('p:user_ada', 'free'))).toBeNull();
    expect(
      standingSentence(summary('p:user_ada', 'pro', { state: 'ended', periodEnd: day })),
    ).toBeNull();

    pricing(
      {
        me: meResponse({
          personal: summary('p:user_ada', 'pro', { state: 'past_due', graceEnds: day }),
        }),
      },
      'in',
    );
    await waitFor(() => expect(line()).not.toBeNull());
    expect(line()!.getAttribute('data-standing')).toBe('past_due');
    expect(line()!.textContent).toBe(
      `Your Pro payment failed. It stays on until ${formatDay(day)}: update your payment in Manage Billing.`,
    );
    expect(line()!.className).toContain('text-amber-800');
    expect(screen.queryByText(/Monthly, with no yearly commitment/)).toBeNull();
  });

  it('before the page knows who is here it is the signed-out page, with no usage column to drop again', () => {
    const { calls, card } = pricing({}, 'checking');
    expect(within(card('pro')).getByRole('link', { name: 'Get Pro' })).toBeTruthy();
    expect(within(card('free')).getByRole('link', { name: 'Start Free' })).toBeTruthy();
    expect(
      within(screen.getByRole('table')).queryByRole('columnheader', { name: 'Your Usage Now' }),
    ).toBeNull();
    expect(calls).toEqual([]);
  });

  it('a subscription that cannot be read says so, with the way to try again', async () => {
    const service: Service = { down: true };
    const { calls, card } = pricing(service, 'in');
    const alert = await shownAlert();
    expect(alert.textContent).toContain('Couldn’t load your subscription');
    expect(
      within(card('pro')).getByRole<HTMLButtonElement>('button', { name: 'Get Pro' }).disabled,
    ).toBe(true);
    service.down = false;
    fireEvent.click(within(alert).getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(within(card('free')).getByText('Your Tier')).toBeTruthy());
    expect(calls.filter((call) => call.path === '/me')).toHaveLength(2);
  });

  it('a refused checkout says why under the tiers', async () => {
    const { card, navigate } = pricing(
      { refuse: { status: 409, error: 'already_subscribed' } },
      'in',
    );
    const button = within(card('pro')).getByRole('button', { name: 'Get Pro' });
    await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
    fireEvent.click(button);
    expect((await shownAlert()).textContent).toContain('This is already subscribed.');
    expect(navigate).not.toHaveBeenCalled();
  });
});
