// @vitest-environment jsdom
// Whose library a usage list counts (subscription.md "Settings, Subscription", "A team's page in the Explorer").
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SubscriptionProvider } from '../provider';
import { ME, serviceFetch, summary, tokenOf } from '../testing';
import { UsageList, usageScopeLine } from './UsageList';

afterEach(cleanup);

describe('usageScopeLine', () => {
  it('names the personal library, a Free team’s shared library and a subscribed team’s pooled seats', () => {
    expect(usageScopeLine(null)).toBe('Items in your personal library count toward these limits.');
    expect(usageScopeLine({ tier: 'free', seats: 3 })).toBe(
      'Everything in the team’s library counts toward these limits, shared by everyone in it.',
    );
    expect(usageScopeLine({ tier: 'team', seats: 3 }, 'Garden’s')).toBe(
      'Everything in Garden’s library counts toward these limits: each member’s share, pooled across 3 seats.',
    );
    expect(usageScopeLine({ tier: 'team', seats: 1 })).toMatch(/pooled across 1 seat\.$/);
  });
});

describe('UsageList', () => {
  it('stands what it is given before the first group, beside the groups', () => {
    const { fetcher } = serviceFetch();
    const { container } = render(
      <SubscriptionProvider getToken={tokenOf(null)} fetch={fetcher} navigate={() => {}}>
        <UsageList summary={summary(ME, 'free')} before={<p data-before="">Before</p>} />
      </SubscriptionProvider>,
    );
    const list = container.querySelector('[data-usage-list]')!;
    expect(list.firstElementChild?.hasAttribute('data-before')).toBe(true);
    expect(list.children[1]?.tagName).toBe('SECTION');
  });
});
