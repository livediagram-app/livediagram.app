// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, createSticky, type BoxedElement } from '@livehuddle/document';
import { BoxedElementView } from '@/components/canvas/BoxedElementView';

// docs/specs/008-canvas/finish.md "Every other face is drawn by hand too" and "Lettering", through the real element
// view: a face is split into its hand-drawn ink and its crisp words only under Sketch, and every word on an element
// wears the element's resolved face.

afterEach(cleanup);

function draw(element: BoxedElement, fontFamily?: string, isEditing = false) {
  return render(
    <BoxedElementView
      element={element}
      fontFamily={fontFamily}
      isSelected={false}
      isEditing={isEditing}
      showHandles={false}
      showAnchors={false}
      onBeginDrag={vi.fn()}
      onBeginEdit={vi.fn()}
      onCommitLabel={vi.fn()}
      onCancelEdit={vi.fn()}
      onFollowLink={vi.fn()}
      onContextSelect={vi.fn()}
      tabSummaries={[]}
      readOnly={false}
      remoteSelectors={[]}
    />,
  );
}

const shape = (kind: string, finish?: string) =>
  ({
    ...createShape(kind as never, 0, 0),
    id: kind,
    ...(finish ? { finish } : {}),
  }) as BoxedElement;

// A stored card (docs/specs/002-project-scope/not-in-livehuddle.md "The element engine", part 3) draws the
// placeholder, a face with more than a label (its kind, a line, the label), so Sketch splits it.
const card = (finish?: string) =>
  ({
    ...shape('room', finish),
    id: 'card',
    shape: 'card',
    label: 'Launch',
  }) as unknown as BoxedElement;

describe('a sketched face', () => {
  it("splits a stored card's placeholder into its ink and its words under Sketch", () => {
    const { container } = draw(card('sketch'));
    expect(container.querySelector('[data-sketch-ink]')).not.toBeNull();
    expect(container.querySelector('[data-sketch-words]')?.textContent).toContain('Launch');
  });

  it('leaves a card whole in any other finish', () => {
    const { container } = draw(card('professional'));
    expect(container.querySelector('[data-sketch-ink], [data-sketch-words]')).toBeNull();
  });

  it('leaves a plain box to its sketched body', () => {
    const { container } = draw({
      ...createSticky(0, 0),
      id: 'note',
      finish: 'sketch',
    });
    expect(container.querySelector('[data-sketch-ink]')).toBeNull();
  });
});

// docs/specs/008-canvas/finish.md "In WebKit": WebKit re-runs a live filter on every repaint, so there a face is not
// split and icons and stickers draw into still pictures. `GestureEvent` is how the view knows it is in WebKit.
describe('in WebKit', () => {
  afterEach(() => {
    delete (window as { GestureEvent?: unknown }).GestureEvent;
  });
  const inWebKit = () => {
    (window as { GestureEvent?: unknown }).GestureEvent = class {};
  };
  const liveWobble = (container: HTMLElement) =>
    container.querySelector('[style*="lvd-sketch-tile"]');

  it('draws a sketched face as it is, with no live wobble', () => {
    inWebKit();
    const { container } = draw(card('sketch'));
    expect(container.querySelector('[data-sketch-ink], [data-sketch-words]')).toBeNull();
    expect(container.textContent).toContain('Launch');
  });

  it("draws a sketched icon's art into a still picture, not through a live filter", () => {
    inWebKit();
    const { container } = draw(shape('icon', 'sketch'));
    expect(container.querySelector('[data-sketch-art-picture]')).not.toBeNull();
    expect(liveWobble(container)).toBeNull();
  });

  it('keeps the live wobble on icons and the split on faces elsewhere', () => {
    expect(liveWobble(draw(shape('icon', 'sketch')).container)).not.toBeNull();
    cleanup();
    const { container } = draw(card('sketch'));
    expect(container.querySelector('[data-sketch-ink]')).not.toBeNull();
  });
});

describe("an element's words", () => {
  it("are all in the element's face, so a face that writes its own wears it", () => {
    const { container } = draw(card(), "'Kalam', cursive");
    const wrapper = container.querySelector<HTMLElement>('[data-element-id="card"]');
    expect(wrapper?.style.fontFamily).toContain('Kalam');
  });

  it('keep the editor default when nothing picks a face', () => {
    const { container } = draw(card());
    expect(container.querySelector<HTMLElement>('[data-element-id="card"]')?.style.fontFamily).toBe(
      '',
    );
  });
});

// docs/specs/008-canvas/3d-view.md "What it shows": a room's name stands on its back wall in the 3D view, so its flat
// name is marked for space-3d.css to hide there; no other element's label is.
// docs/specs/009-elements/office.md "The name": a room's name reads on its Room Signs, never on its floor.
describe("a room's flat name", () => {
  it('is not drawn on the floor, even for a named room', () => {
    const { container } = draw({ ...shape('room'), label: 'Lounge' });
    expect(container.querySelector('[data-room-floor-label]')).toBeNull();
    expect(container.textContent ?? '').not.toContain('Lounge');
  });

  it('shows only while it is being renamed in place, marked as the floor label a 3D view hides', () => {
    const { container } = draw({ ...shape('room'), label: 'Lounge' }, undefined, true);
    expect(container.querySelector('[data-room-floor-label]')).not.toBeNull();
  });

  it('leaves other labels unmarked', () => {
    const { container } = draw({ ...createSticky(0, 0), id: 'note', label: 'Lounge' });
    expect(container.querySelector('[data-room-floor-label]')).toBeNull();
  });
});
