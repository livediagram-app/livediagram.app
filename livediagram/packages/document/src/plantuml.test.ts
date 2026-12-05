import { describe, expect, it } from 'vitest';
import { plantUmlNotes, readPlantUml, skippedPlantUmlLines, startsWithPlantUml } from './plantuml';
import { layoutGraph } from './graph-input';

const ok = (text: string) => {
  const read = readPlantUml(text);
  if (!read.ok) throw new Error(read.error);
  return read;
};
const uml = (body: string) => `@startuml\n${body}\n@enduml\n`;

describe('readPlantUml: which diagram', () => {
  it.each([
    ['Alice -> Bob: hi', 'sequence'],
    ['participant A\nA -> B', 'sequence'],
    ['class A\nA <|-- B', 'class'],
    ['interface Repo\nRepo : find()', 'class'],
    ['A <|-- B', 'class'],
    ['[Web] --> [Api]', 'component'],
    ['actor User\n(Login) <-- User', 'component'],
    ['[*] --> Idle\nIdle --> [*]', 'component'],
    ['(*) --> "First"', 'component'],
    ['start\n:Do it;\nstop', 'activity'],
    [':Hello;', 'activity'],
    ['|Lane|\n:x;', 'activity'],
  ])('%s reads as %s', (body, kind) => {
    expect(ok(uml(body)).kind).toBe(kind);
  });

  it('reads without @startuml, and only the first of several diagrams', () => {
    expect(ok('A -> B').kind).toBe('sequence');
    const read = ok(`${uml('A -> B')}\n${uml('C -> D')}\n${uml('E -> F')}`);
    expect(read.laterDiagrams).toBe(2);
    expect(plantUmlNotes(read).join(' ')).toContain('2 more');
  });

  it('refuses other @start kinds and empty text, naming what is read', () => {
    const mind = readPlantUml('@startmindmap\n* a\n@endmindmap');
    expect(mind.ok).toBe(false);
    if (!mind.ok) expect(mind.error).toContain('@startmindmap');
    expect(readPlantUml('@startuml\n@enduml').ok).toBe(false);
    expect(readPlantUml("@startuml\n' only a comment\nskinparam x y\n@enduml").ok).toBe(false);
  });

  it('tells PlantUML text by its first line', () => {
    expect(startsWithPlantUml("  \n' c\n@startuml\nA->B")).toBe(true);
    expect(startsWithPlantUml('graph TD\nA-->B')).toBe(false);
    expect(startsWithPlantUml('')).toBe(false);
    expect(startsWithPlantUml('\n\n')).toBe(false);
  });
});

describe('readPlantUml: comments, styling and the title', () => {
  it('drops comments and styling, keeps the title, reports includes and legends', () => {
    const read = ok(
      uml(
        [
          "' a comment",
          "/' a block",
          "comment '/",
          'skinparam monochrome true',
          'skinparam participant {',
          '  BackgroundColor red',
          '}',
          '<style>',
          'arrow { LineColor red }',
          '</style>',
          '!theme plain',
          '!include common.puml',
          'hide footbox',
          'title Checkout',
          'legend right',
          '  Some text',
          'endlegend',
          'header Page',
          'newpage',
          'A -> B: pay',
        ].join('\n'),
      ),
    );
    expect(read.graph.sequence?.title).toBe('Checkout');
    expect(read.skipped).toEqual([
      '!include common.puml',
      'legend right',
      'header Page',
      'newpage',
    ]);
  });

  it('reads a multi-line title and a block comment between statements', () => {
    const read = ok(uml("title\n  Line one\n  Line two\nend title\nA -> B /' inline '/ : x"));
    expect(read.graph.sequence?.title).toBe('Line one\nLine two');
  });
});

