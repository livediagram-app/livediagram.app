// What the app makes, on Home's hero (liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's hero"): a
// tile per kind of work (WORK_KINDS), each its picture over its name, in its own app's brand colours whatever the
// host's, so every app's set looks alike and All shows each app's in that app's colour. A tile starts its kind
// through the app's New route with its template. Static SVG; nothing is fetched.

import { BRAND_APPS, type BrandStep } from '@liveworkspace/brand';
import type { App } from '@liveworkspace/index-client';
import { APP_ITEMS, workspaceOriginFor } from '@liveworkspace/sites';
import type { CSSProperties } from 'react';
import { siteOf } from '../words';
import { workTiles, type WorkTile } from './work-kinds';
import { Tooltip } from '@liveworkspace/ui';

/** Where a tile starts its kind: the app's New route with the template, or null for no link. */
export type TemplateHref = (app: App, template: string, param?: 'structure') => string | null;

const WORK_KINDS_COPY = { heading: 'What you can make', kits: 'Start a Project' } as const;

/** liveworkspace's Start a Project (010-site/site.md "Start a Project"), from whichever address the Explorer is on. */
export const kitsUrl = (
  host: string = typeof window === 'undefined' ? '' : window.location.host,
): string => `${workspaceOriginFor(host)}/kits`;

const HEADING_ID = 'explorer-home-work-kinds';

// The picture's frame, in SVG units: the paper sits in the box, on a wash of the app's palest tint.
const VIEW = { w: 160, h: 100 } as const;
const BOX = { x: 16, y: 12, w: 128, h: 76 } as const;

// The app's ramp as the tile's own variables; explorer.css `.lw-work-art` maps them onto `--color-brand-*` (and turns
// the picture for dark), so the pictures' `brand` classes draw in this app's colours on any host.
const STEPS: readonly BrandStep[] = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const rampVars = new Map<App, CSSProperties>();
function rampOf(app: App): CSSProperties {
  let vars = rampVars.get(app);
  if (!vars) {
    const ramp = BRAND_APPS[app].ramp;
    vars = Object.fromEntries(STEPS.map((s) => [`--wk-${s}`, ramp[s]])) as CSSProperties;
    rampVars.set(app, vars);
  }
  return vars;
}

/** The app's New route with the template: the host app's on this origin, another app's on that app's own site (as an
 *  editor opens another app's items there). */
export const defaultTemplateHref =
  (host: App): TemplateHref =>
  (app, template, param = undefined) =>
    `${app === host ? '' : siteOf(app).url}${APP_ITEMS[app].newPath}?${param ?? 'template'}=${encodeURIComponent(template)}`;

const TILE =
  'flex h-full min-w-0 flex-col gap-1.5 rounded-xl border border-slate-200 bg-white/90 p-1 pb-2 sm:gap-2 sm:rounded-2xl sm:p-1.5 sm:pb-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)] dark:border-slate-700 dark:bg-slate-800/80';
const LINKED =
  'transition duration-micro hover:border-[color:var(--wk-400)] hover:shadow-[0_0_0_3px_color-mix(in_oklab,var(--wk-300)_30%,transparent),0_14px_28px_-16px_color-mix(in_oklab,var(--wk-600)_55%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--wk-500)] motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none';

function Tile({ tile, all, href }: { tile: WorkTile; all: boolean; href: string | null }) {
  const { app, kind, label } = tile;
  const name = all ? `New ${label} in ${siteOf(app).name}` : `New ${label}`;
  const body = (
    <>
      <svg
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        aria-hidden="true"
        focusable="false"
        className="lw-work-art block h-auto w-full rounded-lg sm:rounded-xl"
      >
        <rect width={VIEW.w} height={VIEW.h} className="fill-brand-50" />
        {kind.draw(BOX)}
      </svg>
      {/* Two lines held on a phone, where a longer name wraps, so every app's tiles stand as tall. All's five are
          narrower there, so its one-word names (Document the longest) set a touch smaller and never break. */}
      <span
        className={`min-h-8 break-words font-semibold leading-4 text-slate-800 sm:min-h-0 sm:px-1 sm:text-[13px] sm:leading-[18px] dark:text-slate-100 ${all ? LABEL_ALL : 'px-0.5 text-xs'}`}
      >
        {label}
      </span>
    </>
  );
  const data = { 'data-work-kind': kind.id, 'data-work-app': app };
  return href ? (
    <Tooltip label={name}>
      <a
        href={href}
        aria-label={name}
        style={rampOf(app)}
        className={`${TILE} ${LINKED}`}
        {...data}
      >
        {body}
      </a>
    </Tooltip>
  ) : (
    <div role="img" aria-label={label} style={rampOf(app)} className={TILE} {...data}>
      {body}
    </div>
  );
}

// The set's grid: an app's four two by two in the hero's right column once the hero is 56rem wide (`@4xl`) and four across below it, a phone
// included; All's six three over three at every width, so every tile keeps one size and spacing and a long name
// ("Knowledgebase") has room on a phone.
// From 100rem the hero's column widens to 44rem: an app's four stand in one row, All's six stay three over three with
// room for "Knowledgebase" whole (six in a row broke it mid-word) (Work Tracker 1568).
const GRID = {
  app: 'grid-cols-4 gap-2 @4xl:grid-cols-2 @[100rem]:grid-cols-4',
  all: 'grid-cols-3 gap-1',
} as const;
// Beside the hero's words (a wide pane, the sidebar beside it) the six tiles are narrow again, so the names set small.
// The column keeps its 21rem however wide the hero runs (the pane's whole width on a wide monitor, Work Tracker 1568),
// so the names stay small there too: at 13px "Knowledgebase" broke mid-word.
const LABEL_ALL =
  'px-0 text-[11px] tracking-[-0.01em] sm:text-[13px] sm:tracking-normal @4xl:px-0 @4xl:text-[11px] @4xl:tracking-[-0.02em]';

/** The hero's set: the app's kinds, or one per app under All (GRID). */
export function WorkKinds({
  app,
  all,
  templateHref,
}: {
  app: App;
  all: boolean;
  templateHref?: TemplateHref;
}) {
  const hrefOf = templateHref ?? defaultTemplateHref(app);
  const tiles = workTiles(app, all);
  return (
    <section aria-labelledby={HEADING_ID} data-work-kinds={all ? 'all' : app}>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2
          id={HEADING_ID}
          className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400"
        >
          {WORK_KINDS_COPY.heading}
        </h2>
        {/* Under All Apps, a whole project across the apps in one press. */}
        {all ? (
          <a
            href={kitsUrl()}
            data-work-kits=""
            className="relative touch-target-y cursor-pointer text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline dark:text-brand-300 dark:hover:text-brand-200"
          >
            {WORK_KINDS_COPY.kits}
          </a>
        ) : null}
      </div>
      <ul className={`grid ${all ? GRID.all : GRID.app} sm:gap-3`}>
        {tiles.map((tile) => (
          <li key={`${tile.app}:${tile.kind.id}`} className="min-w-0">
            <Tile
              tile={tile}
              all={all}
              href={hrefOf(tile.app, tile.kind.template, tile.kind.param)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
