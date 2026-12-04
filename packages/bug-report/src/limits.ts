// Every number Report a Bug works to (liveworkspace/docs/specs/007-community/bug-reports.md; blueprint
// bug-reports.md "Constants"), named once for the dialog, the browser's queue and the Community route alike.

export const BUG_REPORT_TITLE_MAX = 120;
export const BUG_REPORT_DESCRIPTION_MAX = 4_000;
// RFC 5321's longest path.
export const BUG_REPORT_EMAIL_MAX = 254;
export const BUG_REPORT_PAGE_URL_MAX = 2_000;
export const BUG_REPORT_BROWSER_MAX = 120;
export const BUG_REPORT_VERSION_MAX = 64;
// The redacted screenshot, decoded: well under the media service's image cap, and small enough to keep offline.
export const BUG_REPORT_SCREENSHOT_BYTES_MAX = 1_500_000;
// The whole JSON body: the screenshot as base64 (4 bytes for every 3) and the text beside it.
export const BUG_REPORT_BODY_BYTES_MAX = 2_200_000;
// The screenshot's long side, in pixels.
export const BUG_REPORT_SCREENSHOT_EDGE_MAX = 1_600;
// The pixelation block over pictures, videos and canvases: no glyph of 16 px survives it.
export const BUG_REPORT_REDACT_BLOCK_PX = 16;
// Reports one browser keeps while offline.
export const BUG_REPORT_QUEUE_MAX = 3;
export const BUG_REPORT_QUEUE_KEY = 'liveworkspace:bug-reports:queue';
// The path under the Community service's base (`…/api/community`).
export const BUG_REPORT_PATH = '/bug-reports';