describe('readPlantUml: sequence', () => {
  it('reads participants, aliases and kinds', () => {
    const read = ok(
      uml(
        [
          'actor "End User" as U #pink',
          'participant API as "The API"',
          'database DB order 10',
          'participant Web <<front>>',
          'create participant Late',
          'create Later',
        ].join('\n') + '\nU -> API: call',
      ),
    );
    const ps = read.graph.sequence!.participants;
    expect(ps.map((p) => [p.id, p.label, p.actor ?? false])).toEqual([
      ['U', 'End User', true],
      ['API', 'The API', false],
      ['DB', 'DB', false],
      ['Web', 'Web', false],
      ['Late', 'Late', false],
      ['Later', 'Later', false],
    ]);
  });

  it('reads message arrows, activations and labels', () => {
    const read = ok(
      uml(
        [
          'A -> B ++ : call\\nnow',
          'B --> A -- : reply',
          'A ->> B: async',
          'A -\\ B',
          'A <- B: back',
          'A <-> B: both',
          'A -[#red]> B: red',
          'A ->x B',
          'A ->o B: circle',
          '"Long Name" -> B: quoted',
          'A->B:tight',
        ].join('\n'),
      ),
    );
    const items = read.graph.sequence!.items;
    expect(items[0]).toEqual({
      kind: 'message',
      from: 'A',
      to: 'B',
      label: 'call\nnow',
      style: 'call',
      activate: true,
    });
    expect(items[1]).toMatchObject({ from: 'B', to: 'A', style: 'reply', deactivate: true });
    expect(items[2]).toMatchObject({ style: 'async' });
    expect(items[3]).toMatchObject({ style: 'async' });
    expect(items[4]).toMatchObject({ from: 'B', to: 'A', label: 'back' });
    expect(items[5]).toMatchObject({ both: true });
    expect(items[6]).toMatchObject({ label: 'red', style: 'call' });
    expect(items[7]).toMatchObject({ from: 'A', to: 'B' });
    expect(items[8]).toMatchObject({ label: 'circle' });
    expect(items[9]).toMatchObject({ from: 'Long Name' });
    expect(items[10]).toMatchObject({ label: 'tight' });
    expect(read.skipped).toEqual([]);
  });

  it('reads activate, return, destroy and autonumber', () => {
    const read = ok(
      uml(
        [
          'autonumber',
          'A -> B: call',
          'activate B',
          'B -> C ++: deeper',
          'return done',
          'return ok',
          'return nothing open',
          'destroy C',
          'deactivate',
        ].join('\n'),
      ),
    );
    const seq = read.graph.sequence!;
    expect(seq.autonumber).toBe(true);
    expect(seq.items.slice(3, 5)).toEqual([
      { kind: 'message', from: 'C', to: 'B', label: 'done', style: 'reply', deactivate: true },
      { kind: 'message', from: 'B', to: 'A', label: 'ok', style: 'reply', deactivate: true },
    ]);
    expect(seq.items[5]).toEqual({ kind: 'deactivate', who: 'C' });
    expect(read.skipped).toEqual(['return nothing open', 'deactivate']);
  });

  it('reads notes, refs, fragments and boxes', () => {
    const read = ok(
      uml(
        [
          'participant A',
          'participant B',
          'note left of A : left',
          'note over A, B #yellow: both',
          'A -> B: m',
          'note right: by the target',
          'note left: by the sender',
          'hnote over A',
          '  two',
          '  lines',
          'end hnote',
          'note across: all',
          'ref over A, B : other diagram',
          'ref over A',
          '  long ref',
          'end ref',
          'box "Group" #eee',
          'participant C',
          'end box',
          'alt ok',
          '  A -> B: yes',
          'else fail',
          '  loop 3 times',
          '    A -> B: retry',
          '  end',
          'end',
          'group My group',
          'A -> C',
          'end',
          'opt unclosed',
          'A -> B',
          'note over Nobody',
        ].join('\n'),
      ),
    );
    const items = read.graph.sequence!.items;
    const notes = items.filter((i) => i.kind === 'note');
    expect(notes.map((n) => n.kind === 'note' && [n.placement, n.who, n.text])).toEqual([
      ['left', ['A'], 'left'],
      ['over', ['A', 'B'], 'both'],
      ['right', ['B'], 'by the target'],
      ['left', ['A'], 'by the sender'],
      ['over', ['A'], 'two\nlines'],
      ['over', ['A', 'B'], 'all'],
      ['over', ['A', 'B'], 'ref: other diagram'],
      ['over', ['A'], 'ref: long ref'],
      ['over', ['Nobody'], ''],
    ]);
    const shape = items.filter((i) => i.kind !== 'note' && i.kind !== 'message').map((i) => i.kind);
    expect(shape).toEqual([
      'fragment',
      'else',
      'fragment',
      'end',
      'end',
      'fragment',
      'end',
      'fragment',
      'end',
    ]);
    expect(read.skipped).toEqual(['box "Group" #eee']);
  });

  it('skips and counts dividers, delays and messages from outside', () => {
    const read = ok(
      uml(
        'A -> B\n== Setup ==\n...\n... 5 min ...\n|||\n||45||\n[-> A: in\nA ->] : out\nA -> B as C',
      ),
    );
    expect(read.skipped).toEqual([
      '== Setup ==',
      '...',
      '... 5 min ...',
      '[-> A: in',
      'A ->] : out',
      'A -> B as C',
    ]);
  });

  it('refuses a diagram past the sequence limits', () => {
    const many = Array.from({ length: 31 }, (_, i) => `participant P${i}`).join('\n');
    expect(readPlantUml(uml(`${many}\nP0 -> P1`)).ok).toBe(false);
    const long = Array.from({ length: 301 }, () => 'A -> B').join('\n');
    const read = readPlantUml(uml(long));
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.error).toContain('300');
  });

  it('refuses a sequence with no participants', () => {
    const read = readPlantUml(uml('== only a divider =='));
    expect(read).toEqual({
      ok: false,
      error: 'The PlantUML sequence diagram names no participants.',
    });
  });

  it('lays out as the sequence look', () => {
    const read = ok(uml('A -> B: hi\nB --> A: ok'));
    expect(read.graph.style).toBe('sequence');
    expect(layoutGraph(read.graph, { wholeLabels: true }).length).toBeGreaterThan(4);
  });
});

