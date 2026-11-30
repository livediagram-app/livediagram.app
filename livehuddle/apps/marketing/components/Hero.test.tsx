import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Hero } from './Hero';
import { OFFICE_ART_HREF } from './hero-office/HeroOffice';
import { CAST } from './hero-office/scene';

// docs/specs/019-marketing/marketing-site.md "Hero": the pitch and its two calls to action, no news pill, and under
// them the living office: the editor's own furniture, the team walking and talking, drawn on the server with no script.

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

  it('singles nothing out as New: the whole product is', () => {
    expect(html).not.toMatch(/>New</);
    expect(html).not.toContain('Spaces in real 3D');
  });

  it('stands the office under them: the furniture drawings, the whole team by name, as decoration with no script', () => {
    expect(html).not.toContain('<script');
    expect(html).toMatch(/<div aria-hidden="true" class="hh-stage/);
    for (const layer of ['rugs', 'back', 'front'] as const)
      expect(html).toContain(`href="${OFFICE_ART_HREF(layer)}"`);
    for (const person of CAST) expect(html).toContain(`>${person.name}`);
    expect(html).toContain('Kit · Focusing');
    expect(html).toContain('Morning all! Stand-up?');
    // The motion is written into the page as keyframes, one walk per walker.
    for (const person of CAST.filter((c) => c.kind === 'walk'))
      expect(html).toContain(`@keyframes hh-move-${person.name.toLowerCase()}`);
    // No capture image any more: the hero fetches no photo.
    expect(html).not.toContain('/captures/');
  });

  it('settles the stand-up opener for reduced motion', () => {
    expect(html).toMatch(/<g class="hh-still"><g class="hh-say hh-say-sam-0"/);
  });
});
