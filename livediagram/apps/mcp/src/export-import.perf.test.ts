import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf, cpuMsOfAsync } from '@liveworkspace/vitest-config/cpu-time';
import { mermaidFromTab, renderElementsToSvg, type Tab } from '@livediagram/document';
import { excalidrawBuilder, excalidrawText } from '@livediagram/board-scene/excalidraw/fixtures';
import { drawioFile } from '@livediagram/drawio-import/build-test-file';
import { importedTabs } from './import-tab';

// docs/specs/024-agents/mcp-export-history-import.md "Cost": export and import of a 60-node, 59-edge diagram stay
// inside a CPU budget. The PNG step is resvg in WebAssembly, which plain node does not load; it is the same render
// every write's preview already pays. Measured 2026-12-02 (best of three): SVG 3.1 ms, Mermaid out 0.1 ms, Mermaid in
// 7.4 ms, Excalidraw in 2.9 ms; each budget is many times that, so it fails only on a real regression.
const NODES = 60;

// A chain of 60 Mermaid nodes, every tenth a decision with a side branch back, so layout has real work.
const MERMAID = [
  'flowchart LR',
  ...Array.from({ length: NODES - 1 }, (_, i) =>
    i % 10 === 9
      ? `  n${i}{Check ${i}} -->|yes| n${i + 1}[Step ${i + 1}]`
      : `  n${i}[Step ${i}] --> n${i + 1}[Step ${i + 1}]`,
  ),
].join('\n');

// 60 boxes in a grid, each bound to the next by an arrow, as Excalidraw saves them.
function excalidrawScene(): string {
  const b = excalidrawBuilder();
  const boxes = Array.from({ length: NODES }, (_, i) =>
    b.rectangle({ x: (i % 10) * 200, y: Math.floor(i / 10) * 150 }),
  );
  const labels = boxes.map((box, i) => b.label(box, `Step ${i}`));
  const arrows = boxes.slice(1).map((to, i) => {
    const from = boxes[i]!;
    return b.arrow(
      [
        [0, 0],
        [80, 0],
      ],
      { x: from.x! + 100, y: from.y! + 25 },
      { from, to },
    );
  });
  return excalidrawText([...boxes, ...labels, ...arrows], { type: 'excalidraw' });
}

const best = (run: () => void) => Math.min(...[0, 1].map(() => cpuMsOf(run)));
const bestAsync = async (run: () => Promise<unknown>) =>
  Math.min(await cpuMsOfAsync(run), await cpuMsOfAsync(run), await cpuMsOfAsync(run));
const arrowsOf = (tab: Tab | undefined) => tab?.elements.filter((e) => e.type === 'arrow') ?? [];

describe(`export and import of a ${NODES}-node diagram`, async () => {
  const imported = await importedTabs(MERMAID, 'mermaid', 't');
  if (!imported.ok) throw new Error(imported.error);
  const tab: Tab = imported.tabs[0]!;
  const scene = excalidrawScene();
  const drawio = { plain: drawioFile(NODES, false), compressed: drawioFile(NODES, true) };

  it('reads the diagram whole', async () => {
    expect(arrowsOf(tab)).toHaveLength(NODES - 1);
    for (const [text, format] of [
      [scene, 'excalidraw'],
      [drawio.plain, 'drawio'],
      [drawio.compressed, 'drawio'],
    ] as const) {
      const read = await importedTabs(text, format, 't');
      expect(read.ok && arrowsOf(read.tabs[0])).toHaveLength(NODES - 1);
    }
  });

  it(`exports SVG inside ${cpuBudgetMs(60)} ms of CPU`, () => {
    expect(best(() => void renderElementsToSvg(tab))).toBeLessThan(cpuBudgetMs(60));
  });

  it(`exports Mermaid inside ${cpuBudgetMs(20)} ms of CPU`, () => {
    expect(best(() => void mermaidFromTab(tab))).toBeLessThan(cpuBudgetMs(20));
  });

  it(`imports Mermaid inside ${cpuBudgetMs(100)} ms of CPU`, async () => {
    expect(await bestAsync(() => importedTabs(MERMAID, 'mermaid', 't'))).toBeLessThan(
      cpuBudgetMs(100),
    );
  });

  it(`imports Excalidraw inside ${cpuBudgetMs(60)} ms of CPU`, async () => {
    expect(await bestAsync(() => importedTabs(scene, 'excalidraw', 't'))).toBeLessThan(
      cpuBudgetMs(60),
    );
  });

  it(`imports draw.io, plain or compressed, inside ${cpuBudgetMs(100)} ms of CPU`, async () => {
    for (const text of [drawio.plain, drawio.compressed]) {
      expect(await bestAsync(() => importedTabs(text, 'drawio', 't'))).toBeLessThan(
        cpuBudgetMs(100),
      );
    }
  });
});