describe('readPlantUml: class', () => {
  // Relations into one class drawn with different heads each keep their own point on its side, so no two heads merge
  // and a label never sits on another's head.
  it('gives each kind of head into one class its own end point', () => {
    const r = ok(
      uml(
        [
          'package "Shop" {',
          '  abstract class Order {',
          '    +id: int',
          '  }',
          '  class Customer',
          '  class LineItem',
          '  class Invoice',
          '}',
          'Order <|-- Invoice',
          'Order *-- LineItem',
          'Customer "1" --> "*" Order : places',
        ].join('\n'),
      ),
    );
    const els = layoutGraph(r.graph, { wholeLabels: true });
    const order = els.find((e) => e.type === 'shape' && e.label?.includes('Order'))!;
    const into = els.filter(
      (e) => e.type === 'arrow' && e.to.kind === 'pinned' && e.to.elementId === order.id,
    );
    expect(into).toHaveLength(3);
    const points = into.map((a) =>
      a.type === 'arrow' && a.to.kind === 'pinned' ? a.to.anchor : '',
    );
    expect(new Set(points).size).toBe(3);
  });

  const read = ok(
    uml(
      [
        'title Shop',
        'package domain {',
        '  abstract class Item {',
        '    +id : UUID',
        '    --',
        '    {abstract} +price() : Money',
        '    String name',
        '  }',
        '  class Book extends Item implements Sellable, Shippable',
        '  interface Sellable',
        '  enum Status { NEW; PAID }',
        '  class "Order Line" as Line<T> <<entity>> #pink',
        '}',
        'class Order {',
        '}',
        'Order "1" *-- "many" Line : contains >',
        'Order o-- Customer',
        'Customer --> Address : lives at',
        'Order ..> Status',
        'Order -- Note',
        'Order -[hidden]- Book',
        'Order -up-> Book',
        'Order : +total() : Money',
        'note right of Order : the root',
        'note "floating" as N1',
        'hide empty members',
        'whatever this is',
      ].join('\n'),
    ),
  );
  const node = (id: string) => read.graph.nodes.find((n) => n.id === id)!;

  it('reads classes as records with their members', () => {
    expect(read.graph.title).toBe('Shop');
    expect(node('Item').label).toBe('«abstract» Item');
    expect(node('Item').fields).toEqual([
      { name: '+id', type: 'UUID' },
      { name: '+price()', type: 'Money' },
      { name: 'String name' },
    ]);
    expect(node('Status').fields).toEqual([{ name: 'NEW' }, { name: 'PAID' }]);
    expect(node('Sellable').label).toBe('«interface» Sellable');
    expect(node('Line').label).toBe('Order Line<T>');
    expect(node('Order').fields).toEqual([{ name: '+total()', type: 'Money' }]);
    expect(node('Order').note).toBe('the root');
  });

  it('reads relations with their UML ends', () => {
    const edge = (from: string, to: string) =>
      read.graph.edges.find((e) => e.from === from && e.to === to);
    expect(edge('Book', 'Item')).toEqual({ from: 'Book', to: 'Item', head: 'triangle-hollow' });
    expect(edge('Book', 'Sellable')).toMatchObject({ head: 'triangle-hollow', line: 'dashed' });
    expect(edge('Line', 'Order')).toEqual({
      from: 'Line',
      to: 'Order',
      head: 'diamond',
      label: 'contains (many to 1)',
    });
    expect(edge('Customer', 'Order')).toMatchObject({ head: 'diamond-hollow' });
    expect(edge('Customer', 'Address')).toEqual({
      from: 'Customer',
      to: 'Address',
      label: 'lives at',
    });
    expect(edge('Order', 'Status')).toEqual({ from: 'Order', to: 'Status', line: 'dashed' });
    expect(edge('Order', 'Note')).toEqual({ from: 'Order', to: 'Note', ends: 'none' });
    expect(read.graph.edges.filter((e) => e.from === 'Order' && e.to === 'Book')).toHaveLength(1);
  });

  it('frames packages and reports what it skipped', () => {
    expect(read.graph.groups).toEqual([
      {
        id: 'domain',
        label: 'domain',
        members: ['Item', 'Book', 'Sellable', 'Shippable', 'Status', 'Line'],
      },
    ]);
    expect(read.skipped).toEqual(['note "floating" as N1', 'whatever this is']);
  });

  it('reads `left to right direction` and lays out', () => {
    const lr = ok(uml('left to right direction\nclass A\nA <|-- B'));
    expect(lr.graph.direction).toBe('right');
    const els = layoutGraph(read.graph, { wholeLabels: true });
    expect(els.some((e) => e.type === 'arrow' && e.arrowheadShape === 'diamond')).toBe(true);
  });

  it('refuses a class diagram with nothing to draw', () => {
    expect(readPlantUml(uml('package p {\n}\nclass "unclosed'))).toEqual({
      ok: false,
      error: 'The PlantUML class diagram has no classes.',
    });
  });

  it('skips a package without a body, and a separator-only member', () => {
    const r = ok(uml('package lonely\nclass A {\n__ x __\n}\nA : ..'));
    expect(r.skipped).toEqual(['package lonely']);
    expect(r.graph.nodes[0]!.fields).toEqual([]);
  });
});

