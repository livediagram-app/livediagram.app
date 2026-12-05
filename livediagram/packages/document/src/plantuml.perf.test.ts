// The PlantUML import's speed (docs/specs/020-import-export/plantuml-import.md "Limits and cost"): a 500-line file of
// each kind reads within 50 ms of CPU (measured 2026-12-05: 0.7 to 2.7 ms); the whole import of a 500-line sequence or
// class diagram within 50 ms, of a component or activity diagram within FLOW_LAYOUT_BUDGET_MS, growing with its size;
// and lines built to make a backtracking reader stall (long runs of spaces, dashes, brackets, quotes) read in linear
// time.
import { describe, expect, it } from 'vitest';
import {
  cpuBudgetMs,
  cpuGrowthRatio,
  cpuLeastMsOf,
  cpuMsOf,
  cpuRatioCeiling,
} from '@liveworkspace/vitest-config/cpu-time';
import { readPlantUml } from './plantuml';
import { layoutGraph } from './graph-input';

const uml = (lines: string[]) => `@startuml\n${lines.join('\n')}\n@enduml\n`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// Packages of eight services each, linked ten lines to a package.
function componentFile(packages: number) {
  return uml([
    ...range(packages).flatMap((p) => [
      `package P${p} {`,
      ...range(8).map((i) => `  [Service ${p}-${i}] as S${p}_${i}`),
      '}',
    ]),
    ...range(packages * 10).map(
      (i) => `S${i % packages}_${i % 8} --> S${(i + 3) % packages}_${(i + 5) % 8} : call ${i}`,
    ),
  ]);
}
// Steps each followed by a yes/no decision.
function activityFile(steps: number) {
  return uml([
    'start',
    ...range(steps).flatMap((i) => [
      `:Step ${i};`,
      `if (Check ${i}?) then (yes)`,
      `  :Yes ${i};`,
      'else (no)',
      `  :No ${i};`,
      'endif',
    ]),
    'stop',
  ]);
}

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
  component: componentFile(25),
  activity: activityFile(83),
};
// Half the size, for the growth check.
const HALF_FILES: Record<string, string> = {
  component: componentFile(12),
  activity: activityFile(41),
};

// The whole import as the editor runs it: read, then laid out.
function importOf(text: string) {
  const read = readPlantUml(text);
  if (read.ok) layoutGraph(read.graph, { wholeLabels: true });
}
const FLOW_LAYOUT_BUDGET_MS = 200;

describe('readPlantUml speed', () => {
  it.each(Object.keys(FILES))('reads a 500-line %s file within 50 ms of CPU', (kind) => {
    const text = FILES[kind]!;
    expect(text.split('\n').length).toBeGreaterThanOrEqual(500);
    const read = readPlantUml(text);
    expect(read.ok && read.kind).toBe(kind);
    expect(cpuLeastMsOf(() => readPlantUml(text))).toBeLessThan(cpuBudgetMs(50));
  });

  // The whole import, read and laid out as the editor, CLI and MCP lay it out. A sequence and a class diagram import
  // within 50 ms; a 200-box component diagram and a 334-step activity diagram take longer (measured 2026-12-05, least
  // of five: 67 and 100 ms), the shared flow layout's routing passes, each linear or near it, adding up. Their budget
  // is set over that, and the growth check below keeps any one pass from turning quadratic again.
  it.each([
    ['sequence', 50],
    ['class', 50],
    ['component', FLOW_LAYOUT_BUDGET_MS],
    ['activity', FLOW_LAYOUT_BUDGET_MS],
  ] as const)('reads and lays out a 500-line %s file within %i ms of CPU', (kind, budget) => {
    const text = FILES[kind]!;
    expect(cpuLeastMsOf(() => importOf(text))).toBeLessThan(cpuBudgetMs(budget));
  });

  // Twice the lines take about twice the time, not four times: no pass reads every line or box for every other.
  it.each(['component', 'activity'])(
    'lays out a %s file in time that grows with its size',
    (kind) => {
      const half = HALF_FILES[kind]!;
      const whole = FILES[kind]!;
      const ratio = cpuGrowthRatio(
        () => cpuMsOf(() => importOf(half)),
        () => cpuMsOf(() => importOf(whole)),
        { ceiling: cpuRatioCeiling(3.2) },
      );
      expect(ratio).toBeLessThan(cpuRatioCeiling(3.2));
    },
    // Several whole imports a side, timed by CPU: on a loaded runner the wall clock can pass vitest's default 5 s
    // while the CPU ratio stays well inside its ceiling.
    60_000,
  );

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
