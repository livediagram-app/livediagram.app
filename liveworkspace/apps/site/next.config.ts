import type { NextConfig } from 'next';
import { liveworkspaceNextConfig } from '@liveworkspace/next-config';

// liveworkspace.app: one static export, served as Cloudflare static assets (liveworkspace/docs/specs/010-site/site.md).
// Every page is here: the home page, the telemetry dashboard, the sign-in pages and the account
// pages, the Explorer and the Community. The APIs are Workers on more specific routes of the same origin: accounts on
// /api/auth/* and /api/account/* (and the two .well-known documents), the index on /api/index/* (the
// Explorer's lists), media on /api/previews/* (every item's picture), telemetry on /api/telemetry/*, the
// Community on /api/community/* (its pages are here, served on each app's address by its router too), and the status
// history on /api/status* (the status page's hourly checks).
// The shared settings are every Next app's (@liveworkspace/next-config).

// In development the dev server stands in for those routes, so the whole site works from one
// origin, http://localhost:3000, as it does in production. Not exported in dev, since a static
// export can't proxy.
const ACCOUNTS_DEV = process.env.ACCOUNTS_DEV_ORIGIN ?? 'http://localhost:8787';
const TELEMETRY_DEV = process.env.TELEMETRY_DEV_ORIGIN ?? 'http://localhost:8790';
const COMMUNITY_DEV = process.env.COMMUNITY_DEV_ORIGIN ?? 'http://localhost:8791';
const INDEX_DEV = process.env.INDEX_DEV_ORIGIN ?? 'http://localhost:8793';
const MEDIA_DEV = process.env.MEDIA_DEV_ORIGIN ?? 'http://localhost:8792';
const STATUS_DEV = process.env.STATUS_DEV_ORIGIN ?? 'http://localhost:3010';
const DRIVE_DEV = process.env.DRIVE_DEV_ORIGIN ?? 'http://localhost:3011';
const SUBSCRIPTION_DEV = process.env.SUBSCRIPTION_DEV_ORIGIN ?? 'http://localhost:8794';
// The one help centre (liveworkspace/apps/help, `pnpm dev` on 3020), which www.liveworkspace.app/help* routes to in
// production (liveworkspace/docs/specs/017-help/help-centre.md). It serves its own /help basePath.
const HELP_DEV = process.env.HELP_DEV_ORIGIN ?? 'http://localhost:3020';

// The build's assets under a path of their own (@liveworkspace/sites/workspace-proxy SITE_ASSET_PREFIX), because the
// sign-in pages and the Explorer are also served under each app's own address, whose `/_next` is the app's. The
// export still writes them to out/_next; `build` moves them under the prefix (scripts/asset-prefix.mjs), so
// liveworkspace.app serves them at the same path. Locally the dev server serves the prefix itself.
const ASSET_PREFIX = '/_liveworkspace';

const nextConfig: NextConfig = {
  ...liveworkspaceNextConfig({ exportInDev: false }),
  assetPrefix: ASSET_PREFIX,
  transpilePackages: [
    '@livediagram/ui',
    '@liveworkspace/ui',
    '@livediagram/api-schema',
    '@liveplanner/ui',
    '@liveplanner/api-schema',
    '@liveplanner/items',
    '@livedocuments/ui',
    '@livedocuments/api-schema',
    '@livedesign/ui',
    '@livedesign/api-schema',
    '@livehuddle/api-schema',
    '@liveknowledge/api-schema',
    '@liveworkspace/account-menu',
    '@liveworkspace/auth-client',
    '@liveworkspace/comparisons',
    '@liveworkspace/explorer',
    '@liveworkspace/index-client',
    '@liveworkspace/sites',
    '@liveworkspace/status',
    '@liveworkspace/telemetry',
    '@liveworkspace/trusted-types',
    '@liveworkspace/workbench',
  ],
  ...(process.env.NODE_ENV === 'production'
    ? {}
    : {
        async rewrites() {
          // The help centre goes before the site's own files, as its route does in production. Its pages end in a slash
          // (it redirects /help/x to /help/x/) and the site drops one (/help/x/ to /help/x), so a page is forwarded
          // with its slash and a file (a last segment with a dot: its _next chunks, sitemap.xml) as it is; forwarded
          // bare, every help page redirected back and forth until the browser gave up.
          const beforeFiles = [
            { source: '/help', destination: `${HELP_DEV}/help/` },
            { source: '/help/:path(.*\\.[^/]+)', destination: `${HELP_DEV}/help/:path` },
            { source: '/help/:path*', destination: `${HELP_DEV}/help/:path*/` },
          ];
          const afterFiles = [
            { source: '/api/auth/:path*', destination: `${ACCOUNTS_DEV}/api/auth/:path*` },
            { source: '/api/account/:path*', destination: `${ACCOUNTS_DEV}/api/account/:path*` },
            // Only accounts' two discovery documents, as in production: security.txt is the site's own.
            {
              source: '/.well-known/:doc(openid-configuration|oauth-authorization-server)/:path*',
              destination: `${ACCOUNTS_DEV}/.well-known/:doc/:path*`,
            },
            {
              source: '/api/telemetry/:path*',
              destination: `${TELEMETRY_DEV}/api/telemetry/:path*`,
            },
            { source: '/api/index/:path*', destination: `${INDEX_DEV}/api/index/:path*` },
            // Every app's item previews (liveworkspace/docs/specs/006-media/previews.md), from the media Worker.
            { source: '/api/previews/:path*', destination: `${MEDIA_DEV}/api/previews/:path*` },
            // A walkthrough's public link (/walkthrough?c=): the media Worker's shared door.
            {
              source: '/api/media/walkthroughs/shared/:path*',
              destination: `${MEDIA_DEV}/api/media/walkthroughs/shared/:path*`,
            },
            {
              source: '/api/community/:path*',
              destination: `${COMMUNITY_DEV}/api/community/:path*`,
            },
            // The status page's stored history (liveworkspace/docs/specs/009-status/status.md); `:path*` takes /api/status itself too.
            { source: '/api/status/:path*', destination: `${STATUS_DEV}/api/status/:path*` },
            { source: '/api/drive/:path*', destination: `${DRIVE_DEV}/api/drive/:path*` },
            // Subscriptions (liveworkspace/docs/specs/019-subscription/subscription.md), from their own Worker.
            {
              source: '/api/subscription/:path*',
              destination: `${SUBSCRIPTION_DEV}/api/subscription/:path*`,
            },
          ];
          return { beforeFiles, afterFiles, fallback: [] };
        },
      }),
};

export default nextConfig;
