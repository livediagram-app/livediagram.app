import { useEffect, useRef } from 'react';
import { Button } from '@livediagram/ui';
import { describeImportImageReport, type ImportImageReport as Report } from '@/lib/import-images';
import type { BoardSceneReport } from '@livediagram/board-scene/report';
import { BoardSceneReportList } from './BoardSceneReportList';
import { explorerHref } from '@liveworkspace/workbench/lib/explorer-href';

// How an import came across (docs/specs/020-import-export/import-image-pipeline.md "The report",
// docs/specs/020-import-export/board-scene.md "The report"): shown in the Import dialog in place
// of closing it, once the tab has changed. Calm by design: what landed, every rule that changed or
// dropped something, the boards that could not land, the images' counts, one sentence per image
// failure, and the way forward. Announced as a status; Done takes focus.
export function ImportImageReport({
  report,
  scene,
  failures,
  documents,
  libraries,
  title = 'Import complete',
  onDone,
}: {
  report?: Report;
  scene?: BoardSceneReport;
  failures?: { title: string; message: string }[];
  // The documents an import made, one per board, each opened from here.
  documents?: { id: string; name: string }[];
  // The shape libraries an import made, opened together on the Explorer's Shape libraries page.
  libraries?: { id: string; name: string }[];
  // The heading: an update from a tab's files says "Update complete".
  title?: string;
  onDone: () => void;
}) {
  const doneRef = useRef<HTMLButtonElement>(null);
  const images = report ? describeImportImageReport(report) : null;

  useEffect(() => {
    doneRef.current?.focus();
  }, []);

  return (
    <div role="status" data-testid="import-image-report">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      {scene ? (
        <div className="mt-2">
          <BoardSceneReportList report={scene} showLanded />
        </div>
      ) : null}
      {documents && documents.length > 0 ? (
        <LinkList
          label={documents.length === 1 ? 'New canvas:' : `${documents.length} new canvases:`}
          testId="import-documents"
          links={documents.map((d) => ({
            key: d.id,
            name: d.name,
            href: `/document/${encodeURIComponent(d.id)}`,
          }))}
        />
      ) : null}
      {libraries && libraries.length > 0 ? (
        <LinkList
          label={
            libraries.length === 1
              ? 'New shape library:'
              : `${libraries.length} new shape libraries:`
          }
          testId="import-libraries"
          links={libraries.map((l) => ({
            key: l.id,
            name: l.name,
            href: explorerHref('shape-libraries'),
          }))}
        />
      ) : null}
      {failures && failures.length > 0 ? (
        <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
          {failures.map((f, i) => (
            <li key={`${i}-${f.title}`} data-board-failure="">
              <span className="font-semibold">{f.title}</span> · {f.message}
            </li>
          ))}
        </ul>
      ) : null}
      {images ? (
        <>
          <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-200">
            {images.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {images.failures.length > 0 ? (
            <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {images.failures.map((f) => (
                <li key={f.failure} data-failure={f.failure}>
                  <span className="font-semibold tabular-nums">{f.count}</span> · {f.sentence}
                </li>
              ))}
            </ul>
          ) : null}
          {images.hint ? (
            <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{images.hint}</p>
          ) : null}
        </>
      ) : null}
      <div className="mt-5 flex justify-end">
        <Button ref={doneRef} variant="primary" size="md" onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}

// What an import made outside the open tab, each a link.
function LinkList({
  label,
  testId,
  links,
}: {
  label: string;
  testId: string;
  links: { key: string; name: string; href: string }[];
}) {
  return (
    <div className="mt-3">
      <p className="text-sm text-slate-700 dark:text-slate-200">{label}</p>
      <ul className="mt-1 space-y-1 text-sm" data-testid={testId}>
        {links.map((link) => (
          <li key={link.key}>
            <a
              href={link.href}
              className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:text-brand-200"
            >
              {link.name}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
