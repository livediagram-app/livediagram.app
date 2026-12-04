import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import {
  APP_ITEMS,
  APP_NAMES,
  APP_SITES,
  appOfSite,
  explorerSwitchHref,
  explorerUrl,
  isAppName,
  PLATFORM_SITE,
  siteOfApp,
} from './index';

describe('the apps, for the liveworkspace Explorer', () => {
  it('names every app site once, with its word for an item and its paths', () => {
    expect(APP_NAMES.map((app) => APP_ITEMS[app].site).sort()).toEqual(
      APP_SITES.map((s) => s.id).sort(),
    );
    for (const app of APP_NAMES) {
      const items = APP_ITEMS[app];
      expect(siteOfApp(app).id).toBe(items.site);
      expect(appOfSite(items.site)).toBe(app);
      expect(items.itemPath).toMatch(/^\/[a-z]+\/$/);
      expect(items.newPath).toBe('/new');
      expect(items.noun).toMatch(/^[A-Z][a-z]+$/);
    }
    expect(appOfSite('liveworkspace.app')).toBeNull();
    expect(isAppName('liveplanner')).toBe(true);
    expect(isAppName('toString')).toBe(false);
  });

  it('builds the Explorer address, keeping the path, query and hash and naming where it came from', () => {
    const origin = 'https://www.liveworkspace.app';
    expect(explorerUrl('liveplanner', '', '', '', origin)).toBe(
      'https://www.liveworkspace.app/explorer?from=liveplanner',
    );
    expect(explorerUrl('liveplanner', '/folder', '?id=f1', '#x', origin)).toBe(
      'https://www.liveworkspace.app/explorer/folder?id=f1&from=liveplanner#x',
    );
    // A stale `from` in the query gives way to the app redirecting.
    expect(explorerUrl('livediagram', 'search', 'q=a+b&from=liveplanner', '', origin)).toBe(
      'https://www.liveworkspace.app/explorer/search?q=a+b&from=livediagram',
    );
    expect(explorerUrl(null, 'trash', '', '', origin)).toBe(
      'https://www.liveworkspace.app/explorer/trash',
    );
  });
});

describe("the site switcher's links on an Explorer page", () => {
  const site = (id: string) => [PLATFORM_SITE, ...APP_SITES].find((s) => s.id === id)!;
  const links = (pathname: string, search = '') => {
    const hrefFor = explorerSwitchHref(pathname, search);
    if (!hrefFor) return null;
    return Object.fromEntries([PLATFORM_SITE, ...APP_SITES].map((s) => [s.name, hrefFor(s)]));
  };

  it('is off the Explorer: every other page links each site home', () => {
    expect(explorerSwitchHref('/')).toBeNull();
    expect(explorerSwitchHref('/help/explorer')).toBeNull();
    expect(explorerSwitchHref('/explorers')).toBeNull();
    expect(explorerSwitchHref('/canvas/abc')).toBeNull();
  });

  // Timed in CPU time, so a busy machine does not fail it: a long run of slashes stays linear.
  it('trims a long run of trailing slashes in linear time', () => {
    const slashes = `/explorer${'/'.repeat(50_000)}x`;
    const ms = cpuMsOf(() => {
      expect(explorerSwitchHref(slashes)).not.toBeNull();
      expect(explorerSwitchHref(`/explorer${'/'.repeat(50_000)}`)!(site('liveplanner.app'))).toBe(
        'https://www.liveplanner.app/explorer',
      );
    });
    expect(ms).toBeLessThan(cpuBudgetMs(80));
  });

  it("opens each site's Explorer at the same view, keeping the query", () => {
    expect(links('/explorer/inbox')).toEqual({
      liveworkspace: 'https://www.liveworkspace.app/explorer/inbox',
      livediagram: 'https://www.livediagram.app/explorer/inbox',
      liveplanner: 'https://www.liveplanner.app/explorer/inbox',
      livedocuments: 'https://www.livedocuments.app/explorer/inbox',
      livedesign: 'https://www.livedesign.app/explorer/inbox',
      livehuddle: 'https://www.livehuddle.app/explorer/inbox',
      liveknowledge: 'https://www.liveknowledge.app/explorer/inbox',
    });
    expect(explorerSwitchHref('/explorer/')!(site('liveplanner.app'))).toBe(
      'https://www.liveplanner.app/explorer',
    );
    // Folders and teams are the account's, so their ids open on every app.
    expect(
      explorerSwitchHref('/explorer/folder', '?id=f1&q=tag%3Ax')!(site('livedesign.app')),
    ).toBe('https://www.livedesign.app/explorer/folder?id=f1&q=tag%3Ax');
    expect(explorerSwitchHref('/explorer/team', 'id=t1&folder=f2')!(PLATFORM_SITE)).toBe(
      'https://www.liveworkspace.app/explorer/team?id=t1&folder=f2',
    );
  });

  it('drops the query that speaks only on arrival or hands over to one app', () => {
    expect(
      explorerSwitchHref(
        '/explorer/search',
        'q=roadmap&from=livediagram&ended=revoked&trashed=x&title=T&convert=sync&item=i1',
      )!(site('liveplanner.app')),
    ).toBe('https://www.liveplanner.app/explorer/search?q=roadmap');
    expect(explorerSwitchHref('/explorer', '?from=liveplanner')!(PLATFORM_SITE)).toBe(
      'https://www.liveworkspace.app/explorer',
    );
  });

  it("opens Home where the site's Explorer lacks the view", () => {
    // Offline is each app's own; liveworkspace.app can't read it.
    expect(links('/explorer/offline')).toMatchObject({
      liveworkspace: 'https://www.liveworkspace.app/explorer',
      liveplanner: 'https://www.liveplanner.app/explorer/offline',
    });
    // Images are every app's (Work Tracker 1572); Shapes and Walkthroughs are where the app keeps them.
    expect(links('/explorer/images')).toEqual({
      liveworkspace: 'https://www.liveworkspace.app/explorer/images',
      livediagram: 'https://www.livediagram.app/explorer/images',
      liveplanner: 'https://www.liveplanner.app/explorer/images',
      livedocuments: 'https://www.livedocuments.app/explorer/images',
      livedesign: 'https://www.livedesign.app/explorer/images',
      livehuddle: 'https://www.livehuddle.app/explorer/images',
      liveknowledge: 'https://www.liveknowledge.app/explorer/images',
    });
    expect(links('/explorer/shape-libraries')).toMatchObject({
      livediagram: 'https://www.livediagram.app/explorer/shape-libraries',
      liveplanner: 'https://www.liveplanner.app/explorer',
    });
  });
});
