// POST /api/community/bug-reports (liveworkspace/docs/specs/007-community/bug-reports.md "Sending"; blueprint
// bug-reports.md "Interfaces and contracts", "Security and trust"): a bug report from an app's own page, filed as a
// Bug Report card in the deployment's plan. In order: configured, from an app's page, within the network's budget,
// the body capped and checked, the person (an account's email from its token, never the body), within the
// account's budget, then the card. Nothing is kept here; the logs name the outcome and the app, never what was said.
import {
  BUG_REPORT_BODY_BYTES_MAX,
  BUG_REPORT_SCREENSHOT_BYTES_MAX,
  readBugReport,
  screenshotBytes,
  type BugReport,
  type BugReportApp,
} from '@liveworkspace/bug-report';
import { communityAppOfOrigin, communityNetwork } from '@liveworkspace/community';
import { imageDimensions, sniffImageType } from '@liveworkspace/media';
import { readCappedBody } from '@liveworkspace/api-kit/request-body';
import { isLocalhostOrigin } from '@liveworkspace/index-app/worker-http';
import type { Env } from '../env';
import { json } from '../http';
import { clientIp } from '../network';
import { accountOf } from '../forum/account';
import { bugReportConfig } from './config';
import { fileBugReport } from './work-tracker';

const refuse = (status: number, error: string, field?: string) =>
  json(field ? { error, field } : { error }, { status });

// The app whose page sent it, by its Origin: an app's own site, or (in development) a localhost page, which may speak
// for any app ('any'). Null for every other page.
function senderApp(request: Request, env: Env): BugReportApp | 'any' | null {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  const app = communityAppOfOrigin(origin);
  if (app) return app.slice(0, -'.app'.length) as BugReportApp;
  return env.ENVIRONMENT === 'development' && isLocalhostOrigin(origin) ? 'any' : null;
}

async function withinBudget(env: Env, key: string): Promise<boolean> {
  if (!env.BUG_REPORT_RATE_LIMITER) return true;
  const { success } = await env.BUG_REPORT_RATE_LIMITER.limit({ key });
  return success;
}

async function readJson(request: Request): Promise<unknown | 'too_large' | null> {
  if (!request.body) return null;
  const bytes = await readCappedBody(
    request.body as ReadableStream<Uint8Array>,
    BUG_REPORT_BODY_BYTES_MAX,
  );
  if (!bytes) return 'too_large';
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  }
}

// The screenshot's bytes must be the picture its type says, by their first bytes, with a size its header gives (the
// media service needs it), and within the cap.
function screenshotRefusal(report: BugReport): Response | null {
  if (!report.screenshot) return null;
  const bytes = screenshotBytes(report.screenshot);
  if (bytes.byteLength > BUG_REPORT_SCREENSHOT_BYTES_MAX)
    return refuse(413, 'bug_report_too_large', 'screenshot');
  if (
    sniffImageType(bytes) !== report.screenshot.type ||
    !imageDimensions(bytes, report.screenshot.type)
  )
    return refuse(400, 'invalid_bug_report', 'screenshot');
  return null;
}

export async function handleBugReport(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return refuse(405, 'method_not_allowed');
  const config = bugReportConfig(env);
  if (!config) return refuse(503, 'bug_reports_unavailable');
  const sender = senderApp(request, env);
  if (!sender) {
    console.info('[bug-report] refused', { reason: 'origin' });
    return refuse(403, 'origin_not_allowed');
  }
  if (!(await withinBudget(env, `net:${communityNetwork(clientIp(request))}`)))
    return refuse(429, 'rate_limited');
  const raw = await readJson(request);
  if (raw === 'too_large') return refuse(413, 'bug_report_too_large');
  const read = readBugReport(raw);
  if (!read.ok) {
    console.info('[bug-report] refused', { reason: read.field });
    if (read.tooLarge) return refuse(413, 'bug_report_too_large', read.field);
    return refuse(400, 'invalid_bug_report', read.field);
  }
  // Outside development the page's own site names the app; the body's word is only a local page's.
  const report: BugReport = { ...read.report, app: sender === 'any' ? read.report.app : sender };
  const shotRefused = screenshotRefusal(report);
  if (shotRefused) return shotRefused;
  // An account's address is its token's, verified; a guest's typed one stands. A token that does not verify is a
  // signed-out sender, so their typed address (if any) is kept as theirs.
  const account = await accountOf(request, env);
  if (account) {
    if (!(await withinBudget(env, `acct:${account.userId}`))) return refuse(429, 'rate_limited');
    report.email = account.email;
  }
  const filed = await fileBugReport(config, report, Date.now());
  if (filed.ok) {
    console.info('[bug-report] sent', { app: report.app, screenshot: report.screenshot !== null });
    return json({ ok: true }, { status: 201 });
  }
  if (filed.reason === 'unavailable') {
    console.warn('[bug-report] unavailable', { app: report.app });
    return refuse(503, 'bug_reports_unavailable');
  }
  console.warn('[bug-report] not-saved', { step: filed.step, status: filed.status });
  return refuse(502, 'bug_report_not_saved');
}
