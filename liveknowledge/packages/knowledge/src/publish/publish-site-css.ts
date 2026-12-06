// The look of a public site (docs/specs/030-knowledgebase/publishing.md "The public site"): the knowledgebase's Style
// (page-surface.md "Knowledgebase Style") as one small inline stylesheet. The accent is held to 4.5:1 on the page in
// both appearances, the fonts come from the shared catalogue with a system fallback, and the reader's appearance
// picks light or dark. No script: the phone's Contents button is a checkbox and its label, its drawer and scrim follow
// the checkbox (blueprint P39), and the masthead's section menus open on hover and keyboard focus (P41).
import {
  FONTS,
  knowledgeThemeAccent,
  legibleOn,
  type KnowledgeStyle,
} from '@liveknowledge/document';

const PAPER = '#ffffff';
const PAPER_DARK = '#0f172a';
const AA = 4.5;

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

/** The reading column, the margins beside it, and the masthead's height (blueprint P41). */
export const COLUMN_PX = 680;
const RAIL_LEFT_PX = 200;
const RAIL_RIGHT_PX = 240;
const MAST_PX = 68;
const EMOJI_FONT = "'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
const UI_FONT = "'Inter',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif";

/** The site's stylesheet for a look. Every value is one this module resolved (hex colours, catalogue stacks,
 *  numbers), never text a person typed. The drawer's rows are the editor's (page-tree.md "The sidebar"): 44 px rows
 *  on a phone, a 20 px indent, the fold inside the row, the current row tinted. */
