import { describe, expect, it } from 'vitest';
import type { GraphInput } from '@livediagram/document';
import { lookLine, pickLook } from './look-picker';

// docs/specs/011-theme/style-guide.md "The look an agent leaves out".
const g = (graph: Partial<GraphInput>): GraphInput => ({ nodes: [], edges: [], ...graph });
const pick = (graph: Partial<GraphInput>, name?: string) =>
  pickLook(name, [{ graph: g(graph) }]).look.id;
const nodes = (...ids: string[]) => ids.map((id) => ({ id, label: id }));
const chain = (...ids: string[]) => ids.slice(1).map((to, i) => ({ from: ids[i]!, to }));

describe('pickLook by kind of diagram', () => {
  it('dresses a C4 graph, cloud icons and data stores as architecture', () => {
    expect(pick({ style: 'c4', nodes: nodes('a', 'b'), edges: chain('a', 'b') })).toBe(
      'architecture',
    );
    expect(
      pick({
        nodes: [
          { id: 'fn', label: 'Handler', icon: 'aws-lambda' },
          { id: 'db', label: 'Store', icon: 'postgresql', shape: 'cylinder' },
          { id: 'q', label: 'Queue', icon: 'kafka' },
        ],
        edges: chain('fn', 'db', 'q'),
      }),
    ).toBe('architecture');
  });

  it('dresses a sequence, state or class diagram as UML', () => {
    expect(pick({ style: 'sequence', nodes: nodes('a', 'b') })).toBe('uml');
    for (const mermaid of [
      'sequenceDiagram\n a->>b: hi',
      'stateDiagram-v2\n [*] --> A',
      'classDiagram\n A <|-- B',
    ])
      expect(pickLook(undefined, [{ mermaid }]).look.id).toBe('uml');
  });

  it('dresses an ER diagram or entities as a data model', () => {
    expect(pickLook(undefined, [{ mermaid: 'erDiagram\n A ||--o{ B : has' }]).look.id).toBe(
      'data-model',
    );
    expect(
      pickLook(undefined, [
        { elements: [{ id: 'e', type: 'shape', shape: 'entity', label: 'User' }] },
      ]).look.id,
    ).toBe('data-model');
  });

  it('dresses a mind map, a storm board and a retro by hand', () => {
    expect(pick({ style: 'mindmap', nodes: nodes('a', 'b'), edges: chain('a', 'b') })).toBe(
      'mind-map',
    );
    expect(pick({ style: 'storm', nodes: nodes('a') })).toBe('workshop');
    expect(pickLook('Sprint 12 retro', [{ elements: [] }]).look.id).toBe('workshop');
    const stickies = [1, 2, 3].map((i) => ({ id: `s${i}`, type: 'sticky', label: 'note' }));
    expect(pickLook(undefined, [{ elements: stickies }]).look.id).toBe('workshop');
    expect(pickLook(undefined, [{ template: 'retrospective', elements: [] }]).look.id).toBe(
      'workshop',
    );
  });

  it('dresses hand-drawn strokes as a draft', () => {
    expect(
      pickLook(undefined, [{ elements: [{ id: 'f', type: 'freehand', points: [] }] }]).look.id,
    ).toBe('draft');
  });

  it('dresses an org chart as business and a flowchart or lanes as a process', () => {
    expect(
      pick({
        style: 'tree',
        nodes: [
          { id: 'a', label: 'Ana', role: 'CEO' },
          { id: 'b', label: 'Bo', role: 'CTO' },
        ],
        edges: chain('a', 'b'),
      }),
    ).toBe('business');
    expect(
      pick({
        nodes: [...nodes('start', 'end'), { id: 'ok', label: 'OK?', shape: 'diamond' }],
        edges: chain('start', 'ok', 'end'),
      }),
    ).toBe('process');
    expect(pick({ style: 'lanes', nodes: nodes('a', 'b'), edges: chain('a', 'b') })).toBe(
      'process',
    );
    // A flow of plain boxes with nothing else to go on.
    expect(pick({ nodes: nodes('a', 'b'), edges: chain('a', 'b') })).toBe('process');
  });

  it('reads the words when the drawing says little', () => {
    expect(pick({ nodes: nodes('Ideas'), edges: [] }, 'Team brainstorm')).toBe('workshop');
    expect(pick({ nodes: nodes('Roots', 'Leaves') }, 'Garden sustainability plan')).toBe('nature');
  });

  it('keeps the plain look when nothing points anywhere', () => {
    expect(pickLook(undefined, [{ elements: [] }])).toEqual({
      look: expect.objectContaining({ id: 'everyday' }),
      reasons: [],
    });
  });

  it('counts every tab together, so one document wears one look', () => {
    const picked = pickLook('Platform', [
      { graph: g({ style: 'c4', nodes: nodes('a') }) },
      { graph: g({ nodes: nodes('x', 'y'), edges: chain('x', 'y') }) },
    ]);
    expect(picked.look.id).toBe('architecture');
    expect(picked.reasons).toContain('the C4 style');
  });
});

describe('lookLine', () => {
  const look = pickLook(undefined, [{ graph: g({ style: 'c4', nodes: nodes('a') }) }]);

  it('says the look, its parts, why, and how to change it', () => {
    expect(lookLine(look, {}, (id) => id.toUpperCase())).toBe(
      'architecture (steel, professional, INTER): the C4 style. Change it with style_document (theme, finish, font or style).',
    );
  });

  it('names the parts the call gave over the look’s, and a hand-drawn finish’s own face', () => {
    const workshop = pickLook('retro', [{ elements: [] }]);
    expect(lookLine(workshop, { theme: 'rose' }, (id) => id)).toMatch(
      /^workshop \(rose, marker, its marker lettering\): the words "retro"\./,
    );
    expect(lookLine(pickLook(undefined, []), {}, (id) => id)).toMatch(
      /^everyday \(brand, flexible, the default font\): nothing in it points to another look\./,
    );
  });
});
