// Where bug reports land (liveworkspace/docs/specs/007-community/bug-reports.md "Sending": Where it lands): the plan,
// the credential that writes to it, and the names of its card type and status, read from the Worker's env. Without
// the plan, the credential or liveplanner's address there is nowhere to land, and every report answers 503.
import type { Env } from '../env';

export type BugReportConfig = {
  plannerUrl: string;
  plan: string;
  key: string;
  type: string;
  status: string;
};

const DEFAULT_TYPE = 'Bug Report';
const DEFAULT_STATUS = 'Under Review';

// A backwards scan rather than /\/+$/, which backtracks on a long run of slashes.
function withoutTrailingSlash(raw: string): string {
  let end = raw.length;
  while (end > 0 && raw[end - 1] === '/') end -= 1;
  return raw.slice(0, end);
}

/** The deployment's configuration, or null when a part it needs is missing. */
export function bugReportConfig(
  env: Pick<
    Env,
    | 'BUG_REPORT_KEY'
    | 'BUG_REPORT_PLAN'
    | 'BUG_REPORT_TYPE'
    | 'BUG_REPORT_STATUS'
    | 'LIVEPLANNER_API_URL'
  >,
): BugReportConfig | null {
  const plannerUrl = withoutTrailingSlash(env.LIVEPLANNER_API_URL?.trim() ?? '');
  const plan = env.BUG_REPORT_PLAN?.trim() ?? '';
  const key = env.BUG_REPORT_KEY?.trim() ?? '';
  if (!plannerUrl || !plan || !key) return null;
  return {
    plannerUrl,
    plan,
    key,
    type: env.BUG_REPORT_TYPE?.trim() || DEFAULT_TYPE,
    status: env.BUG_REPORT_STATUS?.trim() || DEFAULT_STATUS,
  };
}
