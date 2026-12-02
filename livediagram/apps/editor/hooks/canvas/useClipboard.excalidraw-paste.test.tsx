// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element, StickyElement, Tab } from '@livediagram/document';
import type { BoardScene } from '@livediagram/board-scene/scene';
import { serialiseElements } from '@/lib/clipboard-payload';
import { excalidrawBuilder, excalidrawText } from '@livediagram/board-scene/excalidraw/fixtures';
import { DROP_NOT_A_SCENE, EXCALIDRAW_CLIPBOARD_MIME } from '@/lib/excalidraw-paste';
import { track } from '@/lib/telemetry';
import { useClipboard } from './useClipboard';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn(), titleCaseType: (s: string) => s }));
const upload = vi.hoisted(() => vi.fn());
vi.mock('@/lib/upload-image', () => ({ addImageFileForDocument: upload }));

// Cmd/Ctrl+V of an Excalidraw copy (docs/specs/020-import-export/excalidraw-import-export.md "Paste"):
// the copy becomes a board scene and goes to the board-scene insert, which lands it for the tab.

const own: StickyElement = {
  id: 'own',
  type: 'sticky',
  x: 0,
  y: 0,
  width: 200,
  height: 200,
  label: 'ours',
};

function harness(
  options: {
    editingId?: string | null;
    isReadOnly?: boolean;
    withInsert?: boolean;
    opensIn?: Tab['opensIn'];
  } = {},
) {
  let elements: Element[] = [];
  const insertBoardScene = vi.fn<(scene: BoardScene, at?: { x: number; y: number }) => void>();
  const addImageFromGallery = vi.fn();
  const toast = { error: vi.fn(), info: vi.fn() };
  const setEditingId = vi.fn();
  const { result } = renderHook(() =>
    useClipboard({
      isReadOnly: options.isReadOnly ?? false,
      embedMode: false,
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
      editingId: options.editingId ?? null,
      setEditingId,
      activeTab: { id: 't', name: 'Board', opensIn: options.opensIn, elements },
      commit: (m) => {
        elements = m(elements);
      },
      setSelectedId: () => {},
      setMultiSelectedIds: () => {},
      addImageFromGallery,
      ownerId: 'me',
      documentId: 'd',
      toast: toast as never,
      ...(options.withInsert === false ? {} : { insertBoardScene }),
    }),
  );
  return {
    elements: () => elements,
    insertBoardScene,
    toast,
    setEditingId,
    addImageFromGallery,
    dropBoardFile: result.current.dropBoardFile,
  };
}

function paste(target: EventTarget, entries: Record<string, string>, files: File[] = []): Event {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', {
    value: { getData: (type: string) => entries[type] ?? '', files, items: [] },
  });
  target.dispatchEvent(event);
  return event;
}

const copy = () => {
  const b = excalidrawBuilder();
  const box = b.rectangle();
  return excalidrawText([
    box,
    b.label(box, 'Read file'),
    b.freedraw([
      [0, 0],
      [5, 5],
    ]),
  ]);
};

const settle = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  document.body.innerHTML = '';
});

describe('pasting an Excalidraw copy on the canvas', () => {
  it.each([['draw' as const], [undefined]])(
    'hands the scene to the board-scene insert (tab opening in %s)',
    async (opensIn) => {
      const h = harness({ opensIn });
      const event = paste(document.body, { 'text/plain': copy() });
      expect(event.defaultPrevented).toBe(true);
      await vi.waitFor(() => expect(h.insertBoardScene).toHaveBeenCalledTimes(1));
      const scene = h.insertBoardScene.mock.calls[0]![0];
      expect(scene.source).toBe('excalidraw');
      expect(scene.items.map((i) => i.kind)).toEqual(['shape', 'ink']);
      expect(h.elements()).toEqual([]);
      expect(track).toHaveBeenCalledWith('Element', 'Imported', 'Excalidraw');
    },
  );

  it("reads Excalidraw's own clipboard type first", async () => {
    const h = harness();
    paste(document.body, { [EXCALIDRAW_CLIPBOARD_MIME]: copy(), 'text/plain': 'something else' });
    await vi.waitFor(() => expect(h.insertBoardScene).toHaveBeenCalledTimes(1));
  });

  it('says why a broken copy did not paste, and lands nothing', async () => {
    const h = harness();
    const event = paste(document.body, {
      'text/plain': '{"type":"excalidraw/clipboard","elements":',
    });
    expect(event.defaultPrevented).toBe(true);
    await vi.waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith("This Excalidraw scene isn't valid JSON."),
    );
    expect(h.insertBoardScene).not.toHaveBeenCalled();
  });

  it('leaves our own copied elements and ordinary text as they were', () => {
    const h = harness();
    paste(document.body, { 'text/plain': serialiseElements([own]) });
    expect(h.elements()).toHaveLength(1);
    const plain = paste(document.body, { 'text/plain': 'hello' });
    expect(h.insertBoardScene).not.toHaveBeenCalled();
    expect(plain.defaultPrevented).toBe(true); // nothing on our side: the in-app buffer path
  });

  it('does nothing when read-only', () => {
    const h = harness({ isReadOnly: true });
    const event = paste(document.body, { 'text/plain': copy() });
    expect(event.defaultPrevented).toBe(false);
    expect(h.insertBoardScene).not.toHaveBeenCalled();
  });

  it('leaves the text to the browser where no insert is wired', () => {
    const h = harness({ withInsert: false });
    paste(document.body, { 'text/plain': copy() });
    expect(h.elements()).toEqual([]);
    expect(h.toast.error).not.toHaveBeenCalled();
  });
});

