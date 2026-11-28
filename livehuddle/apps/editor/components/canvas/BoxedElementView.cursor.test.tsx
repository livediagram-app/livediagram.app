// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createSticky, type BoxedElement } from '@livehuddle/document';
import { BoxedElementView } from '@/components/canvas/BoxedElementView';

// docs/specs/013-workspace/share-roles.md: a Participant moves stickies and what it added, nothing else, so the
// move cursor shows only where a drag would start.

function wrapperFor(props: {
  readOnly: boolean;
  movable?: boolean;
  locked?: boolean;
  remoteSelectors?: { id: string; name: string; color: string; holds: boolean }[];
}) {
  const element = { ...createSticky(0, 0), locked: props.locked } as BoxedElement;
  const { container } = render(
    <BoxedElementView
      element={element}
      isSelected={false}
      isEditing={false}
      showHandles={false}
      showAnchors={false}
      onBeginDrag={vi.fn()}
      onBeginEdit={vi.fn()}
      onCommitLabel={vi.fn()}
      onCancelEdit={vi.fn()}
      onFollowLink={vi.fn()}
      onContextSelect={vi.fn()}
      tabSummaries={[]}
      readOnly={props.readOnly}
      movable={props.movable}
      remoteSelectors={props.remoteSelectors ?? []}
    />,
  );
  return container.querySelector<HTMLElement>(`[data-element-id="${element.id}"]`)!;
}

describe('the move cursor', () => {
  it('shows on an element an Editor can drag', () => {
    expect(wrapperFor({ readOnly: false }).className).toContain('cursor-move');
  });

  it('shows on an element a Participant may move', () => {
    expect(wrapperFor({ readOnly: true, movable: true }).className).toContain('cursor-move');
  });

  it('is the plain arrow on an element a Participant may not move', () => {
    const cls = wrapperFor({ readOnly: true, movable: false }).className;
    expect(cls).not.toContain('cursor-move');
    expect(cls).toContain('cursor-default');
  });

  // docs/specs/008-canvas/element-locking.md: a press on a locked element is the canvas's, so it wears the canvas's
  // cursor and is marked for the canvas to take its press.
  it('wears no cursor of its own when locked, and is marked locked', () => {
    const wrapper = wrapperFor({ readOnly: false, locked: true });
    expect(wrapper.className).not.toMatch(/cursor-(move|default|not-allowed|text)/);
    expect(wrapper.hasAttribute('data-element-locked')).toBe(true);
    expect(wrapper.querySelector('[data-locked-mark]')).not.toBeNull();
    expect(wrapperFor({ readOnly: false }).hasAttribute('data-element-locked')).toBe(false);
  });
});

// docs/specs/007-editor/editor-app.md "Concurrent-selection lock": an Editor's or Participant's selection locks the
// element for everyone else; a Viewer's only shows its disc.
describe('a remote selection', () => {
  const peer = { id: 'p1', name: 'Jae', color: '#8b5cf6' };

  it('locks the element when its holder edits', () => {
    const cls = wrapperFor({
      readOnly: false,
      remoteSelectors: [{ ...peer, holds: true }],
    }).className;
    expect(cls).toContain('cursor-not-allowed');
  });

  it('leaves the element free when a Viewer selected it', () => {
    const cls = wrapperFor({
      readOnly: false,
      remoteSelectors: [{ ...peer, holds: false }],
    }).className;
    expect(cls).not.toContain('cursor-not-allowed');
    expect(cls).toContain('cursor-move');
  });
});