export function siteCss(look: SiteLook): string {
  const ui = UI_FONT;
  return `
:root{color-scheme:light dark;--accent:${look.accent};--on-accent:#ffffff;--ink:#0f172a;--row-ink:#334155;--muted:#64748b;--line:#e2e8f0;--line-strong:#cbd5e1;--bg:${PAPER};--side:#f8fafc;--wash:#f6f7f9;--hover:rgba(226,232,240,.7);--hover-strong:rgba(203,213,225,.7);--code:#f8fafc;--shadow:rgba(15,23,42,.08);--tint:14%}
@media (prefers-color-scheme:dark){:root{--accent:${look.accentDark};--on-accent:${PAPER_DARK};--ink:#f1f5f9;--row-ink:#e2e8f0;--muted:#94a3b8;--line:#1e293b;--line-strong:#334155;--bg:${PAPER_DARK};--side:#0b1222;--wash:#162033;--hover:#1e293b;--hover-strong:#334155;--code:#0b1222;--shadow:rgba(0,0,0,.4);--tint:24%}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-padding-top:${MAST_PX + 24}px}
body{margin:0;background:var(--bg);color:var(--ink);font-family:${look.bodyFont};font-size:${look.textPx}px;line-height:${look.lineHeight};-webkit-font-smoothing:antialiased}
a{color:var(--accent)}
a:focus-visible,summary:focus-visible,button:focus-visible,.pages-toggle:focus-visible~.mast .pages-button{outline:2px solid var(--accent);outline-offset:2px}
.skip{position:absolute;left:-9999px}.skip:focus{left:16px;top:8px;z-index:30;background:var(--bg);padding:8px 12px;border-radius:8px}
.pages-toggle{display:none}
.mast{position:sticky;top:0;z-index:10;background:var(--bg);border-bottom:1px solid var(--line);font-family:${ui};font-size:14px;line-height:1.4}
.mast-in{display:flex;align-items:center;gap:20px;max-width:1440px;height:${MAST_PX}px;margin:0 auto;padding:0 32px}
.brand{display:flex;align-items:center;gap:10px;min-width:0;color:var(--ink);text-decoration:none;font-family:${look.headingFont};font-weight:700;font-size:18px}
.brand-mark{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--accent);color:var(--on-accent);font-size:14px;line-height:1}
.brand-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sections{margin:0 auto}.sections ul{list-style:none;margin:0;padding:0}
.sections>ul{display:flex;gap:2px}
.tab{position:relative}
.tab-link{display:block;padding:12px 14px;border-radius:8px;color:var(--muted);text-decoration:none;white-space:nowrap;transition:color .12s}
.tab-link:hover,.tab:focus-within .tab-link{color:var(--ink)}
.tab.here .tab-link{color:var(--ink);font-weight:600;box-shadow:inset 0 -2px 0 var(--accent);border-radius:0}
.menu{display:none;position:absolute;left:-8px;top:100%;z-index:12;width:560px;padding:18px 22px 16px;border:1px solid var(--line);border-radius:16px;background:var(--bg);box-shadow:0 24px 48px -20px rgba(15,23,42,.35)}
.tab:hover .menu,.tab:focus-within .menu{display:block}
.menu-pages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 24px}
.menu a{display:block;padding:3px 0 3px 12px;color:var(--muted);text-decoration:none;font-size:13px}
.menu a.menu-page{padding:6px 0 2px;color:var(--ink);font-weight:600;font-size:14px}
.menu a:hover{color:var(--accent)}
.menu-all{margin-top:12px;padding:12px 0 0!important;border-top:1px solid var(--line);color:var(--accent)!important;font-weight:600}
.search{position:relative;display:flex;flex:none}
.search-icon{position:absolute;left:14px;top:50%;margin-top:-8px;color:var(--muted);pointer-events:none}
.search input{width:200px;height:44px;margin:0;padding:0 14px 0 38px;border:1px solid var(--line);border-radius:999px;background:var(--wash);color:var(--ink);font:inherit;transition:border-color .12s}
.search input::placeholder{color:var(--muted);opacity:1}
.search input:focus-visible{outline:2px solid var(--accent);outline-offset:-1px;border-color:transparent}
.contents-link,.pages-button{display:flex;flex:none;align-items:center;gap:8px;height:44px;padding:0 16px;border:0;border-radius:999px;background:var(--ink);color:var(--bg);font:inherit;font-weight:600;text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pages-button,.search-button,.side,.scrim{display:none}
.search-button{place-items:center;width:44px;height:44px;border-radius:10px;color:var(--ink)}
.search-button .search-icon{position:static;margin:0;color:inherit}
main{min-height:60vh}
.cover{position:relative;height:340px;overflow:hidden;background:color-mix(in srgb,var(--accent) 16%,var(--bg))}
.cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cover .credit{position:absolute;left:12px;bottom:8px;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.45);color:rgba(255,255,255,.9);font-family:${ui};font-size:11px;line-height:16px}
.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,${COLUMN_PX}px) minmax(0,1fr);column-gap:48px;max-width:1440px;margin:0 auto;padding:0 32px}
.sheet{grid-column:2;position:relative;min-width:0;padding:56px 0 0;background:var(--bg)}
.over-cover .sheet{margin-top:-96px;margin-left:-44px;margin-right:-44px;padding:44px 44px 0;border-radius:20px 20px 0 0}
.rail{min-width:0;padding-top:56px;font-family:${ui};font-size:13px;line-height:20px;color:var(--muted)}
.over-cover .rail{padding-top:64px}
.rail-left{grid-column:1;justify-self:end;width:${RAIL_LEFT_PX}px}
.rail-right{grid-column:3;justify-self:start;width:${RAIL_RIGHT_PX}px;display:none}
.rail-stick{position:sticky;top:${MAST_PX + 24}px}
.rail-block+.rail-block{margin-top:28px}
.rail-head{margin:0 0 10px;font-size:11.5px;font-weight:600;letter-spacing:.1em;text-transform:uppercase}
.rail ol,.rail ul{list-style:none;margin:0;padding:0}
.rail a{color:var(--muted);text-decoration:none;transition:color .12s}.rail a:hover{color:var(--ink)}
.toc-rail a,.section-rail a{display:block;padding:5px 0 5px 12px;border-left:2px solid var(--line)}
.toc-rail .lv3 a{padding-left:24px}
.toc-rail .first a{border-left-color:var(--accent);color:var(--ink);font-weight:500}
.section-rail .here a{border-left-color:var(--accent);color:var(--ink);font-weight:600}
.kids-rail a{display:flex;align-items:center;gap:8px;padding:5px 0}
.kids-rail a::before{content:'';flex:none;width:6px;height:6px;border-radius:50%;background:var(--accent)}
.rail-all{display:block;margin-top:14px;color:var(--accent)!important;font-weight:600}
.path ol{display:flex;flex-wrap:wrap;gap:4px 8px;margin:0 0 18px;padding:0;list-style:none;font-family:${ui};font-size:12.5px;font-weight:600;letter-spacing:.1em;line-height:20px;text-transform:uppercase}
.path li+li::before{content:'/';margin-right:8px;color:var(--muted)}
.path a{color:var(--accent);text-decoration:none}.path a:hover{text-decoration:underline}
.icon{margin:0 0 14px;font-family:${EMOJI_FONT};font-size:52px;line-height:1}
.icon .art,.glyph .art{display:block;width:1em;height:1em}.icon .art *,.glyph .art *{vector-effect:non-scaling-stroke}
.glyph{flex:none;display:inline-grid;place-items:center;width:1em;height:1em;margin-right:.4em;font-family:${EMOJI_FONT};font-size:.95em;line-height:1;vertical-align:-.1em}
h1,h2,h3,h4{font-family:${look.headingFont};line-height:1.25;color:var(--ink);text-wrap:balance}
h1{font-size:3.1em;font-weight:700;line-height:1.06;letter-spacing:-.03em;margin:0 0 18px}
.byline{display:flex;align-items:center;gap:12px;margin:0 0 32px;padding:16px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);font-family:${ui};font-size:13.5px;line-height:1.5;color:var(--muted)}
.byline strong{color:var(--ink);font-weight:600}
.writer-mark{flex:none;display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:color-mix(in srgb,var(--accent) var(--tint),var(--bg));color:var(--ink);font-size:13px;font-weight:600}
.home{text-align:center}.home .writing{text-align:left}
.eyebrow{margin:0 0 14px;font-family:${ui};font-size:12.5px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--accent)}
.home h1{font-size:3.6em}
.home-meta{margin:0 0 28px;font-family:${ui};font-size:13.5px;color:var(--muted)}
.home-search{position:relative;display:flex;max-width:560px;margin:8px auto 40px}
.home-search .search-icon{left:22px;margin-top:-9px;width:18px;height:18px}
.home-search input{flex:1;min-width:0;height:60px;margin:0;padding:0 120px 0 54px;border:1px solid var(--line);border-radius:999px;background:var(--bg);color:var(--ink);font-family:${ui};font-size:17px;box-shadow:0 16px 40px -22px rgba(15,23,42,.4)}
.home-search input:focus-visible{outline:2px solid var(--accent);outline-offset:-1px;border-color:transparent}
.home-search button{position:absolute;right:8px;top:8px;height:44px;padding:0 20px;border:0;border-radius:999px;background:var(--accent);color:var(--on-accent);font-family:${ui};font-size:15px;font-weight:600;cursor:pointer}
.writing p{margin:0 0 1em}
.writing>p:first-child::first-letter{float:left;margin:.06em .1em 0 0;font-family:${look.headingFont};font-size:3.5em;line-height:.85;font-weight:700;color:var(--accent)}
.writing a:not([class]){text-decoration-line:underline;text-decoration-thickness:1px;text-underline-offset:.2em;text-decoration-color:color-mix(in srgb,var(--accent) 45%,transparent)}
.writing a:not([class]):hover{text-decoration-color:currentColor}
.writing ul,.writing ol{padding-left:1.5em;margin:0 0 1em}.writing li{margin:.25em 0}.writing li::marker{color:var(--muted)}
.writing h2,.writing h3,.writing h4{color:var(--accent);letter-spacing:-.01em}
.writing h2{font-size:1.65em;margin:1.7em 0 .5em${look.ruled ? ';padding-bottom:.3em;border-bottom:1px solid var(--line)' : ''}}
.writing h3{font-size:1.25em;margin:1.5em 0 .45em}.writing h4{font-size:1.05em;margin:1.3em 0 .35em}
.lead{font-size:1.25em;line-height:1.45;color:var(--muted)}
blockquote{margin:1.6em 0;padding:16px 20px;border:1px solid color-mix(in srgb,var(--accent) 22%,var(--line));border-left:4px solid var(--accent);border-radius:12px;background:color-mix(in srgb,var(--accent) 7%,var(--bg));color:var(--ink);font-family:${look.headingFont};font-size:1.1em}
blockquote p:last-child{margin-bottom:0}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.85em;padding:.12em .38em;border:1px solid var(--line);border-radius:6px;background:var(--wash)}
pre{margin:1.5em 0;padding:16px 18px;overflow:auto;border:1px solid var(--line);border-radius:12px;background:var(--code);font-size:14px;line-height:1.6}
pre code{padding:0;border:0;background:none;font-size:inherit}
hr{border:0;border-top:1px solid var(--line);margin:2.5em 0}
.table{overflow-x:auto;margin:1.5em 0;border:1px solid var(--line);border-radius:12px}
table{border-collapse:collapse;width:100%;font-size:.92em;line-height:1.5}
th,td{padding:10px 14px;text-align:left;vertical-align:top;border-top:1px solid var(--line)}
th+th,td+td{border-left:1px solid var(--line)}
tr:first-child>th,tr:first-child>td{border-top:0}
th{background:var(--side);font-weight:600;color:var(--ink)}
ul.todo{list-style:none;padding-left:4px}ul.todo input{margin-right:8px;accent-color:var(--accent)}
.toc{margin:1.5em 0;padding:14px 18px;border:1px solid var(--line);border-radius:12px;background:var(--side);font-size:.92em}
.toc::before{content:'Contents';display:block;margin-bottom:6px;font-family:${ui};font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.toc ol{margin:0;padding:0;list-style:none}.toc li{margin:.2em 0}.writing .toc a{color:var(--row-ink);text-decoration:none}.toc a:hover{color:var(--accent)}
.toc-2{margin-left:14px}.toc-3{margin-left:28px}
.footnotes{margin-top:2.5em;padding-top:1em;border-top:1px solid var(--line);font-size:.9em;color:var(--muted)}
.zone{margin:1.4em auto;border-radius:12px;overflow:hidden}.zone svg{display:block;width:100%;height:auto}
.zone.align-left{margin-left:0}.zone.align-right{margin-right:0}
@media (min-width:640px){.zone.wrap-left{float:left;max-width:50%!important;margin:.3em 1.4em .8em 0}.zone.wrap-right{float:right;max-width:50%!important;margin:.3em 0 .8em 1.4em}}
@media (prefers-color-scheme:dark){.zone:not(.zone-picture){background:${PAPER}}}
.after{clear:both;max-width:1040px;margin:0 auto;padding:24px 32px 0}
.inside,.home-block{margin-top:40px;padding-top:36px;border-top:1px solid var(--line)}
.foot-head,.block-head{margin:0 0 4px;font-size:1.6em}
.block-head{margin-bottom:22px${look.ruled ? ';padding-bottom:.3em;border-bottom:1px solid var(--line)' : ''}}
.foot-sub{margin:0 0 22px;color:var(--muted)}
.contents{list-style:none;margin:0;padding:0}
.c-row{padding:14px 0;border-bottom:1px solid var(--line)}
.c-row>a{display:grid;grid-template-columns:52px minmax(0,1fr) auto;align-items:baseline;gap:12px;color:var(--ink);text-decoration:none}
.c-row>a:hover .c-title{color:var(--accent)}
.c-num{font-family:${ui};font-size:13px;font-weight:600;color:var(--accent)}
.c-title{display:flex;align-items:baseline;font-family:${look.headingFont};font-size:1.2em;font-weight:700;transition:color .12s}
.c-when{font-family:${ui};font-size:12.5px;color:var(--muted)}
.c-blurb{margin:4px 0 0 64px;font-size:.95em;color:var(--muted)}
.c-sub{padding:8px 0 8px 64px}.c-sub .c-num{color:var(--muted);font-weight:500}.c-sub .c-title{font-family:inherit;font-size:1em;font-weight:500}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px}
.card{display:flex;flex-direction:column;overflow:hidden;border:1px solid var(--line);border-radius:16px;background:var(--bg);color:var(--ink);text-decoration:none;transition:border-color .15s,box-shadow .15s}
.card:hover{border-color:var(--accent);box-shadow:0 12px 32px -18px rgba(15,23,42,.35)}
.card-band{display:block;height:88px;background-color:color-mix(in srgb,var(--accent) 14%,var(--bg))}
.card-band.b0{background-image:repeating-linear-gradient(135deg,color-mix(in srgb,var(--accent) 32%,transparent) 0 1px,transparent 1px 16px)}
.card-band.b1{background-image:repeating-linear-gradient(90deg,color-mix(in srgb,var(--accent) 32%,transparent) 0 1px,transparent 1px 16px)}
.card-band.b2{background-image:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--accent) 45%,transparent) 1px,transparent 0);background-size:14px 14px}
.card-body{display:flex;flex-direction:column;gap:6px;padding:16px 18px 18px}
.card-title{display:flex;align-items:baseline;font-family:${look.headingFont};font-size:1.15em;font-weight:700;line-height:1.3}
.card-blurb{font-size:.9em;line-height:1.5;color:var(--muted)}
.card-where{font-family:${ui};font-size:12px;font-weight:600;color:var(--accent)}
.card-when{font-family:${ui};font-size:13px;color:var(--muted)}
.elsewhere{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 20px;margin-top:40px;padding:18px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);font-family:${ui};font-size:14px}
.elsewhere a{color:var(--ink);text-decoration:none}.elsewhere a:hover{color:var(--accent)}
.elsewhere-head{font-size:12px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.pager{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:28px}
.pager-card{display:flex;flex-direction:column;gap:4px;min-width:0;padding:4px 0;color:var(--ink);text-decoration:none}
.pager-card.next{grid-column:2;align-items:flex-end;text-align:right}
.way{display:inline-flex;align-items:center;gap:6px;font-family:${ui};font-size:13px;font-weight:500;color:var(--muted);transition:color .15s}
.pager-card:hover .way,.pager-card.next .way{color:var(--accent)}
.arrow{transition:transform .15s ease-out}
.pager-card.previous:hover .arrow{transform:translateX(-3px)}.pager-card.next:hover .arrow{transform:translateX(3px)}
.to{display:flex;align-items:baseline;max-width:100%;font-family:${look.headingFont};font-size:1.3em;font-weight:700;line-height:1.3}
.text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chapters{column-count:2;column-gap:56px}
.chapter{break-inside:avoid;margin-bottom:36px;padding-top:14px;border-top:2px solid var(--ink)}
.chapter-head{display:flex;align-items:baseline;gap:14px;margin-bottom:4px;color:var(--ink);text-decoration:none}
.chapter-num{font-family:${look.headingFont};font-size:2em;font-weight:700;line-height:1;color:var(--accent)}
.chapter-title{font-family:${look.headingFont};font-size:1.4em;font-weight:700}
.chapter-head:hover .chapter-title{color:var(--accent)}
.chapter .c-row{padding:7px 0}.chapter .c-row>a{grid-template-columns:44px minmax(0,1fr)}.chapter .c-title{font-family:inherit;font-size:1em;font-weight:500}
.chapter .c-sub{padding-left:44px}.chapter .c-sub .c-title{color:var(--muted)}
.search-sheet h1{margin-bottom:24px}.search-sheet .home-search{margin:0 0 12px}
.results-note{margin:0 0 20px;font-family:${ui};font-size:13.5px;color:var(--muted)}
.results{list-style:none;margin:0;padding:0}
.results li{border-top:1px solid var(--line)}
.results a{display:block;padding:20px 0;color:var(--ink);text-decoration:none}
.r-where{display:block;font-family:${ui};font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--accent)}
.r-title{display:block;margin:4px 0 6px;font-family:${look.headingFont};font-size:1.35em;font-weight:700}
.results a:hover .r-title{color:var(--accent)}
.r-snippet{display:block;color:var(--muted)}
mark{padding:0 2px;border-radius:3px;background:color-mix(in srgb,var(--accent) 24%,transparent);color:var(--ink)}
.foot{margin-top:72px;background:var(--wash);font-family:${ui};font-size:13.5px;line-height:1.5}
.index{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:28px 24px;max-width:1180px;margin:0 auto;padding:48px 32px 24px}
.index ul{list-style:none;margin:0;padding:0}
.index a{display:block;padding:3px 0;color:var(--muted);text-decoration:none}.index a:hover{color:var(--ink)}
.index a.index-head{margin-bottom:8px;font-family:${look.headingFont};font-size:15px;font-weight:700;color:var(--ink)}
.index a.index-more{color:var(--accent);font-weight:600}
.foot-badge{display:flex;justify-content:center;padding:16px 24px 40px}
.badge{display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 14px 0 9px;border:1px solid var(--line);border-radius:999px;background:var(--bg);color:var(--muted);font-size:12.5px;line-height:1;text-decoration:none;transition:border-color .15s,color .15s}
.badge strong{color:var(--ink);font-weight:600;letter-spacing:-.01em}
.badge:hover{border-color:var(--line-strong);color:var(--ink)}
.badge-mark{flex:none}
.side ul{list-style:none;margin:0;padding:0}
.row{display:flex;align-items:center;gap:4px;height:44px;padding:0 6px 0 calc(8px + (var(--level,1) - 1) * 20px);border-radius:8px;color:var(--row-ink);text-decoration:none;cursor:pointer;user-select:none;-webkit-user-select:none}
.row:hover{background:var(--hover)}
.row.current{background:color-mix(in srgb,var(--accent) var(--tint),transparent);color:var(--ink);font-weight:600}
.row:focus-visible,.row .label:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;border-radius:8px}
summary.row{list-style:none}summary.row::-webkit-details-marker{display:none}summary.row::marker{content:''}
.fold{flex:none;display:grid;place-items:center;width:28px;height:36px;border-radius:6px;color:var(--muted)}
summary .fold:hover{background:var(--hover-strong);color:var(--ink)}
.chevron{transition:transform .12s ease-out}
details[open]>summary .chevron{transform:rotate(90deg)}
.row .label{display:flex;align-items:center;flex:1;min-width:0;align-self:stretch;color:inherit;text-decoration:none}
.row .glyph{width:16px;height:16px;margin-right:6px;font-size:14px}
@media (min-width:1600px){.rail-right{display:block}}
@media (max-width:1279px){.layout{grid-template-columns:${RAIL_LEFT_PX}px minmax(0,${COLUMN_PX}px) minmax(0,1fr)}}
@media (max-width:1099px){.sections{display:none}.mast-in .search{margin-left:auto}}
@media (max-width:959px){
.pages-toggle{display:block;position:absolute;top:0;left:0;width:1px;height:1px;margin:0;opacity:0}
.mast-in{gap:8px;height:56px;padding:0 12px}
.brand{flex:1 1 auto;font-size:16px}.brand-mark{width:28px;height:28px;font-size:13px}
.mast-in .search,.contents-link{display:none}
.search-button{display:grid}
.pages-button{display:flex;padding:0 14px}
.side{display:block;position:fixed;top:0;bottom:0;left:0;z-index:20;width:min(330px,86vw);overflow-y:auto;overscroll-behavior:contain;padding:0 10px 32px;background:var(--bg);font-family:${ui};font-size:15px;line-height:22px;transform:translateX(-100%);visibility:hidden;transition:transform .2s ease-out,visibility 0s linear .2s}
.pages-toggle:checked~.side{transform:none;visibility:visible;transition:transform .2s ease-out;box-shadow:0 0 0 1px var(--line),0 16px 48px rgba(15,23,42,.3)}
.side-head{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;height:56px;margin:0 -10px 6px;padding:0 8px 0 20px;background:var(--bg);border-bottom:1px solid var(--line);font-weight:600;color:var(--ink)}
.side-close{display:grid;place-items:center;width:44px;height:44px;border-radius:10px;color:var(--muted);cursor:pointer}
.side-close:hover{background:var(--hover);color:var(--ink)}
.scrim{display:block;position:fixed;inset:0;z-index:15;background:rgba(15,23,42,.5);opacity:0;visibility:hidden;transition:opacity .2s,visibility 0s linear .2s}
.pages-toggle:checked~.scrim{opacity:1;visibility:visible;transition:opacity .2s}
body:has(.pages-toggle:checked){overflow:hidden}
html{scroll-padding-top:80px}
.layout{display:block;padding:0 20px}
.rail{display:none!important}
.sheet{padding-top:28px}
.over-cover .sheet{margin:-28px -20px 0;padding:24px 20px 0;border-radius:18px 18px 0 0}
.cover{height:160px}
h1{font-size:2.2em}.home h1{font-size:2.4em}
.icon{font-size:44px}
.home-search input{height:52px;font-size:16px;padding-right:20px}.home-search button{display:none}
.after{padding:8px 20px 0}
.c-row>a{grid-template-columns:40px minmax(0,1fr)}.c-when{display:none}.c-blurb{margin-left:52px}.c-sub{padding-left:52px}
.chapters{column-count:1}
.foot{margin-top:56px}.index{grid-template-columns:repeat(2,minmax(0,1fr));padding:36px 20px 16px}
}
@media (max-width:639px){.pager{grid-template-columns:1fr;gap:12px}.pager-card.next{grid-column:1}.cards{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}`;
}
