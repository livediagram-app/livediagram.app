// @vitest-environment jsdom

// The Import dialog's draw.io card and its routing: a clean import closes, an
// import with a report shows the summary (docs/specs/020-import-export/drawio-import.md "UI").

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ImportOutcome } from '@/lib/import-tab';
import { ImportTabDialog } from './ImportTabDialog';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

function open(outcome: ImportOutcome) {
  const onClose = vi.fn();
  const onImportText = vi.fn(async () => outcome);
  render(
    <ImportTabDialog
      tabName="Board"
      onImportFile={vi.fn(async () => outcome)}
      onImportText={onImportText}
      onClose={onClose}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /draw\.io/ }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '<mxfile/>' } });
  fireEvent.click(screen.getByRole('button', { name: 'Import' }));
  return { onClose, onImportText };
}

describe('ImportTabDialog, draw.io', () => {
  it('offers draw.io and passes the pasted XML to it', async () => {
    const { onImportText, onClose } = open({ status: 'done' });
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onImportText).toHaveBeenCalledWith('drawio', '<mxfile/>', expect.any(Function));
  });

  it('shows the summary instead of closing when the import reports changes', async () => {
    const { onClose } = open({
      status: 'done',
      scene: {
        landed: { shape: 4 },
        degraded: [
          { rule: 'Labels were moved inside their shapes or merged onto one line', count: 2 },
        ],
        skipped: [],
      },
    });
    await screen.findByTestId('import-image-report');
    expect(screen.getByText("Here's how your board came across.")).toBeTruthy();
    expect(screen.queryByText(/This replaces everything/)).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('shows the same report for an import that only met images', async () => {
    open({
      status: 'done',
      images: { imported: 2, deduped: 0, placeholders: {} },
    });
    expect((await screen.findByTestId('import-image-report')).textContent).toContain(
      '2 images imported',
    );
    expect(screen.getByText("Here's how your images came across.")).toBeTruthy();
  });
});

describe('ImportTabDialog, offered formats', () => {
  const props = {
    tabName: 'Poster',
    onImportFile: vi.fn(),
    onImportText: vi.fn(),
    onClose: vi.fn(),
  };

  it('offers PlantUML with its file endings and passes the pasted text to it', async () => {
    const onImportText = vi.fn(async (): Promise<ImportOutcome> => ({ status: 'done' }));
    const onClose = vi.fn();
    render(<ImportTabDialog {...props} onImportText={onImportText} onClose={onClose} />);
    const card = screen.getByRole('button', { name: /PlantUML/ });
    expect(card.textContent).toContain('.puml');
    fireEvent.click(card);
    const field = await screen.findByRole('textbox');
    expect((field as HTMLTextAreaElement).placeholder).toContain('@startuml');
    fireEvent.change(field, { target: { value: '@startuml\nA -> B\n@enduml' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onImportText).toHaveBeenCalledWith(
      'plantuml',
      '@startuml\nA -> B\n@enduml',
      expect.any(Function),
    );
  });

  it('offers only the formats it is given', () => {
    render(<ImportTabDialog {...props} formats={['json', 'mermaid']} />);
    expect(screen.getByRole('button', { name: /JSON/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Mermaid/ })).toBeTruthy();
    for (const other of [/Markdown/, /Excalidraw/, /draw\.io/]) {
      expect(screen.queryByRole('button', { name: other })).toBeNull();
    }
  });

  it('opens straight at the one format it offers, with no way back to a list', () => {
    render(<ImportTabDialog {...props} formats={['json']} />);
    expect(screen.getByText('Paste your JSON, or import a file.')).toBeTruthy();
    expect(screen.getByRole('textbox')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /All Formats/ })).toBeNull();
  });
});

// docs/specs/020-import-export/markdown-import.md: two cards across on a phone; the warning's keys only for a keyboard.
describe('ImportTabDialog on a phone', () => {
  it('lays its formats out two across below sm and names no keys in its warning', () => {
    render(
      <ImportTabDialog
        tabName="Board"
        onImportFile={vi.fn()}
        onImportText={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const grid = screen.getByRole('button', { name: /draw\.io/ }).parentElement!;
    expect(grid.className).toContain('grid-cols-2');
    expect(grid.className).toContain('sm:grid-cols-3');
    // The owner, 2026-11-19: no keyboard shortcuts written in the text.
    expect(screen.getByText(/Undo brings it back\./)).toBeTruthy();
    expect(screen.queryByText(/⌘Z|Ctrl.Z/)).toBeNull();
  });
});

// docs/specs/020-import-export/infrastructure-import.md "The editor": the Infrastructure card, its paste and its
// report in place of "board".
describe('ImportTabDialog, infrastructure', () => {
  it('offers Infrastructure, passes the paste to it and shows its report', async () => {
    const importFiles = vi.fn(async (): Promise<ImportOutcome> => ({
      status: 'done',
      subtitle: "Here's how your infrastructure came across.",
      scene: {
        landed: { shape: 3, connector: 2 },
        degraded: [],
        skipped: [{ rule: 'Keys not drawn: vars', count: 1 }],
      },
    }));
    render(
      <ImportTabDialog
        tabName="Arch"
        onImportFile={vi.fn()}
        onImportText={vi.fn()}
        infra={{ sources: null, importFiles, update: vi.fn() }}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Infrastructure/ }));
    const field = screen.getByRole('textbox', { name: 'Or paste a file' });
    expect((field as HTMLTextAreaElement).placeholder).toContain('services:');
    expect(screen.getByText('See what each infrastructure file draws')).toBeTruthy();
    fireEvent.change(field, { target: { value: 'name = "api"' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    const report = await screen.findByTestId('import-image-report');
    expect(importFiles).toHaveBeenCalledWith([{ text: 'name = "api"' }], undefined);
    expect(screen.getByText("Here's how your infrastructure came across.")).toBeTruthy();
    expect(report.textContent).toContain('Keys not drawn: vars');
  });

  it('leaves Infrastructure out where its runners are not given', () => {
    render(
      <ImportTabDialog
        tabName="Arch"
        onImportFile={vi.fn()}
        onImportText={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: /^Infrastructure/ })).toBeNull();
  });
});

// A screen reader hears what the paste field is for, and why an import did not land.
describe('ImportTabDialog for a screen reader', () => {
  it('names the paste field for its format and announces an error', async () => {
    const onImportText = vi.fn(async (): Promise<ImportOutcome> => ({
      status: 'error',
      error: 'No nodes found.',
    }));
    render(
      <ImportTabDialog
        tabName="Board"
        onImportFile={vi.fn()}
        onImportText={onImportText}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /^Mermaid/ }));
    const field = screen.getByRole('textbox', { name: 'Mermaid to import' });
    fireEvent.change(field, { target: { value: 'graph TD' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect((await screen.findByRole('alert')).textContent).toBe('No nodes found.');
  });
});

// docs/specs/020-import-export/markdown-import.md: the warning is the first screen's.
describe('ImportTabDialog, the replace warning', () => {
  const dialog = (formats?: readonly ['mermaid']) =>
    render(
      <ImportTabDialog
        tabName="Board"
        formats={formats}
        onImportFile={vi.fn()}
        onImportText={vi.fn()}
        onClose={vi.fn()}
      />,
    );

  it('shows on the format grid and not on a format step reached from it', () => {
    dialog();
    expect(screen.getByText(/This replaces everything on/).textContent).toContain('Board');
    fireEvent.click(screen.getByRole('button', { name: /Mermaid/ }));
    expect(screen.queryByText(/This replaces everything/)).toBeNull();
  });

  it('shows on the step a single-format dialog opens at', () => {
    dialog(['mermaid']);
    expect(screen.getByText(/This replaces everything on/)).toBeTruthy();
  });
});
