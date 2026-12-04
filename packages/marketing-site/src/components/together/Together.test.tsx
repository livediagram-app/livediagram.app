// @vitest-environment jsdom
import { APP_SITES, type SiteId } from '@liveworkspace/sites';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { togetherFor } from '../../lib/together';
import { Together } from './Together';

// The "Better together" band as each product's landing page and liveworkspace.app draw it.
const render = (app?: SiteId) => {
  const host = document.createElement('div');
  host.innerHTML = renderToStaticMarkup(<Together app={app} />);
  return host;
};

const HANDOFF_SELECTOR = '#together > div > ul > li';

describe('Better together', () => {
  it.each([undefined, ...APP_SITES.map((s) => s.id)])(
    'draws every handoff and suite card on %s',
    (app) => {
      const host = render(app);
      const { handoffs, suite } = togetherFor(app);
      const cards = [...host.querySelectorAll(HANDOFF_SELECTOR)];
      expect(cards).toHaveLength(handoffs.length);
      for (const [i, card] of cards.entries()) {
        expect(card.querySelector('h3')?.textContent).toBe(handoffs[i]!.title);
        // Its drawing, then its route of named chips.
        expect(card.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
        expect(card.querySelector('p span')?.textContent).toMatch(/^(live\w+|Any app|Every app)$/);
      }
      const text = host.textContent ?? '';
      for (const card of suite) expect(text).toContain(card.link.label);
      expect(text).not.toMatch(/See How It Works/i);
      expect(text.includes('See how every app works together')).toBe(Boolean(app));
    },
  );

  it('names the product in its own chips', () => {
    for (const { id, name } of APP_SITES) {
      const chips = [...render(id).querySelectorAll(`${HANDOFF_SELECTOR} p span`)].map(
        (s) => s.textContent,
      );
      expect(chips, id).toContain(name);
    }
  });

  it("draws each product's own work where Send to Plan starts", () => {
    const sendToPlan = (app: SiteId) =>
      render(app).querySelector(HANDOFF_SELECTOR)!.firstElementChild!.textContent;
    expect(sendToPlan('livedocuments.app')).toContain('Comment');
    expect(sendToPlan('livehuddle.app')).toContain('Meeting action');
    expect(sendToPlan('liveknowledge.app')).toContain('Highlighted text');
    expect(sendToPlan('livediagram.app')).not.toContain('Comment');
  });
});
