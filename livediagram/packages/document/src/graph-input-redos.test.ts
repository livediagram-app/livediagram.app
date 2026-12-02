import { describe, expect, it } from 'vitest';
import { cpuGrowthRatio, cpuMsOf, cpuRatioCeiling } from '@liveworkspace/vitest-config/cpu-time';
import { capLabel } from './graph-input';
import { parseMermaid } from './mermaid';
import { decodeLabel } from './mermaid-shared';
import { readFlowchartHeader, readInlineLabel } from './mermaid-scan';

// Untrusted text reaches the label cap and the Mermaid parser from any API token: a changeset's
// `replace` compiles graph and Mermaid input inside the api worker
// (docs/specs/024-agents/agent-changesets.md). Every pass over it must stay linear: a pattern that
// backtracks over a long run of one character (spaces, brackets, dashes, quotes) turns one request
// into seconds of CPU. Each sample is fed with such a run inserted at every token boundary, and
// the slowest cases are timed again at four times the length: linear work grows about four times,
// quadratic work sixteen.

const RUN = 20_000;
// Four times the text, under eight times the CPU.
const RATIO_CEILING = cpuRatioCeiling(8);
// The sweeps time a few hundred inputs of tens of thousands of characters: under a second here, but over vitest's 5 s
// default on a loaded CI runner under coverage (5.3 s, main 2026-10-14), so each has room. Linearity is what the test
// holds, by growth, not by this limit.
const TIMEOUT_MS = 30_000;
const FILLS = [' ', '(', '[', '-', '.', '=', '"', ',', '|', '{'];

type Case = { build: (n: number) => string };

function cases(samples: string[], prefix = ''): Case[] {
  return samples.flatMap((sample) => {
    const gaps = [0, ...[...sample.matchAll(/\s/g)].map((m) => m.index), sample.length];
    return gaps.flatMap((at) =>
      FILLS.map((fill) => ({
        build: (n: number) =>
          prefix + sample.slice(0, at) + fill.repeat(n) + 'x' + sample.slice(at),
      })),
    );
  });
}

// The CPU time of `run` over `text`: wall-clock time also counts waiting for a core while other suites run, which
// read as growth under CI coverage (cpu-time.js).
const timeOf = (text: string, run: (text: string) => unknown): number =>
  cpuMsOf(() => void run(text));

// The least CPU a sample of the smaller text takes: its run repeats until then, so the timer's noise reads small.
const SAMPLE_MS = 2;

// The sweep only picks the three slowest cases, so one timing each will do. Each is then timed for
// growth at two and eight times the sweep's length, the texts built outside the timing, a sample
// repeating the run as often as the smaller needs for SAMPLE_MS, and both sizes warmed and then timed in turns
// (cpuGrowthRatio), so noise cannot read as growth. Never past eight: at sixteen the largest input,
// over a million characters, is past a cliff in V8's memory handling (the same linear scan took 3.2
// times the CPU for twice the text there), so four times the text cost seven to nine times the CPU
// (median 6.9, worst 9.0 of 20 runs) against the ceiling of 8. Two to eight measures 4.1 (worst 4.7),
// and a quadratic scan still reads 16.
function expectLinear(all: Case[], run: (text: string) => unknown): void {
  const slowest = all
    .map((c) => ({ c, ms: timeOf(c.build(RUN), run) }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, 3);
  for (const { c } of slowest) {
    const [small, large] = [c.build(RUN * 2), c.build(RUN * 8)];
    run(small);
    const runs = Math.ceil(SAMPLE_MS / Math.max(timeOf(small, run), 0.01));
    const sample = (text: string) => () =>
      cpuMsOf(() => {
        for (let i = 0; i < runs; i += 1) run(text);
      });
    expect(
      cpuGrowthRatio(sample(small), sample(large), { ceiling: RATIO_CEILING }),
      c.build(8),
    ).toBeLessThan(RATIO_CEILING);
  }
}

describe('untrusted graph text stays linear', () => {
  it('caps a label in linear time whatever it repeats', { timeout: TIMEOUT_MS }, () => {
    const samples = [
      'Web client (React SPA served from the CDN) for customers',
      'Orders service, which creates orders; and more.',
      'A [bracketed] aside, then words to cut at a boundary',
    ];
    expectLinear(cases(samples), (t) => capLabel(t));
    expectLinear([{ build: (n) => `${'a'.repeat(n)} ${'() '.repeat(n)}` }], (t) => capLabel(t));
  });

  it('parses a flowchart in linear time whatever a line repeats', { timeout: TIMEOUT_MS }, () => {
    const lines = [
      'graph TD',
      'A["Start"] -- yes --> B(Done)',
      'A -. maybe .-> C{Check}',
      'A == strong ==> D[(Store)]',
      'A--tight-->B--more---C',
      'A-.tight.->C',
      'A==tight==>D',
      'A--B--C--D',
      'B -->|label| C',
      'C & D --> E',
      'subgraph s1 [Title]',
      'click A href "https://example.com"',
      'E@{ shape: stadium, label: "Hi" }',
    ];
    expectLinear(cases(lines, 'graph TD\n'), (t) => parseMermaid(t));
    expectLinear([{ build: (n) => `graph${' '.repeat(n)}x\nA --> B` }], (t) => parseMermaid(t));
    // A chain of tight hops whose labels never close: each hop's scan stops at the next `--`.
    expectLinear([{ build: (n) => `graph TD\nA${'--b c'.repeat(n)}` }], (t) => parseMermaid(t));
  });

  it(
    'parses state and ER diagrams in linear time whatever a line repeats',
    { timeout: TIMEOUT_MS },
    () => {
      const state = ['[*] --> Idle', 'Idle --> Busy : start work', 'state "Long name" as L'];
      const er = ['CUSTOMER ||--o{ ORDER : places', 'ORDER { string id PK "the id" }'];
      expectLinear(cases(state, 'stateDiagram-v2\n'), (t) => parseMermaid(t));
      expectLinear(cases(er, 'erDiagram\n'), (t) => parseMermaid(t));
    },
  );
});

// The scans read exactly as the patterns they replaced, checked against those patterns on short
// generated strings, where the patterns are safe: the oracles.
function* generated(alphabet: string[], count: number, seed = 7): Generator<string> {
  for (let n = 0; n < count; n += 1) {
    let text = '';
    const length = 4 + (n % 40);
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      text += alphabet[seed % alphabet.length];
    }
    yield text;
  }
}

