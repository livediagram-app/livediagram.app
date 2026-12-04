// The calm page a failed browser page load answers with, the routers' and the accounts Worker's sign-in routes'
// (liveworkspace/docs/specs/003-accounts/sign-in.md "When signing in fails on a page").
import { describe, expect, it } from 'vitest';
import { calmPage, CALM_PAGE_CSP, escapeHtml, isPageLoad } from './calm-page';

const request = (headers: Record<string, string>, method = 'GET') =>
  new Request('https://www.liveworkspace.app/api/auth/oauth2/authorize', { method, headers });

describe('isPageLoad', () => {
  it('is a navigation, by its fetch metadata, whatever it accepts', () => {
    expect(isPageLoad(request({ 'Sec-Fetch-Mode': 'navigate', Accept: '*/*' }))).toBe(true);
    expect(isPageLoad(request({ 'Sec-Fetch-Dest': 'document' }))).toBe(true);
  });

  it('is not a fetch, even one asking for HTML', () => {
    expect(isPageLoad(request({ 'Sec-Fetch-Mode': 'cors', Accept: 'text/html' }))).toBe(false);
    expect(isPageLoad(request({ 'Sec-Fetch-Mode': 'no-cors', 'Sec-Fetch-Dest': 'document' }))).toBe(
      false,
    );
  });

  it('falls back to what it accepts without fetch metadata, and is never a write', () => {
    expect(isPageLoad(request({ Accept: 'text/html' }))).toBe(true);
    expect(isPageLoad(request({ Accept: 'application/json' }))).toBe(false);
    expect(isPageLoad(request({ 'Sec-Fetch-Mode': 'navigate' }, 'POST'))).toBe(false);
  });
});

describe('calmPage', () => {
  it('draws the wordmark, the copy, the actions and the reference, escaped, with no script', async () => {
    const res = calmPage({
      status: 503,
      title: 'Title <i>',
      body: 'Body & more',
      icon: 'triangle-alert',
      marker: 'auth-error',
      wordmark: true,
      primary: { label: 'Back', href: 'https://x/"><b>' },
      links: [{ label: 'Try Again', href: '' }],
      reference: { lead: 'Reference:', code: 'AB12-CD34' },
      headers: { 'Retry-After': '5' },
    });
    expect(res.status).toBe(503);
    expect(res.headers.get('Retry-After')).toBe('5');
    expect(res.headers.get('Content-Security-Policy')).toBe(CALM_PAGE_CSP);
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
    const html = await res.text();
    expect(html).toContain('<main data-auth-error="">');
    expect(html).toContain('<span class="wordmark"><span>live</span>workspace</span>');
    expect(html).toContain('<h1>Title &lt;i&gt;</h1>');
    expect(html).toContain('<p>Body &amp; more</p>');
    expect(html).toContain('<a class="primary" href="https://x/&quot;&gt;&lt;b&gt;">Back</a>');
    expect(html).toContain('<a class="link" href="">Try Again</a>');
    expect(html).toContain('<p class="reference">Reference:<code>AB12-CD34</code></p>');
    expect(html).not.toContain('<script');
  });

  it('leaves out what it is not given', async () => {
    const html = await calmPage({
      status: 502,
      title: 'T',
      body: 'B',
      icon: 'cloud-alert',
      marker: 'router-unreachable',
      primary: { label: 'Try Again', href: '' },
    }).text();
    expect(html).not.toContain('class="wordmark"');
    expect(html).not.toContain('class="reference"');
    expect(html).not.toContain('class="link"');
  });

  it('escapes every character HTML gives meaning to', () => {
    expect(escapeHtml(`<a href="x">&</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});
