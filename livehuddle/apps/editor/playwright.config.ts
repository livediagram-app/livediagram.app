import { defineConfig, devices } from '@playwright/test';
import { SCENE_DRAW_KEY } from './lib/workbench-keys';

// E2E smoke suite (docs/specs/003-system-architecture/e2e-smoke.md). Chromium only; deliberately small. Runs
// against the real production build + api worker + liveworkspace's local index (scripts/e2e-stack.mjs; the
// default stack's index on :8519),
// or a developer's already-running `pnpm dev` stack when one is up
// (reuseExistingServer below).
const isCI = !!process.env.CI;
const CI_WORKERS = 4;
// The signed-in specs (e2e/signed-in/, docs/specs/003-system-architecture/e2e-smoke.md) need
// the signed-in export (`pnpm build:signed-in`). They run as their own invocation
// (`pnpm test:e2e:signed-in`) on their own ports, so a guest stack already up on :3502 is never
// mistaken for it.
const signedIn = process.env.E2E_SIGNED_IN === '1';
// Every port in livehuddle's own block (3500 onward, the root AGENTS.md), its Workers' on 9xxx beside the dev api's
// 9087, so a livediagram suite running on the same machine never collides with these.
const SIGNED_IN_PORTS = {
  live: '3515',
  api: '9115',
  marketing: '3516',
  index: '9117',
  media: '9116',
};
const BASE_URL =
  process.env.E2E_BASE_URL ??
  (signedIn ? `http://localhost:${SIGNED_IN_PORTS.live}` : 'http://localhost:3502');
const runName = signedIn ? '-signed-in' : '';

export default defineConfig({
  testDir: './e2e',
  // Playwright runs the `.spec.ts` files; the `.test.ts` beside them are Vitest unit tests of pure helpers
  // (vitest.config.ts excludes `e2e/**/*.spec.ts`, the other half of this split).
  testMatch: /\.spec\.ts$/,
  // Each invocation keeps its own artefacts: a run clears its output folder when it starts.
  outputDir: `test-results${runName}`,
  // The whole point is the smoke alarm, not a slow exhaustive suite:
  // fail fast rather than burn CI minutes on a hung run.
  timeout: 30_000,
  expect: { timeout: 10_000 },
  // Every test opens a fresh browser context, so a fresh guest owner with its own documents; tests
  // share the stack but never its data, and run in parallel everywhere. CI pins one worker per
  // vCPU of the GitHub runner.
  fullyParallel: true,
  workers: isCI ? CI_WORKERS : undefined,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // Each invocation keeps its own report, so the signed-in run never overwrites the smoke suite's.
  reporter: isCI
    ? [
        ['github'],
        ['list'],
        [
          'html',
          {
            open: 'never',
            outputFolder: `playwright-report${runName}`,
          },
        ],
      ]
    : [['list']],
  use: {
    baseURL: BASE_URL,
    trace: isCI ? 'retain-on-first-failure' : 'on-first-retry',
    // Every context starts with Real 3D's drawing switched off (e2e-smoke.md "The browser draws 3D in software, so the
    // suite draws it only where a spec needs it"); a spec that tests the drawing opts back in with DRAWN_SCENE
    // (e2e/fixtures.ts). A context a spec opens itself takes this too.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(BASE_URL).origin,
          localStorage: [{ name: SCENE_DRAW_KEY, value: 'off' }],
        },
      ],
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      // The signed-in and sites suites need their own builds and stacks; see below.
      testIgnore: [
        /signed-in\//,
        /perf\//,
        /optical-audit-sites\.spec\.ts/,
        /marketing-header-fit\.spec\.ts/,
      ],
    },
    // The optical audit of the help centre, telemetry dashboard, Community and marketing site, and the marketing
    // header's phone fit: the suites that need their builds, so CI gives them their own job and the shards build
    // only live (docs/specs/003-system-architecture/e2e-smoke.md "When it runs").
    {
      name: 'sites',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /(optical-audit-sites|marketing-header-fit)\.spec\.ts/,
    },
    ...(signedIn
      ? [
          {
            name: 'signed-in',
            use: { ...devices['Desktop Chrome'] },
            testMatch: /signed-in\/.*\.spec\.ts/,
          },
        ]
      : []),
    // Opt-in (E2E_PERF=1, pnpm perf:canvas): the canvas performance probe
    // (docs/specs/008-canvas/canvas-performance.md "Measuring"). Reports against the budget and never
    // fails on a miss; it runs by hand, never in CI.
    ...(process.env.E2E_PERF === '1'
      ? [
          {
            name: 'perf',
            use: {
              ...devices['Desktop Chrome'],
              colorScheme: 'dark' as const,
              // Playwright's trace snapshots the page before and after every call: work the probe would count.
              trace: 'off' as const,
              // The probe measures the scene drawn.
              storageState: { cookies: [], origins: [] },
            },
            testMatch: /perf\/.*\.perf\.ts/,
            // One long measurement: a retry would only run it all again (and double the time).
            retries: 0,
          },
        ]
      : []),
  ],
  webServer: {
    command: 'node ../../scripts/e2e-stack.mjs',
    url: BASE_URL,
    // Locally: reuse a running `pnpm dev`. In CI: always boot the stack
    // script fresh (there is no dev to reuse).
    reuseExistingServer: !isCI,
    timeout: 180_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: signedIn
      ? {
          E2E_EDITOR_OUT: '.next/out-signed-in',
          // The Explorer at /explorer, built to read the same session (liveworkspace/apps/site build:e2e).
          E2E_WORKSPACE_SITE_OUT: '.next/out-e2e',
          E2E_EDITOR_PORT: SIGNED_IN_PORTS.live,
          E2E_API_PORT: SIGNED_IN_PORTS.api,
          E2E_MARKETING_PORT: SIGNED_IN_PORTS.marketing,
          E2E_INDEX_PORT: SIGNED_IN_PORTS.index,
          E2E_MEDIA_PORT: SIGNED_IN_PORTS.media,
        }
      : {},
  },
});
