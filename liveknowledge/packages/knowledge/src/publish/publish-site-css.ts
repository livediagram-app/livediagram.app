// The look of a public site (docs/specs/030-knowledgebase/publishing.md "The public site"): the knowledgebase's Style
// (page-surface.md "Knowledgebase Style") as one small inline stylesheet. The accent is held to 4.5:1 on the page in
// both appearances, the fonts come from the shared catalogue with a system fallback, and the reader's appearance
// picks light or dark. No script: the phone's Pages button is a checkbox and its label, its drawer and scrim follow
// the checkbox (blueprint P39).
import {
  FONTS,
  knowledgeThemeAccent,
  legibleOn,
  type KnowledgeStyle,
} from '@liveknowledge/document';

const PAPER = '#ffffff';
const PAPER_DARK = '#0f172a';
const AA = 4.5;
// A page's cover band, as the editor draws it (page-surface.md "The cover": 220 px, 140 px on a phone).
export const COVER_BAND_PX = 220;
export const COVER_BAND_PHONE_PX = 140;

/** The Style as the site draws it: resolved colours and font stacks. */
export type SiteLook = {
  accent: string;
  accentDark: string;
  headingFont: string;
  bodyFont: string;
  /** The Google Fonts stylesheet for both faces. */
  fontsHref: string;
  textPx: number;
  lineHeight: number;
  ruled: boolean;
};

const TEXT_PX = { small: 15, medium: 17, large: 19 } as const;
const LINE_HEIGHT = { compact: 1.5, comfortable: 1.65, relaxed: 1.85 } as const;

/** The knowledgebase's Style, resolved for the site. */
export function siteLook(style: KnowledgeStyle): SiteLook {
  const accent = style.accent ?? knowledgeThemeAccent(style.theme);
  // The style's fonts are catalogue ids (parseKnowledgeStyle); one the catalogue lost reads as its first.
  const fontOf = (id: string) => FONTS.find((f) => f.id === id) ?? FONTS[0]!;
  const heading = fontOf(style.headingFont);
  const body = fontOf(style.bodyFont);
  const families = [...new Set([heading.google, body.google])];
  return {
    accent: legibleOn(accent, PAPER, AA),
    accentDark: legibleOn(accent, PAPER_DARK, AA),
    headingFont: heading.stack,
    bodyFont: body.stack,
    fontsHref: `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&')}&display=swap`,
    textPx: TEXT_PX[style.textSize],
    lineHeight: LINE_HEIGHT[style.lineSpacing],
    ruled: style.headingStyle === 'ruled',
  };
}

// The sidebar's width and its head's height from 960 px wide (blueprint "Presentation and UX").
export const SIDE_PX = 272;
const HEAD_PX = 104;
const EMOJI_FONT = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";

/** The site's stylesheet for a look. Every value is one this module resolved (hex colours, catalogue stacks,
 *  numbers), never text a person typed. The sidebar and its rows are the editor's (page-tree.md "The sidebar"):
 *  slate-50 and slate-900 surfaces, 32 px rows, a 20 px indent, the fold inside the row, the current row tinted. */