describe('readPlantUml: component and its kin', () => {
  it('reads elements, frames and links', () => {
    const read = ok(
      uml(
        [
          'left to right direction',
          'actor :Shopper: as S',
          'package "Front end" {',
          '  [Web App] as Web',
          '  component Mobile as "Mobile App"',
          '}',
          'node Server {',
          '  component [API] as Api',
          '  database "Orders DB" as DB {',
          '    [Table]',
          '  }',
          '}',
          'interface REST',
          '() GraphQL',
          'cloud CDN',
          'artifact app.jar',
          'together {',
          '  [A]',
          '  [B]',
          '}',
          'component Desc [',
          '  First line',
          '  Second line',
          ']',
          'S --> Web : browses',
          'Web ..> REST',
          'Mobile -[dashed]-> GraphQL',
          'REST - Api',
          'Api ==> DB : writes',
          'Api -[hidden]-> CDN',
          'Api -left-> CDN',
          'note right of Api : the core',
          'note on link : skipped',
          'something strange',
        ].join('\n'),
      ),
    );
    const node = (id: string) => read.graph.nodes.find((n) => n.id === id)!;
    expect(read.kind).toBe('component');
    expect(read.graph.direction).toBe('right');
    expect(node('S')).toMatchObject({ label: 'Shopper', shape: 'actor' });
    expect(node('Web').label).toBe('Web App');
    expect(node('Mobile').label).toBe('Mobile App');
    expect(node('REST').shape).toBe('circle');
    expect(node('GraphQL').shape).toBe('circle');
    expect(node('CDN').shape).toBe('cloud');
    expect(node('app.jar').shape).toBe('document');
    expect(node('Desc').label).toBe('First line\nSecond line');
    expect(node('Api').note).toBe('the core');
    expect(read.graph.groups?.map((g) => [g.id, g.members])).toEqual([
      ['Front end', ['Web', 'Mobile']],
      ['Server', ['Api', 'DB']],
      ['DB', ['Table']],
    ]);
    const edges = read.graph.edges;
    expect(edges).toContainEqual({ from: 'S', to: 'Web', label: 'browses' });
    expect(edges).toContainEqual({ from: 'Web', to: 'REST', line: 'dashed' });
    expect(edges).toContainEqual({ from: 'Mobile', to: 'GraphQL', line: 'dashed' });
    expect(edges).toContainEqual({ from: 'REST', to: 'Api', ends: 'none' });
    expect(edges).toContainEqual({ from: 'Api', to: 'DB', label: 'writes', line: 'thick' });
    expect(edges.filter((e) => e.to === 'CDN')).toHaveLength(1);
    expect(read.skipped).toEqual(['note on link : skipped', 'something strange']);
  });

  it('reads a use case diagram', () => {
    const read = ok(
      uml(
        'actor User\nrectangle Shop {\n  usecase (Check out) as CO\n  (Browse)\n}\nUser --> CO\nUser --> (Browse)',
      ),
    );
    expect(read.graph.nodes.find((n) => n.id === 'CO')).toMatchObject({
      label: 'Check out',
      shape: 'stadium',
    });
    expect(read.graph.groups).toEqual([{ id: 'Shop', label: 'Shop', members: ['CO', 'Browse'] }]);
    expect(read.graph.edges).toHaveLength(2);
  });

  it('reads a state diagram with start and end, composites and stereotypes', () => {
    const read = ok(
      uml(
        [
          '[*] --> Idle',
          'state "Being paid" as Paying',
          'state Choice <<choice>>',
          'state Busy {',
          '  [*] --> Working',
          '  Working --> [*]',
          '  --',
          '  Working : doing things',
          '}',
          'Idle --> Busy : go',
          'Busy --> Choice',
          'Choice --> Paying',
          'Paying --> [*]',
          'Idle : waiting',
        ].join('\n'),
      ),
    );
    const node = (id: string) => read.graph.nodes.find((n) => n.id === id);
    expect(node('__start__')?.shape).toBe('circle');
    expect(node('__end__')?.shape).toBe('final-state');
    expect(node('Busy.__start__')).toBeDefined();
    expect(node('Paying')?.label).toBe('Being paid');
    expect(node('Choice')?.shape).toBe('diamond');
    expect(node('Working')?.label).toBe('Working\ndoing things');
    expect(node('Idle')?.label).toBe('Idle\nwaiting');
    expect(read.graph.groups?.[0]?.id).toBe('Busy');
    // The link to the composite pins to its frame.
    expect(read.graph.edges).toContainEqual({ from: 'Idle', to: 'Busy', label: 'go' });
    expect(read.skipped).toEqual([]);
  });

  it('reads the legacy activity syntax', () => {
    const read = ok(
      uml('(*) --> "First step" as F\nF -->[ok] ===B1===\n===B1=== --> "Second"\n"Second" --> (*)'),
    );
    expect(read.graph.edges).toContainEqual({ from: 'F', to: 'bar:B1', label: 'ok' });
    expect(read.graph.nodes.find((n) => n.id === 'F')?.label).toBe('First step');
    expect(read.graph.nodes.find((n) => n.id === '__end__')?.shape).toBe('final-state');
  });

  it('reads an object diagram', () => {
    const read = ok(
      uml('object user {\n  name = "Ann"\n  id = 1\n}\nobject plain\nuser --> plain'),
    );
    expect(read.graph.nodes.find((n) => n.id === 'user')?.fields).toEqual([
      { name: 'name = "Ann"' },
      { name: 'id = 1' },
    ]);
  });

  it('refuses a diagram with nothing to draw, or past the layout caps', () => {
    expect(readPlantUml(uml('together {\n}')).ok).toBe(false);
    const big = Array.from({ length: 501 }, (_, i) => `[N${i}]`).join('\n');
    const read = readPlantUml(uml(big));
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.error).toContain('too large');
  });

  it('folds packages nested past three deep', () => {
    const read = ok(uml('package a {\npackage b {\npackage c {\npackage d {\n[X]\n}\n}\n}\n}'));
    expect(read.folded).toBe(1);
    expect(plantUmlNotes(read).join(' ')).toContain('1 package nested');
  });

  it('keeps a node and a frame that share an id, the frame renamed', () => {
    const read = ok(
      uml('component Api\npackage Api {\n  [Worker]\n}\nstate S : waiting\nApi --> S'),
    );
    expect(read.graph.nodes.find((n) => n.id === 'Api')?.label).toBe('Api');
    expect(read.graph.groups).toEqual([{ id: 'Api_group', label: 'Api', members: ['Worker'] }]);
    expect(read.graph.nodes.find((n) => n.id === 'S')?.label).toBe('S\nwaiting');
  });

  it('skips an element keyword with no name', () => {
    expect(ok(uml('[A]\ncomponent')).skipped).toEqual(['component']);
  });
});

