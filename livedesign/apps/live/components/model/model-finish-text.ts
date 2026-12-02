// The words a finish is shown in (docs/specs/032-model/model-pages.md "The Part panel" Finish): its row's line, and
// the Finish section's summary.
import { FINISHES, finishSettings, type Part, type PartFinish } from '@livedesign/model-engine';

const PLACE = { sides: 'Sides', top: 'Top' } as const;
const RUNS = { level: 'Level', slant: 'Slanted' } as const;

/** Whether a texture runs one way, so it can be turned: Upright, Level or Slanted. */
export const steerable = (kind: PartFinish['kind']) =>
  kind === 'ribbed' || kind === 'fluted' || kind === 'wavy';

/** A finish's row line: where it goes, its depth and spacing, and which way it runs ("Sides · 0.8 mm, 3 mm apart"). */
export function finishLine(p: Pick<Part, 'size'>, f: PartFinish): string {
  const { depth, spacing } = finishSettings(p, f);
  const runs = steerable(f.kind) && f.direction ? ` · ${RUNS[f.direction]}` : '';
  return `${PLACE[f.on]} · ${depth} mm, ${spacing} mm apart${runs}`;
}

/** The Finish section's summary, folded: each finish by name ("Ribbed, Waffle on top"), or Smooth. */
export function finishSummary(list: readonly PartFinish[]): string {
  if (!list.length) return 'Smooth';
  return list.map((f) => `${FINISHES[f.kind].label}${f.on === 'top' ? ' on Top' : ''}`).join(', ');
}