export function siteCss(look: SiteLook): string {
  return `
:root{color-scheme:light dark;--accent:${look.accent};--on-accent:#ffffff;--ink:#0f172a;--row-ink:#334155;--muted:#64748b;--line:#e2e8f0;--line-strong:#cbd5e1;--bg:${PAPER};--side:#f8fafc;--wash:#f1f5f9;--hover:rgba(226,232,240,.7);--hover-strong:rgba(203,213,225,.7);--code:#f8fafc;--shadow:rgba(15,23,42,.08);--tint:16%;--side-w:${SIDE_PX}px;--head-h:${HEAD_PX}px}
@media (prefers-color-scheme:dark){:root{--accent:${look.accentDark};--on-accent:${PAPER_DARK};--ink:#f1f5f9;--row-ink:#e2e8f0;--muted:#94a3b8;--line:#1e293b;--line-strong:#334155;--bg:${PAPER_DARK};--side:#0b1222;--wash:#1e293b;--hover:#1e293b;--hover-strong:#334155;--code:#0b1222;--shadow:rgba(0,0,0,.4);--tint:26%}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:24px}
body{margin:0;background:var(--bg);color:var(--ink);font-family:${look.bodyFont};font-size:${look.textPx}px;line-height:${look.lineHeight};-webkit-font-smoothing:antialiased}
a{color:var(--accent)}
a:focus-visible,summary:focus-visible,.pages-toggle:focus-visible~.head .pages-button{outline:2px solid var(--accent);outline-offset:2px}
.skip{position:absolute;left:-9999px}.skip:focus{left:16px;top:8px;z-index:30;background:var(--bg);padding:8px 12px;border-radius:8px}
.pages-toggle{display:none}
.head{position:fixed;top:0;left:0;z-index:6;display:flex;flex-direction:column;gap:10px;width:var(--side-w);height:var(--head-h);padding:16px 12px 8px;background:var(--side);border-right:1px solid var(--line);font-size:14px;line-height:1.4}
.pages-button{display:none}
.brand{display:flex;align-items:center;gap:10px;height:36px;min-width:0;padding:0 6px;border-radius:8px;color:var(--ink);text-decoration:none;font-family:${look.headingFont};font-weight:700;font-size:15px}
.brand:hover{background:var(--hover)}
.brand-mark{flex:none;display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:var(--accent);color:var(--on-accent);font-size:14px;font-weight:700;line-height:1;box-shadow:inset 0 -1px 0 rgba(0,0,0,.12)}
.brand-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.search{position:relative;display:flex;min-width:0}
.search-icon{position:absolute;left:10px;top:50%;margin-top:-8px;color:var(--muted);pointer-events:none}
.search input{width:100%;height:34px;margin:0;padding:0 10px 0 32px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit;font-size:13px;transition:border-color .12s}
.search input::placeholder{color:var(--muted);opacity:1}
.search input:hover{border-color:var(--line-strong)}
.search input:focus-visible{outline:2px solid var(--accent);outline-offset:-1px;border-color:transparent}
.side{position:fixed;top:var(--head-h);bottom:0;left:0;z-index:5;width:var(--side-w);overflow-y:auto;overscroll-behavior:contain;padding:4px 6px 32px;background:var(--side);border-right:1px solid var(--line);font-size:13px;line-height:20px}
.side-head{display:none}
.side ul{list-style:none;margin:0;padding:0}
.row{display:flex;align-items:center;gap:4px;height:32px;padding:0 6px 0 calc(8px + (var(--level,1) - 1) * 20px);border-radius:6px;color:var(--row-ink);text-decoration:none;cursor:pointer;user-select:none;-webkit-user-select:none;transition:background-color .1s}
.row:hover{background:var(--hover)}
.row.current{background:color-mix(in srgb,var(--accent) var(--tint),transparent);color:var(--ink);font-weight:500}
.row:focus-visible,.row .label:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;border-radius:6px}
summary.row{list-style:none}summary.row::-webkit-details-marker{display:none}summary.row::marker{content:''}
.fold{flex:none;display:grid;place-items:center;width:20px;height:20px;border-radius:4px;color:var(--muted);transition:background-color .1s,color .1s}
summary .fold:hover{background:var(--hover-strong);color:var(--ink)}
.chevron{transition:transform .12s ease-out}
details[open]>summary .chevron{transform:rotate(90deg)}
.row .label{display:flex;align-items:center;flex:1;min-width:0;align-self:stretch;color:inherit;text-decoration:none}
.glyph{flex:none;display:inline-grid;place-items:center;width:16px;height:16px;margin-right:6px;font-family:${EMOJI_FONT};font-size:14px;line-height:1}
.glyph .art,.column .icon .art{display:block;width:100%;height:100%}
.glyph .art *,.column .icon .art *{vector-effect:non-scaling-stroke}
.column .icon .art{width:1em;height:1em}
.text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
main{margin-left:var(--side-w);padding:40px 56px 56px;min-height:calc(100vh - 88px)}
.column{max-width:720px;margin:0 auto}
.column p{margin:0 0 1em}
.column a:not([class]){text-decoration-line:underline;text-decoration-thickness:1px;text-underline-offset:.2em;text-decoration-color:color-mix(in srgb,var(--accent) 45%,transparent)}
.column a:not([class]):hover{text-decoration-color:currentColor}
.column ul,.column ol{padding-left:1.5em;margin:0 0 1em}.column li{margin:.25em 0}.column li::marker{color:var(--muted)}
.crumbs ol{display:flex;flex-wrap:wrap;align-items:center;gap:2px;margin:0 0 20px;padding:0;list-style:none;font-size:13px;line-height:20px}
.crumbs li{display:inline-flex;align-items:center;min-width:0;margin:0}
.crumbs li+li::before{content:'';width:5px;height:5px;margin:0 8px 0 4px;border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(-45deg);opacity:.7}
.column .crumbs a{display:inline-flex;align-items:center;padding:2px 6px;margin:0 -2px;border-radius:6px;color:var(--muted);text-decoration:none;transition:background-color .1s,color .1s}
.crumbs a:hover{background:var(--wash);color:var(--ink)}
.crumbs .glyph{width:14px;height:14px;margin-right:5px;font-size:12px}
h1,h2,h3,h4{font-family:${look.headingFont};line-height:1.25;color:var(--ink);text-wrap:balance}
h1{font-size:2.25em;font-weight:700;letter-spacing:-.02em;margin:0 0 10px}
h2,h3,h4{color:var(--accent);letter-spacing:-.01em}
h2{font-size:1.5em;margin:1.8em 0 .55em${look.ruled ? ';padding-bottom:.3em;border-bottom:1px solid var(--line)' : ''}}
h3{font-size:1.25em;margin:1.5em 0 .45em}h4{font-size:1.05em;margin:1.3em 0 .35em}
.column .icon{margin:0 0 14px;font-family:${EMOJI_FONT};font-size:52px;line-height:1}
.meta{margin:0 0 32px;padding-bottom:20px;border-bottom:1px solid var(--line);font-size:13.5px;color:var(--muted)}
.lead{font-size:1.2em;color:var(--muted)}
blockquote{margin:1.5em 0;padding:14px 18px;border:1px solid color-mix(in srgb,var(--accent) 22%,var(--line));border-left:4px solid var(--accent);border-radius:10px;background:color-mix(in srgb,var(--accent) 7%,var(--bg));color:var(--ink)}
blockquote p:last-child{margin-bottom:0}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.875em;padding:.12em .38em;border:1px solid var(--line);border-radius:6px;background:var(--wash)}
pre{margin:1.5em 0;padding:16px 18px;overflow:auto;border:1px solid var(--line);border-radius:10px;background:var(--code);font-size:14px;line-height:1.6}
pre code{padding:0;border:0;background:none;font-size:inherit}
hr{border:0;border-top:1px solid var(--line);margin:2.5em 0}
.table{overflow-x:auto;margin:1.5em 0;border:1px solid var(--line);border-radius:10px}
table{border-collapse:collapse;width:100%;font-size:.92em;line-height:1.5}
th,td{padding:10px 14px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}
th+th,td+td{border-left:1px solid var(--line)}
tr:first-child>th,tr:first-child>td{border-top:0}
th{background:var(--side);font-weight:600;color:var(--ink)}
ul.todo{list-style:none;padding-left:4px}ul.todo input{margin-right:8px;accent-color:var(--accent)}
.toc{margin:1.5em 0;padding:14px 18px;border:1px solid var(--line);border-radius:10px;background:var(--side);font-size:.92em}
.toc::before{content:'Contents';display:block;margin-bottom:6px;font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.toc ol{margin:0;padding:0;list-style:none}.toc li{margin:.2em 0}.column .toc a{color:var(--row-ink);text-decoration:none}.toc a:hover{color:var(--accent)}
.toc-2{margin-left:14px}.toc-3{margin-left:28px}
.footnotes{margin-top:2.5em;padding-top:1em;border-top:1px solid var(--line);font-size:.9em;color:var(--muted)}
.pager{clear:both;display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:56px}
.pager-card{display:flex;flex-direction:column;gap:6px;min-width:0;padding:14px 18px 16px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);text-decoration:none;transition:border-color .15s,background-color .15s,box-shadow .15s}
.pager-card:hover{border-color:color-mix(in srgb,var(--accent) 55%,var(--line));background:color-mix(in srgb,var(--accent) 5%,var(--bg));box-shadow:0 1px 2px var(--shadow),0 6px 16px -6px var(--shadow)}
.pager-card.next{grid-column:2;align-items:flex-end;text-align:right}
.way{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:500;line-height:20px;color:var(--muted);transition:color .15s}
.pager-card:hover .way{color:var(--accent)}
.arrow{transition:transform .15s ease-out}
.pager-card.previous:hover .arrow{transform:translateX(-3px)}.pager-card.next:hover .arrow{transform:translateX(3px)}
.to{display:flex;align-items:center;max-width:100%;font-family:${look.headingFont};font-size:16px;font-weight:600;line-height:24px}
.to .glyph{margin-right:8px}
.column .results{list-style:none;padding:0}.column .results li{margin:0;padding:16px 0;border-bottom:1px solid var(--line)}
.column .results a{font-weight:600;font-size:1.05em;text-decoration:none}.column .results a:hover{text-decoration:underline}
.results p{margin:4px 0 0;color:var(--muted);font-size:.95em}mark{background:color-mix(in srgb,var(--accent) 22%,transparent);color:inherit;border-radius:2px}
.cover{position:relative;height:${COVER_BAND_PX}px;margin:-40px -56px 36px;overflow:hidden;background:color-mix(in srgb,var(--accent) 14%,var(--bg))}
.cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cover .credit{position:absolute;left:12px;bottom:8px;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.45);color:rgba(255,255,255,.9);font-size:11px;line-height:16px}
.zone{margin:1.4em auto;border-radius:12px;overflow:hidden}.zone svg{display:block;width:100%;height:auto}
.zone.align-left{margin-left:0}.zone.align-right{margin-right:0}
@media (min-width:640px){.zone.wrap-left{float:left;max-width:50%!important;margin:.3em 1.4em .8em 0}.zone.wrap-right{float:right;max-width:50%!important;margin:.3em 0 .8em 1.4em}}
@media (prefers-color-scheme:dark){.zone:not(.zone-picture){background:${PAPER}}}
.foot{display:flex;justify-content:center;margin-left:var(--side-w);padding:0 24px 40px}
.badge{display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 14px 0 9px;border:1px solid var(--line);border-radius:999px;background:var(--side);color:var(--muted);font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;font-size:12.5px;line-height:1;text-decoration:none;transition:border-color .15s,color .15s}
.badge strong{color:var(--ink);font-weight:600;letter-spacing:-.01em}
.badge:hover{border-color:var(--line-strong);color:var(--ink)}
.badge-mark{flex:none}
@media (max-width:959px){
.pages-toggle{display:block;position:absolute;top:0;left:0;width:1px;height:1px;margin:0;opacity:0}
.head{position:sticky;flex-direction:row;align-items:center;gap:8px;width:auto;height:56px;padding:0 12px;border-right:0;border-bottom:1px solid var(--line);background:var(--bg)}
.pages-button{display:inline-flex;flex:none;align-items:center;justify-content:center;gap:6px;height:44px;min-width:44px;padding:0 12px 0 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font-size:14px;font-weight:500;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pages-button:hover{background:var(--wash)}
.brand{flex:1 1 auto;padding:0 4px}
.search{flex:0 1 220px;min-width:112px}.search input{height:44px;font-size:16px}
.side{top:0;z-index:20;width:min(300px,86vw);padding:0 8px 32px;transform:translateX(-100%);visibility:hidden;transition:transform .2s ease-out,visibility 0s linear .2s}
.pages-toggle:checked~.side{transform:none;visibility:visible;transition:transform .2s ease-out;box-shadow:0 0 0 1px var(--line),0 16px 48px rgba(15,23,42,.3)}
.side-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;height:56px;margin:0 -8px 4px;padding:0 8px 0 18px;background:var(--side);border-bottom:1px solid var(--line);font-size:15px;font-weight:600;color:var(--ink)}
.side-close{display:grid;place-items:center;width:44px;height:44px;border-radius:8px;color:var(--muted);cursor:pointer}
.side-close:hover{background:var(--hover);color:var(--ink)}
.scrim{position:fixed;inset:0;z-index:15;background:rgba(15,23,42,.45);opacity:0;visibility:hidden;transition:opacity .2s,visibility 0s linear .2s}
.pages-toggle:checked~.scrim{opacity:1;visibility:visible;transition:opacity .2s}
body:has(.pages-toggle:checked){overflow:hidden}
.side{font-size:15px;line-height:22px}
.row{height:44px}
.fold{width:28px;height:36px}
main{margin-left:0;padding:24px 16px 40px;min-height:0}
.cover{margin:-24px -16px 24px}
.foot{margin-left:0}
}
@media (max-width:639px){.cover{height:${COVER_BAND_PHONE_PX}px}h1{font-size:1.9em}.column .icon{font-size:44px}.pager{grid-template-columns:1fr;gap:12px;margin-top:40px}.pager-card.next{grid-column:1}}
@media (max-width:420px){.pages-button span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}.pages-button{padding:0}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}`;
}