describe('the linear scans read exactly as the patterns they replaced', () => {
  it('caps labels as before', () => {
    const oracle = (text: string, max = 40) => {
      const whole = text.replace(/\s+/g, ' ').trim();
      if (whole.length <= max) return { label: whole, cut: false };
      const clean = whole.replace(/\s*[([][^)\]]*[)\]]/g, '').trim() || whole;
      if (clean.length <= max) return { label: clean, cut: true };
      const clause =
        /\s(?:which|that|who|whom|whose|where|when|for|to|with|by|holding|sending|serving|served|handling|storing|running|using|used|responsible)\s/i.exec(
          clean,
        );
      if (clause) {
        const head = clean.slice(0, clause.index).replace(/[\s,;:.-]+$/, '');
        if (head.length <= max && head.includes(' ')) return { label: head, cut: true };
      }
      const room = clean.slice(0, max - 1);
      const space = room.lastIndexOf(' ');
      const head = space > max * 0.5 ? room.slice(0, space) : room;
      return { label: `${head.replace(/[\s,;:.-]+$/, '')}…`, cut: true };
    };
    const alphabet = [
      'a',
      'b',
      ' ',
      ' ',
      '(',
      ')',
      '[',
      ']',
      ',',
      '.',
      '-',
      ';',
      ':',
      '\t',
      'for',
      'which',
    ];
    for (const text of generated(alphabet, 3000)) {
      const long = text.repeat(3);
      expect(capLabel(long, 40), JSON.stringify(long)).toEqual(oracle(long));
    }
  });

  it('reads flowchart headers as before', () => {
    const pattern = /^\s*(?:flowchart|graph)\b\s*([A-Za-z]{2})?\s*$/i;
    const alphabet = ['graph', 'flowchart', 'Graph', ' ', '\t', 'TD', 'LR', 'x', 'abc', '-', 'g'];
    for (const text of generated(alphabet, 3000)) {
      const m = pattern.exec(text);
      expect(readFlowchartHeader(text), JSON.stringify(text)).toBe(m ? (m[1] ?? '') : null);
    }
  });

  it('reads inline edge labels as before', () => {
    // An optional start marker (`<`, `o`, `x`) right before the opener.
    const forms = [
      { re: /^\s*([<ox])?--\s+(.+?)\s+(-{2,})([>ox])?/, line: 'solid' },
      { re: /^\s*([<ox])?-\.\s+(.+?)\s+\.+(-)([>ox])?/, line: 'dashed' },
      { re: /^\s*([<ox])?==\s+(.+?)\s+(={2,})([>ox])?/, line: 'thick' },
    ] as const;
    const oracle = (s: string) => {
      for (const { re, line } of forms) {
        const m = re.exec(s);
        if (m)
          return {
            label: m[2]!,
            ...(m[1] ? { lead: m[1] } : {}),
            ...(m[4] ? { trail: m[4] } : {}),
            line,
            length: m[0].length,
          };
      }
      return null;
    };
    const alphabet = [' ', ' ', '--', '-.', '==', '-', '.', '=', '>', 'o', 'x', 'yes', 'a b', '\t'];
    let matched = 0;
    for (const text of generated(alphabet, 6000, 11)) {
      const expected = oracle(text);
      if (expected) matched += 1;
      expect(readInlineLabel(text), JSON.stringify(text)).toEqual(expected);
    }
    // The generator reaches the matching cases, not only the refusals.
    expect(matched).toBeGreaterThan(50);
    expect(decodeLabel(readInlineLabel('-- yes -->')!.label)).toBe('yes');
    expect(readInlineLabel(' <-- both -->')).toEqual(oracle(' <-- both -->'));
    expect(readInlineLabel(' <-- both -->')).toMatchObject({ lead: '<', trail: '>' });
  });
});
