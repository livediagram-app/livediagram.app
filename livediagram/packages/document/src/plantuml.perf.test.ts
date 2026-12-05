// The PlantUML import's speed (docs/specs/020-import-export/plantuml-import.md "Limits and cost"): a 500-line file of
// each kind reads within 50 ms of CPU (measured 2026-12-05: 0.7 to 2.7 ms), a 500-line sequence reads and lays out
// within 50 ms (13.5 ms), a 500-line component diagram reads and lays out within its budget, and lines built to make a
// backtracking reader stall (long runs of spaces, dashes, brackets, quotes) read in linear time.
import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuLeastMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { readPlantUml } from './plantuml';
import { layoutGraph } from './graph-input';

const uml = (lines: string[]) => `@startuml\n${lines.join('\n')}\n@enduml\n`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// 500 lines each, the shapes real files have.
const FILES: Record<string, string> = {
  sequence: uml([
    ...range(20).map((i) => `participant P${i}`),
    ...range(100).map((i) => `P${i % 20} -> P${(i + 1) % 20} ++ : call ${i}`),
    ...range(100).map((i) => `P${(i + 1) % 20} --> P${i % 20} -- : reply ${i}`),
    ...range(80).map((i) => `== divider ${i} ==`),
    ...range(200).map((i) => `' comment ${i}`),
  ]),
  class: uml(
    range(100).flatMap((i) => [
      `class C${i} {`,
      `  +id${i} : UUID`,
      `  +run${i}() : void`,
      '}',
      `C${i} <|-- C${(i + 1) % 100}`,
    ]),
  ),
  component: uml([
    ...range(25).flatMap((p) => [
      `package P${p} {`,
      ...range(8).map((i) => `  [Service ${p}-${i}] as S${p}_${i}`),
      '}',
    ]),
    ...range(250).map((i) => `S${i % 25}_${i % 8} --> S${(i + 3) % 25}_${(i + 5) % 8} : call ${i}`),
  ]),
  activity: uml([
    'start',
    ...range(83).flatMap((i) => [
      `:Step ${i};`,
      `if (Check ${i}?) then (yes)`,
      `  :Yes ${i};`,
      'else (no)',
      `  :No ${i};`,
      'endif',
    ]),
    'stop',
  ]),
};

describe('readPlantUml speed', () => {
  it.each(Object.keys(FILES))('reads a 500-line %s file within 50 ms of CPU', (kind) => {
    const text = FILES[kind]!;
    expect(text.split('\n').length).toBeGreaterThanOrEqual(500);
    const read = readPlantUml(text);
    expect(read.ok && read.kind).toBe(kind);
    expect(cpuLeastMsOf(() => readPlantUml(text))).toBeLessThan(cpuBudgetMs(50));
  });

  it('reads and lays out a 500-line sequence diagram within 50 ms of CPU', () => {
    const text = FILES.sequence!;
    const run = () => {
      const read = readPlantUml(text);
      if (read.ok) layoutGraph(read.graph, { wholeLabels: true });
    };
    expect(cpuLeastMsOf(run, 3)).toBeLessThan(cpuBudgetMs(50));
  });

  // The layout is the one a Mermaid flowchart of the same size takes (graph-input.ts), not the reader's.
  it('reads and lays out a 500-line component diagram within its budget', () => {
    const text = FILES.component!;
    const run = () => {
      const read = readPlantUml(text);
      if (read.ok) layoutGraph(read.graph, { wholeLabels: true });
    };
    expect(cpuLeastMsOf(run, 3)).toBeLessThan(cpuBudgetMs(LAYOUT_BUDGET_MS));
  });

  // Lines a backtracking pattern would stall on: each must still read in linear time.
  it.each([
    ['spaces', `A${' '.repeat(50_000)}-> B`],
    ['dashes', `A ${'-'.repeat(50_000)}`],
    ['dots', `[A] ${'.'.repeat(50_000)}x`],
    ['brackets', `A -${'['.repeat(50_000)}`],
    ['quotes', `"${'"'.repeat(50_000)}`],
    ['colons', `:${':'.repeat(50_000)}`],
    ['parens', `if ${'('.repeat(50_000)}`],
    ['stereotypes', `class A ${'<<'.repeat(25_000)}`],
    ['block comment', `/'${"'".repeat(50_000)}`],
    ['lane bars', `|${'|'.repeat(50_000)}`],
  ])('reads a worst-case line of %s in linear time', (_, line) => {
    const text = uml([line, 'A -> B']);
    expect(cpuLeastMsOf(() => readPlantUml(text), 3)).toBeLessThan(cpuBudgetMs(200));
  });
});

// Measured 2026-12-05 at 173 ms for its 200 boxes and 250 lines (best of three); see the spec's "Limits and cost".
const LAYOUT_BUDGET_MS = 500;
