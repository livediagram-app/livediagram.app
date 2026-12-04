// A calm page in the platform's look for a browser page load that can't be served as asked: an app's router that
// can't reach liveworkspace (unreachable-page.ts, Work Tracker 1082), and the accounts Worker's sign-in routes when
// one fails (liveworkspace/docs/specs/003-accounts/sign-in.md "When signing in fails on a page", Work Tracker 1520).
// What happened, that nothing was lost, and a way on, instead of a line of text or a bare error.
//
// Dependency-free and Worker-safe, like the rest of this package's router helpers: one string of HTML with its styles
// inline, no script, and its own Content-Security-Policy saying so.

/** A request that should answer with a page rather than a line of text or JSON: a GET or HEAD the browser navigates
 *  to. A fetch says so itself (`Sec-Fetch-Mode` other than `navigate`); without the fetch metadata headers (an older
 *  browser), a request asking for HTML. */
export function isPageLoad(request: Request): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  const mode = request.headers.get('Sec-Fetch-Mode');
  if (mode && mode !== 'navigate') return false;
  if (mode === 'navigate' || request.headers.get('Sec-Fetch-Dest') === 'document') return true;
  return (request.headers.get('Accept') ?? '').includes('text/html');
}

export const CALM_PAGE_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/** Text for HTML, in an element or an attribute. */
export const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Slate on white, and on slate-950 in a dark scheme, the site's own colours; the primary button keeps a ButtonBorder
// edge under forced colours (forced-colors.md "A button is never its fill alone"). Every action is at least 44px tall.
const STYLE = `
:root{color-scheme:light dark;--bg:#fff;--ink:#0f172a;--muted:#475569;--faint:#64748b;--line:#e2e8f0;--chip:#f1f5f9;--btn:#0f172a;--btn-ink:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#020617;--ink:#f1f5f9;--muted:#cbd5e1;--faint:#94a3b8;--line:#334155;--chip:#0f172a;--btn:#f1f5f9;--btn-ink:#0f172a}}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px;background:var(--bg);color:var(--ink);font:16px/1.5 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:100%;max-width:28rem;text-align:center}
.wordmark{display:block;margin:0 0 28px;font-size:1.125rem;font-weight:600;letter-spacing:-.02em;color:var(--ink)}
.wordmark span{color:var(--faint)}
.icon{display:inline-flex;width:48px;height:48px;align-items:center;justify-content:center;border-radius:9999px;border:1px solid var(--line);color:var(--muted)}
h1{margin:20px 0 8px;font-size:1.25rem;font-weight:600;letter-spacing:-.01em;text-wrap:balance}
p{margin:0;color:var(--muted);text-wrap:pretty}
.actions{margin-top:24px;display:flex;flex-direction:column;align-items:center;gap:4px}
.primary{margin-bottom:8px;display:inline-flex;min-height:44px;align-items:center;justify-content:center;padding:0 24px;border-radius:9999px;background:var(--btn);color:var(--btn-ink);font-weight:600;font-size:.875rem;text-decoration:none}
.link{display:inline-flex;min-height:44px;align-items:center;color:var(--ink);font-size:.875rem;font-weight:500;text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--line)}
.primary:focus-visible,.link:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.reference{margin-top:28px;font-size:.8125rem;color:var(--faint)}
.reference code{display:inline-block;margin-left:4px;padding:2px 8px;border-radius:6px;background:var(--chip);border:1px solid var(--line);color:var(--ink);font:500 .8125rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.04em;user-select:all}
@media (forced-colors:active){.primary{border:1px solid ButtonBorder}}
`;

// lucide's icons, as the site draws the same moments: cloud-alert (the Explorer out of reach), triangle-alert (the
// site's error card).
const ICONS = {
  'cloud-alert':
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 12v4"/><path d="M12 20h.01"/><path d="M17 18h.5a1 1 0 0 0 0-9h-1.79A7 7 0 1 0 7 17.708"/></svg>',
  'triangle-alert':
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
} as const;

export type CalmPageAction = {
  label: string;
  // Escaped here; '' is the same address again.
  href: string;
};

export type CalmPage = {
  status: number;
  title: string;
  body: string;
  icon: keyof typeof ICONS;
  // The main landmark's data attribute, so a test or a support screenshot can tell which page this is.
  marker: string;
  // The page's way on, a button.
  primary: CalmPageAction;
  // Quieter ways under it, links.
  links?: CalmPageAction[];
  // The liveworkspace wordmark over the card, as the site's own error card has.
  wordmark?: boolean;
  // A short code naming this failure in the Worker's log, shown so a screenshot finds it.
  reference?: { lead: string; code: string };
  // Added to the page's own (Content-Type, no-store, the policy): a Retry-After, say.
  headers?: Record<string, string>;
};

/** The page, with `status` and `no-store`. Every text and address it is given is escaped. */
export function calmPage(page: CalmPage): Response {
  const e = escapeHtml;
  const links = (page.links ?? [])
    .map((link) => `<a class="link" href="${e(link.href)}">${e(link.label)}</a>`)
    .join('\n');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="referrer" content="no-referrer">
<title>${e(page.title)}</title>
<style>${STYLE}</style>
</head>
<body>
<main data-${e(page.marker)}="">
${page.wordmark ? '<span class="wordmark"><span>live</span>workspace</span>\n' : ''}<span class="icon">${ICONS[page.icon]}</span>
<h1>${e(page.title)}</h1>
<p>${e(page.body)}</p>
<div class="actions">
<a class="primary" href="${e(page.primary.href)}">${e(page.primary.label)}</a>
${links}
</div>
${page.reference ? `<p class="reference">${e(page.reference.lead)}<code>${e(page.reference.code)}</code></p>\n` : ''}</main>
</body>
</html>
`;
  return new Response(html, {
    status: page.status,
    headers: {
      ...page.headers,
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': CALM_PAGE_CSP,
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
