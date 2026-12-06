// @vitest-environment jsdom
// subscription.md "The pricing page": Everything Else Is Completely Free, led by every app with no count of items,
// then the free features each with its own drawing.
import { APP_SITES } from '@liveworkspace/sites';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PricingFreeFeatures } from './PricingFreeFeatures';

afterEach(cleanup);

describe('PricingFreeFeatures', () => {
  it('leads with every app and unlimited items, then the illustrated free features', () => {
    const { container } = render(<PricingFreeFeatures />);
    expect(
      screen.getByRole('heading', { name: 'Everything Else Is Completely Free' }),
    ).toBeTruthy();
    expect(container.querySelector('section')!.id).toBe('free');
    const cards = [...container.querySelectorAll('[data-free-feature]')];
    expect(cards[0]!.getAttribute('data-free-feature')).toBe('apps');
    expect(cards[0]!.querySelector('h3')!.textContent).toBe('Every App, Unlimited Items');
    const apps = screen.getByRole('list', { name: 'The apps' }).querySelectorAll('li');
    expect([...apps].map((li) => li.textContent)).toEqual(
      APP_SITES.map((site) => `${site.name}${site.pitch}`),
    );
    expect(cards.slice(1).map((card) => card.querySelector('h3')!.textContent)).toEqual([
      'Work Together Live',
      'Every Template',
      'Import and Export',
      'Works Offline',
      'Google Drive',
      'AI Assistants and Scripts',
    ]);
    // Every feature card wears its drawing.
    for (const card of cards.slice(1))
      expect(card.querySelectorAll('svg').length).toBeGreaterThan(1);
  });
});
