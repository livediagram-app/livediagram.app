// @vitest-environment jsdom

// The editor's PlantUML import (docs/specs/020-import-export/plantuml-import.md): laid out as a Mermaid import is, a
// sequence in the sequence look, and what it skipped counted in the report rather than refused.

import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Tab } from '@livediagram/document';
import { PLANTUML_REPORT_SUBTITLE } from '@/lib/text-import-report';
import { useTabImport } from './useTabImport';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

function setup() {
  let tabs: Tab[] = [{ id: 't1', name: 'Flow', elements: [] }];
  const deps = {
    tabs,
    ownerId: 'owner-1',
    documentId: 'doc-1',
    createTab: (name: string): Tab => ({ id: crypto.randomUUID(), name, elements: [] }),
    markTabLoaded: vi.fn(),
    activeId: 't1',
    commitTabs: vi.fn((f: (ts: Tab[]) => Tab[]) => void (tabs = f(tabs))),
    setSelectedId: vi.fn(),
    setEditingId: vi.fn(),
    setFormatSourceId: vi.fn(),
    setImportError: vi.fn(),
    requestFit: vi.fn(),
    importScene: vi.fn(),
    importPlanItems: vi.fn(async () => ({ added: 0, skipped: 0, failed: 0 })),
  };
  const { result } = renderHook(() => useTabImport(deps));
  return { api: result.current, deps, landed: () => tabs[0]! };
}

const labels = (tab: Tab) => tab.elements.map((e) => (e as { label?: string }).label);

describe('importing PlantUML into a tab', () => {
  it('draws a sequence in the sequence look and closes with nothing to report', async () => {
    const { api, landed } = setup();
    const text =
      '@startuml\nactor Customer\nCustomer -> Shop: Place order\nShop --> Customer: Receipt\n@enduml';
    expect(await api.importTextIntoActiveTab('plantuml', text)).toEqual({ status: 'done' });
    expect(labels(landed())).toEqual(expect.arrayContaining(['Place order', 'Receipt']));
  });

  it('draws a class diagram as records with UML ends', async () => {
    const { api, landed } = setup();
    const text = '@startuml\nclass Order {\n  +id : UUID\n}\nOrder <|-- BigOrder\n@enduml';
    expect(await api.importTextIntoActiveTab('plantuml', text)).toEqual({ status: 'done' });
    const els = landed().elements;
    expect(els.find((e) => e.id === 'Order')).toMatchObject({ shape: 'entity' });
    expect(els.find((e) => e.type === 'arrow')).toMatchObject({
      arrowheadShape: 'triangle-hollow',
    });
  });

  it('lands what it read and reports the lines it skipped and the diagrams left out', async () => {
    const { api, landed } = setup();
    const text =
      '@startuml\nstart\n:Pack;\nbackward :x;\nstop\n@enduml\n@startuml\nA -> B\n@enduml';
    const outcome = await api.importTextIntoActiveTab('plantuml', text);
    expect(outcome).toEqual({
      status: 'done',
      subtitle: PLANTUML_REPORT_SUBTITLE,
      scene: {
        landed: { shape: 3, connector: 2 },
        degraded: [],
        skipped: [
          {
            rule: 'Lines livediagram does not draw from PlantUML yet, skipped: “backward :x;”',
            count: 1,
          },
          { rule: 'Diagrams after the first in the file', count: 1 },
        ],
      },
    });
    expect(labels(landed())).toContain('Pack');
  });

  it('reports packages folded past three deep', async () => {
    const { api } = setup();
    const text =
      '@startuml\npackage a {\npackage b {\npackage c {\npackage d {\n[X]\n}\n}\n}\n}\n@enduml';
    const outcome = await api.importTextIntoActiveTab('plantuml', text);
    expect(outcome).toMatchObject({
      scene: {
        degraded: [
          { rule: 'Packages nested deeper than three folded into their outer group', count: 1 },
        ],
      },
    });
  });

  it('refuses text with nothing to draw, leaving the tab as it was', async () => {
    const { api, deps } = setup();
    expect(
      await api.importTextIntoActiveTab('plantuml', '@startmindmap\n* a\n@endmindmap'),
    ).toMatchObject({
      status: 'error',
      error: expect.stringContaining('@startmindmap'),
    });
    expect(deps.commitTabs).not.toHaveBeenCalled();
  });
});
