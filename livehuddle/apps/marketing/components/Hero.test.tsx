import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { featureHref } from '@liveworkspace/marketing-site/lib/feature-anchor';
import { Hero } from './Hero';

// docs/specs/019-marketing/marketing-site.md "Hero": the pitch and its two calls to action, the news that Spaces are
// real 3D, and under them a real capture of the Space, drawn on the server with no script.

const html = renderToStaticMarkup(<Hero />);

describe('the hero', () => {
  it('pitches meeting in a Space under its two promise badges', () => {
    expect(html).toContain('>Meet your team in a Space</h1>');
    expect(html).toMatch(/aria-label="Our promises"/);
    expect(html).toContain('Free and open source');
    expect(html).toContain('No sign-up to start');
    expect(html).toContain('in 3D');
  });

  it('opens a Space from its own funnel slot, and browses the templates under it', () => {
    expect(html).toMatch(/href="\/new\?via=Home\.Hero"[^>]*>(?:<span[^>]*>)?Open a Space/);
    expect(html).toMatch(/href="\/#templates"[^>]*>Browse Templates/);
  });

  it('says the news and links it to the 3D card', () => {
    const href = featureHref('spaces', 'See the Space in 3D').replaceAll('&', '&amp;');
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain('Spaces in real 3D');
  });

  it('shows a real capture of the Space, ships no script, and fetches only the appearance in use', () => {
    expect(html).not.toContain('<script');
    const imgs = [...html.matchAll(/<img [^>]*>/g)].map((m) => m[0]);
    expect(imgs).toHaveLength(2);
    expect(imgs[0]).toContain('src="/captures/hero-light.webp"');
    // A phone takes the 800, a 1x desktop the 1200, a 2x desktop the full 1600.
    expect(imgs[0]).toContain(
      'srcSet="/captures/hero-light-800.webp 800w, /captures/hero-light-1200.webp 1200w, /captures/hero-light.webp 1600w"',
    );
    expect(imgs[1]).toContain('/captures/hero-dark-1200.webp 1200w');
    expect(imgs[1]).toContain('src="/captures/hero-dark.webp"');
    for (const img of imgs) {
      expect(img).toContain('loading="lazy"');
      expect(img).toContain('fetchPriority="high"');
      expect(img).toContain('width="1600" height="1000"');
      expect(img).toMatch(/alt="The Team Pod in livehuddle, in 3D[^"]+"/);
    }
  });
});