describe('pasting an Excalidraw copy while a label is open for typing', () => {
  it('ends typing and lands the scene instead of typing its JSON', async () => {
    const h = harness({ editingId: 'open' });
    const root = document.createElement('div');
    root.setAttribute('data-canvas-a11y-root', '');
    const label = document.createElement('div');
    label.contentEditable = 'true';
    Object.defineProperty(label, 'isContentEditable', { value: true });
    root.appendChild(label);
    document.body.appendChild(root);
    const event = paste(label, { 'text/plain': copy() });
    expect(event.defaultPrevented).toBe(true);
    expect(h.setEditingId).toHaveBeenCalledWith(null);
    await vi.waitFor(() => expect(h.insertBoardScene).toHaveBeenCalledTimes(1));
  });
});

describe('pasting an Excalidraw file', () => {
  it('lands a .excalidraw file through the insert', async () => {
    const h = harness();
    const file = new File(
      [excalidrawText([excalidrawBuilder().ellipse()], { type: 'excalidraw' })],
      'b.excalidraw',
    );
    const event = paste(document.body, {}, [file]);
    expect(event.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(h.insertBoardScene).toHaveBeenCalledTimes(1));
    expect(h.insertBoardScene.mock.calls[0]![0].items.map((i) => i.kind)).toEqual(['shape']);
    expect(upload).not.toHaveBeenCalled();
  });

  it('pastes a PNG without a scene as an ordinary image', async () => {
    upload.mockResolvedValue({ image: { id: 'img', width: 1, height: 1, originalName: 's.png' } });
    const h = harness();
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 73, 69, 78, 68, 0, 0, 0, 0,
    ]);
    paste(document.body, {}, [new File([png], 'shot.png', { type: 'image/png' })]);
    await vi.waitFor(() => expect(h.addImageFromGallery).toHaveBeenCalledTimes(1));
    expect(h.insertBoardScene).not.toHaveBeenCalled();
  });

  it('says why a broken .excalidraw file did not paste', async () => {
    const h = harness();
    paste(document.body, {}, [new File(['nope'], 'b.excalidraw')]);
    await settle();
    await vi.waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith("This Excalidraw scene isn't valid JSON."),
    );
    expect(h.insertBoardScene).not.toHaveBeenCalled();
  });
});

describe('dropping a file on the canvas', () => {
  const at = { x: 120, y: -40 };

  it('lands an Excalidraw file where it was dropped', async () => {
    const h = harness();
    const file = new File([copy()], 'board.excalidraw');
    h.dropBoardFile(file, at);
    await vi.waitFor(() => expect(h.insertBoardScene).toHaveBeenCalledTimes(1));
    expect(h.insertBoardScene.mock.calls[0]![1]).toEqual(at);
    expect(track).toHaveBeenCalledWith('Element', 'Imported', 'Excalidraw');
  });

  it('lands a dropped picture without a scene as an image where it was released, as a paste does', async () => {
    // Issue #996: a dropped screenshot was refused with an Excalidraw message while the same picture pasted.
    upload.mockResolvedValue({
      image: { id: 'img', width: 4, height: 2, originalName: 'photo.png' },
    });
    const h = harness();
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 73, 69, 78, 68, 0, 0, 0, 0,
    ]);
    h.dropBoardFile(new File([png], 'photo.png', { type: 'image/png' }), at);
    await vi.waitFor(() => expect(h.addImageFromGallery).toHaveBeenCalledTimes(1));
    expect(h.addImageFromGallery).toHaveBeenCalledWith(expect.objectContaining({ id: 'img' }), at);
    expect(h.insertBoardScene).not.toHaveBeenCalled();
    expect(h.toast.info).not.toHaveBeenCalled();
  });

  it('lands a dropped JPEG as an image without reading it for a scene', async () => {
    upload.mockResolvedValue({
      image: { id: 'jpg', width: 4, height: 2, originalName: 'photo.jpg' },
    });
    const h = harness();
    h.dropBoardFile(
      new File([new Uint8Array([0xff, 0xd8, 0xff])], 'photo.jpg', { type: 'image/jpeg' }),
      at,
    );
    await vi.waitFor(() =>
      expect(h.addImageFromGallery).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'jpg' }),
        at,
      ),
    );
    expect(h.insertBoardScene).not.toHaveBeenCalled();
  });

  it('says a dropped file that is neither a picture nor a scene is not something the canvas takes', async () => {
    const h = harness();
    h.dropBoardFile(new File(['hello'], 'notes.txt', { type: 'text/plain' }), at);
    await vi.waitFor(() => expect(h.toast.info).toHaveBeenCalledWith(DROP_NOT_A_SCENE));
    expect(h.insertBoardScene).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it('points a dropped file the Import dialog reads at Import', () => {
    const h = harness();
    h.dropBoardFile(new File(['<mxfile/>'], 'flow.drawio', { type: '' }), at);
    expect(h.toast.info).toHaveBeenCalledWith(
      'To bring in a draw.io file, use Import in the tab menu.',
    );
    expect(h.insertBoardScene).not.toHaveBeenCalled();
  });

  it('does nothing when read-only', async () => {
    const h = harness({ isReadOnly: true });
    h.dropBoardFile(new File([copy()], 'board.excalidraw'), at);
    await settle();
    expect(h.insertBoardScene).not.toHaveBeenCalled();
    expect(h.toast.info).not.toHaveBeenCalled();
  });
});
