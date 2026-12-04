// The parts of a report beside its words, by the names of the Bug Report card type's fields
// (liveworkspace/docs/specs/007-community/bug-reports.md "Sending": Where it lands). A part the type has no field
// for is written under Details at the end of the card's description, so nothing is lost when the type changes.
import type { BugReport } from './report';

/** The card type's field names, in the order Details lists them. */
export const BUG_REPORT_FIELDS = [
  'Reporter Email',
  'App',
  'Page URL',
  'Browser',
  'App Version',
] as const;
export type BugReportFieldName = (typeof BUG_REPORT_FIELDS)[number];

/** The screenshot's field name: it holds the picture itself, so it is never a Details line. */
export const BUG_REPORT_SCREENSHOT_FIELD = 'Screenshot';

/** Each named part's value, empty ones left out. */
export function reportDetails(report: BugReport): Partial<Record<BugReportFieldName, string>> {
  const all: Record<BugReportFieldName, string> = {
    'Reporter Email': report.email ?? '',
    App: report.app,
    'Page URL': report.pageUrl,
    Browser: report.browser,
    'App Version': report.appVersion,
  };
  const out: Partial<Record<BugReportFieldName, string>> = {};
  for (const name of BUG_REPORT_FIELDS) if (all[name]) out[name] = all[name];
  return out;
}

/**
 * The card's description: the person's words, then a Details block naming each part in `unfiled` (those the card type
 * has no field for), one "Name: value" line each. Just the words when every part has its field.
 */
export function reportDescription(
  report: BugReport,
  unfiled: Partial<Record<BugReportFieldName, string>>,
): string {
  const lines = BUG_REPORT_FIELDS.filter((name) => unfiled[name]).map(
    (name) => `${name}: ${unfiled[name]}`,
  );
  if (lines.length === 0) return report.description;
  const details = ['Details', ...lines].join('\n');
  return report.description ? `${report.description}\n\n${details}` : details;
}
