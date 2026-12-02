// The Import dialog's outcome of a draw.io tab import (docs/specs/020-import-export/drawio-import.md "The import
// report"): the shared report (@livediagram/drawio-import/report) when something changed, and the images report when
// images came along.
import type { ImportedPage } from '@livediagram/drawio-import/import';
import type { DrawioReport } from '@livediagram/drawio-import/notes';
import { drawioSceneReport } from '@livediagram/drawio-import/report';
import { importImageReportTotal, type ImportImageReport } from '@/lib/import-images';
import type { ImportOutcome } from '@/lib/import-tab';

/** The Import dialog's outcome: the report when something changed or images came along. */
export function drawioOutcome(
  report: DrawioReport,
  pages: readonly ImportedPage[],
  images?: ImportImageReport,
): ImportOutcome {
  const scene = drawioSceneReport(report, pages);
  const changed = scene.degraded.length > 0 || scene.skipped.length > 0;
  const withImages = !!images && importImageReportTotal(images) > 0;
  if (!changed && !withImages) return { status: 'done' };
  return {
    status: 'done',
    ...(changed ? { scene } : {}),
    ...(withImages ? { images } : {}),
  };
}
