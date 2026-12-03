// Landing funnel (docs/specs/019-marketing/landing-funnel.md): the closed vocabulary of calls to action that
// link into the editor, and the helpers every end of the funnel shares. A
// CTA's href carries `via=<Surface>.<Slot>`; the editor's /new page reads it
// back through `ctaSourceFromSearch` and reports `Cta·Opened` / `Cta·Created`
// with it; the ingest accepts a `Cta` type only if `isCtaSource` does; the
// dashboard maps page views onto the same surfaces with `ctaSurfaceOfPath`.
// One table, so a CTA can't be linked with a source the others don't know.

// Which slots each public surface has. A source names a button, never a
// visitor: the only values it can ever take are the ones below.
export const CTA_SOURCES = {
  Home: [
    // The header's Choose Template (/new), retired in November 2026 (Work Tracker 1317) on every surface
    // below too: no header links it now. The slot stays so its stored history still reads on the dashboard.
    'Header',
    // The header's Start Blank, a plain link to the wizard (/new?start=blank), on every surface with a header.
    'HeaderBlank',
    // Retired with the Start Blank menu (October 2026), on every surface below too: the header and the
    // hero's bar now link /new only. The slots stay so their stored history still reads on the dashboard.
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
    // Retired with the hero's old buttons and launch window: nothing links them now, but they stay
    // so a page a browser still has cached reports, and the dashboard labels the rows they left.
    'Hero',
    'HeroDraw',
    'HeroBrainstorm',
    'HeroCanvas',
    'HeroBuild',
    // The intent-led hero (docs/specs/019-marketing/marketing-site.md "Hero"): its search, Start Blank in
    // its bar, its card fan and (from `xl`) its kanban wall. The HeroBlank<Blank> slots are the Start Blank menu's rows the bar held until
    // October 2026, retired with it.
    'HeroSearch',
    'HeroBlank',
    'HeroBlankDraw',
    'HeroBlankWhiteboard',
    'HeroBlankSession',
    'HeroBlankIllustration',
    'HeroBlankPlan',
    'HeroFan',
    // The kanban wall the hero's band becomes from `xl`: one of its template cards.
    'HeroBoard',
    'Gallery',
    // Retired when the gallery's search moved to the hero (October 2026): its no-match blank link.
    'GalleryDraw',
    'Closing',
  ],
  Feature: [
    'Header',
    'HeaderBlank',
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
    'Hero',
    // A card in a category page's "Start from a template" band (docs/specs/019-marketing/marketing-site.md).
    'Templates',
    'Closing',
  ],
  Compare: [
    'Header',
    'HeaderBlank',
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
    'Card',
  ],
  // A template's page (docs/specs/019-marketing/marketing-site.md "Template pages"): its Use this template, in its hero
  // and again in its closing band. Its header has no create link of its own, so the surface has no header slots.
  Template: ['Use', 'Closing'],
  Faq: [
    'Header',
    'HeaderBlank',
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
    'Card',
  ],
  // The Build with AI page (docs/specs/019-marketing/build-with-ai.md): its header only. Its own buttons open
  // a third-party tool or sign-up, never /new, so they are not funnel sources.
  Ai: [
    'Header',
    'HeaderBlank',
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
  ],
  Status: [
    'Header',
    'HeaderBlank',
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
  ],
  Dashboard: [
    'Header',
    'HeaderBlank',
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
  ],
  Help: [
    'Header',
    'HeaderBlank',
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
  ],
  // The Community page (docs/specs/025-community/community.md): its header. Its Share Your Own buttons open
  // Explorer Home, not /new, so they are not funnel sources.
  Community: [
    'Header',
    'HeaderBlank',
    'HeaderDraw',
    'HeaderWhiteboard',
    'HeaderIllustration',
    'HeaderPlan',
    'HeaderSession',
  ],
} as const satisfies Record<string, readonly string[]>;

export type CtaSurface = keyof typeof CTA_SOURCES;
export type CtaSlot<S extends CtaSurface = CtaSurface> = (typeof CTA_SOURCES)[S][number];
export type CtaSource = { [S in CtaSurface]: `${S}.${CtaSlot<S>}` }[CtaSurface];

export const CTA_SURFACES = Object.keys(CTA_SOURCES) as CtaSurface[];

// Every source, in table order (surface by surface, slots as listed).
export const ALL_CTA_SOURCES: readonly CtaSource[] = CTA_SURFACES.flatMap((surface) =>
  CTA_SOURCES[surface].map((slot) => `${surface}.${slot}` as CtaSource),
);

// The query parameter a CTA's href carries its source in.
export const CTA_VIA_PARAM = 'via';

export function isCtaSource(value: unknown): value is CtaSource {
  return typeof value === 'string' && (ALL_CTA_SOURCES as readonly string[]).includes(value);
}

export function ctaSurfaceOf(source: CtaSource): CtaSurface {
  return source.slice(0, source.indexOf('.')) as CtaSurface;
}

export function ctaSlotOf(source: CtaSource): CtaSlot {
  return source.slice(source.indexOf('.') + 1) as CtaSlot;
}

/**
 * A CTA's href: `href` with `via=<source>` added, keeping any query it has
 * (`/new?blank=1` becomes `/new?blank=1&via=Home.HeroDraw`) and any hash.
 */
export function ctaHref(href: string, source: CtaSource): string {
  const hashAt = href.indexOf('#');
  const base = hashAt === -1 ? href : href.slice(0, hashAt);
  const hash = hashAt === -1 ? '' : href.slice(hashAt);
  const joiner = base.includes('?') ? (base.endsWith('?') || base.endsWith('&') ? '' : '&') : '?';
  return `${base}${joiner}${CTA_VIA_PARAM}=${encodeURIComponent(source)}${hash}`;
}

/**
 * The source a /new URL's query names, or null. An unknown value (a stale
 * link after a slot was renamed, or a hand-edited URL) is ignored rather than
 * guessed, so the visit counts as an ordinary /new.
 */
export function ctaSourceFromSearch(search: string): CtaSource | null {
  const via = new URLSearchParams(search).get(CTA_VIA_PARAM);
  return isCtaSource(via) ? via : null;
}

/**
 * Which surface a normalised page-view path (docs/specs/017-telemetry/page-view-telemetry.md) belongs to, or null for
 * a page that isn't a CTA surface (the editor, the Explorer, ...). The
 * dashboard reads the funnel's first step, page views, through this.
 */
export function ctaSurfaceOfPath(path: string): CtaSurface | null {
  if (path === '/') return 'Home';
  const [first] = path.split('/').filter(Boolean);
  switch (first) {
    case 'features':
      return path === '/features' ? null : 'Feature';
    case 'alternatives':
      return 'Compare';
    case 'templates':
      return 'Template';
    case 'faq':
      return 'Faq';
    case 'ai':
      return 'Ai';
    case 'status':
      return 'Status';
    case 'telemetry':
      return 'Dashboard';
    case 'help':
      return 'Help';
    case 'community':
      return 'Community';
    default:
      return null;
  }
}