describe('readPlantUml: activity', () => {
  const read = ok(
    uml(
      [
        'start',
        '#pink:Read the order;',
        ':Check\nstock;',
        'if (In stock?) then (yes)',
        '  :Pack;',
        'elseif (Backorder?) then (yes)',
        '  :Wait;',
        'else (no)',
        '  :Refund;',
        '  stop',
        'endif',
        '-> shipped;',
        'while (More items?) is (yes)',
        '  :Ship one;',
        '  if (Broken?) then',
        '    break',
        '  endif',
        'endwhile (no)',
        'repeat :Retry;',
        '  :Try;',
        'repeat while (Failed?) is (yes) not (no)',
        'fork',
        '  :Email;',
        'fork again',
        '  :Text;',
        'end fork',
        'split',
        '  :X;',
        'split again',
        '  :Y;',
        'end split',
        'switch (Kind?)',
        'case (A)',
        '  :Do A;',
        'case (B)',
        '  :Do B;',
        'endswitch',
        'partition Billing {',
        '  :Invoice;',
        '  note right: sent by email',
        '}',
        'detach',
        'backward :nope;',
      ].join('\n'),
    ),
  );
  const byLabel = (label: string) => read.graph.nodes.find((n) => n.label === label)!;
  const edge = (from: string, to: string) =>
    read.graph.edges.find((e) => e.from === byLabel(from).id && e.to === byLabel(to).id);

  it('draws actions, decisions and their branches', () => {
    expect(read.kind).toBe('activity');
    expect(byLabel('Check\nstock').shape).toBe('square');
    expect(byLabel('In stock?').shape).toBe('diamond');
    expect(edge('In stock?', 'Pack')?.label).toBe('yes');
    expect(edge('In stock?', 'Backorder?')).toBeDefined();
    expect(edge('Backorder?', 'Refund')?.label).toBe('no');
    // Refund stops, so only the other two branches join the next step.
    expect(edge('Pack', 'More items?')?.label).toBe('shipped');
    expect(edge('Wait', 'More items?')).toBeDefined();
    expect(edge('Refund', 'More items?')).toBeUndefined();
  });

  it('draws loops back to their decision', () => {
    expect(edge('More items?', 'Ship one')?.label).toBe('yes');
    expect(edge('Broken?', 'More items?')).toBeDefined();
    expect(edge('More items?', 'Retry')?.label).toBe('no');
    expect(edge('Failed?', 'Retry')?.label).toBe('yes');
    expect(edge('Failed?', 'Email')).toBeUndefined();
  });

  it('draws forks with bars and splits without', () => {
    const bars = read.graph.nodes.filter((n) => n.shape === 'bar');
    expect(bars).toHaveLength(2);
    expect(edge('Email', 'X')).toBeUndefined();
    expect(edge('X', 'Kind?')).toBeDefined();
    expect(edge('Y', 'Kind?')).toBeDefined();
    expect(edge('Kind?', 'Do A')?.label).toBe('A');
    expect(edge('Do B', 'Invoice')).toBeDefined();
  });

  it('frames partitions, keeps notes and reports the rest', () => {
    expect(read.graph.groups).toEqual([
      { id: 'group1', label: 'Billing', members: [byLabel('Invoice').id] },
    ]);
    expect(byLabel('Invoice').note).toBe('sent by email');
    expect(read.skipped).toEqual(['backward :nope;']);
  });

  it('lays out swimlanes as lanes, steps before the first lane in it', () => {
    const lanes = ok(
      uml(
        ':Before;\n|Customer|\n:Order;\n|#eee|Shop|\n:Ship;\n|Customer|\n:Receive;\npartition P {\n:x;\n}',
      ),
    );
    expect(lanes.graph.style).toBe('lanes');
    expect(lanes.graph.groups?.map((g) => [g.label, g.members?.length])).toEqual([
      ['Customer', 4],
      ['Shop', 1],
    ]);
    expect(lanes.skipped).toEqual(['partition P']);
    expect(layoutGraph(lanes.graph, { wholeLabels: true }).length).toBeGreaterThan(5);
  });

  // A fork and its join draw as thin bars spanning their branches, the branches' lines straight in, all in one column.
  it('draws a fork and its join as bars over their branches, the lines straight in', () => {
    const r = ok(uml('start\n:Pack;\nfork\n:A;\nfork again\n:B;\nend fork\n:Ship;\nstop'));
    expect(r.graph.fold).toBe(false);
    const els = layoutGraph(r.graph, { wholeLabels: true });
    const shapes = els.filter((e) => e.type === 'shape') as {
      id: string;
      label?: string;
      x: number;
      y: number;
      width: number;
      height: number;
    }[];
    const [fork, join] = r.graph.nodes
      .filter((n) => n.shape === 'bar')
      .map((n) => shapes.find((s) => s.id === n.id)!);
    const [a, b] = ['A', 'B'].map((l) => shapes.find((s) => s.label === l)!);
    const centre = (s: { x: number; width: number }) => s.x + s.width / 2;
    for (const bar of [fork!, join!]) {
      expect(bar.height).toBe(8);
      expect(bar.x).toBeCloseTo(centre(a!));
      expect(bar.x + bar.width).toBeCloseTo(centre(b!));
    }
    // Fork above its branches, join below them, Ship below the join: one column top to bottom.
    expect(fork!.y).toBeLessThan(a!.y);
    expect(join!.y).toBeGreaterThan(a!.y + a!.height);
    expect(shapes.find((s) => s.label === 'Ship')!.y).toBeGreaterThan(join!.y);
    const barLines = els.filter(
      (e) =>
        e.type === 'arrow' &&
        [e.from, e.to].some(
          (end) => end.kind === 'pinned' && [fork!.id, join!.id].includes(end.elementId),
        ) &&
        [e.from, e.to].some(
          (end) => end.kind === 'pinned' && [a!.id, b!.id].includes(end.elementId),
        ),
    );
    expect(barLines).toHaveLength(4);
    for (const line of barLines) expect(line).toMatchObject({ arrowStyle: 'straight' });
    expect(barLines.some((l) => 'curvePoints' in l)).toBe(false);
  });

  // Lanes switched back and forth are the same two lanes, drawn as two bands, the flow never folded into more.
  it('reuses each lane by name and keeps the lanes in one band', () => {
    const r = ok(
      uml(
        '|Customer|\nstart\n:Place order;\n|Shop|\n:Check stock;\nfork\n:Pack;\nfork again\n:Charge;\nend fork\n|Customer|\n:Receive;\n|Shop|\n:Ship;\nstop',
      ),
    );
    expect(r.graph.groups?.map((g) => g.label)).toEqual(['Customer', 'Shop']);
    expect(r.graph.nodes.filter((n) => n.shape === 'bar-upright')).toHaveLength(2);
    const lanes = layoutGraph(r.graph, { wholeLabels: true }).filter(
      (e) => e.type === 'shape' && e.shape === 'lane',
    );
    expect(lanes.map((l) => (l as { label?: string }).label)).toEqual(['Customer', 'Shop']);
  });

  it('skips stray block ends and unreadable openers', () => {
    const r = ok(
      uml(
        'start\nelse\nendif\nendwhile\nrepeat while (x)\nbreak\ncase (a)\nendswitch\nfork again\nend fork\n}\nelseif (x) then\nif x\nwhile x\nnote left: orphan\nstop',
      ),
    );
    // The orphan note sits on the start step, the last step drawn.
    expect(r.skipped).toHaveLength(13);
  });

  it('labels the next line from a styled arrow, and keeps a multi-line note', () => {
    const r = ok(uml(':a;\n-[#red]-> go on;\n:b;\nnote right\n  first\n  second\nend note'));
    const [a, b] = r.graph.nodes;
    expect(r.graph.edges).toEqual([{ from: a!.id, to: b!.id, label: 'go on' }]);
    expect(b!.note).toBe('first\nsecond');
  });

  it('reads `if … is … then` and a while with no label', () => {
    const r = ok(
      uml(':a;\nif (colour) is (red) then\n:stop it;\nendif\nwhile (more)\n:go;\nendwhile'),
    );
    const colour = r.graph.nodes.find((n) => n.label === 'colour')!;
    expect(r.graph.edges.find((e) => e.from === colour.id)?.label).toBe('red');
  });

  it('refuses an activity with no steps', () => {
    expect(readPlantUml(uml('partition X {\n}'))).toEqual({
      ok: false,
      error: 'The PlantUML activity diagram has no steps.',
    });
  });
});

describe('skippedPlantUmlLines', () => {
  it('quotes the first five, cut to forty characters, then counts the rest', () => {
    const lines = ['a', 'b', 'c', 'd', 'x'.repeat(50), 'f', 'g'];
    expect(skippedPlantUmlLines(lines)).toBe(
      `Lines livediagram does not draw from PlantUML yet, skipped: “a”, “b”, “c”, “d”, “${'x'.repeat(39)}…” and 2 more`,
    );
    expect(skippedPlantUmlLines(['one'])).toBe(
      'Lines livediagram does not draw from PlantUML yet, skipped: “one”',
    );
  });
});
