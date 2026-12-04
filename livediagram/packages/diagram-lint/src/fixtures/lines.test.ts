import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  anchorsClearOfBoxes,
  labelsOffLines,
  layoutGraph,
  widenToLabels,
  type Element,
  type GraphInput,
} from '@livediagram/document';
import { lintTab } from '../lint';

// Round 7's runs (labels and lines), linted as the agent's tab was drawn and as the MCP now draws it
// (docs/specs/015-api/mcp-server.md §4.7 "A label keeps off other lines", "A line keeps out from behind boxes").
const read = (name: string): unknown =>
  JSON.parse(readFileSync(join(__dirname, 'lines', name), 'utf8'));
const lint = (elements: Element[]) => lintTab({ elements, layers: [] }, { log: () => {} }).findings;
const codes = (elements: Element[], code: string) => lint(elements).filter((f) => f.code === code);

describe('labels and lines', () => {
  it("b06: the crossing associations' names are no longer struck", () => {
    const drawn = widenToLabels(read('b06-library-classes.json') as Element[]);
    expect(codes(drawn, 'label-collision')).toHaveLength(2);
    expect(codes(labelsOffLines(drawn), 'label-collision')).toHaveLength(0);
  });

  it('b12: no label by the leaderboard is struck', () => {
    expect(
      codes(layoutGraph(read('b12-game-backend.json') as GraphInput), 'label-collision'),
    ).toHaveLength(0);
  });

  it('b14: S3 to dbt runs clear of Snowflake, and the advice never was a diagonal', () => {
    const drawn = widenToLabels(read('b14-data-pipeline.json') as Element[]);
    const [behind] = codes(drawn, 'arrow-behind-box');
    expect(behind?.message).toBe('s3→dbt passes behind snow');
    // A straight line from S3's foot to dbt's side runs diagonally across the frames: never offered.
    expect(behind?.fix).not.toMatch(/line=straight/);
    expect(codes(anchorsClearOfBoxes(drawn), 'arrow-behind-box')).toHaveLength(0);
  });
});
