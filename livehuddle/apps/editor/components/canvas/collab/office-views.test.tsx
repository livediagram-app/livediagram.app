// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { partShade } from '@livehuddle/avatar/furniture-shading';
import {
  APPLIANCE_WHITE,
  createShape,
  SEAT_FABRIC,
  SEATING_TONES,
  OFFICE_TONES,
  ROOM_DOOR_WIDTH,
  STAGE_FRONT,
  STAGE_TONES,
  type ShapeElement,
} from '@livehuddle/document';
import { FurnitureView, isFurnitureViewShape } from './FurnitureView';
import { RoomView } from './RoomView';
import { StageView } from './StageView';
import { SpeakingStageContext } from './speaking-stage';
import { resetCallSelf, setCallSelf } from '@/lib/calls/calls-store';

afterEach(cleanup);

const shape = (kind: Parameters<typeof createShape>[0], over: Partial<ShapeElement> = {}) =>
  ({ ...createShape(kind, 0, 0), id: kind, ...over }) as ShapeElement;

// docs/specs/009-elements/office.md

// A lit part's top: its colour in the light (furniture-art-style.md "Light").
const lit = (fill: string) => partShade(fill, 'panel').top;

describe('the office views', () => {
  it('draws every piece but the room and the stage from the furniture table', () => {
    for (const kind of [
      'meeting-table',
      'plant',
      'bookshelf',
      'water-cooler',
      'coffee-machine',
      'rug',
    ] as const) {
      expect(isFurnitureViewShape(kind)).toBe(true);
      const { container, unmount } = render(
        <FurnitureView element={shape(kind)} stroke="#94a3b8" sitters={[]} />,
      );
      expect(container.querySelector('svg')).not.toBeNull();
      unmount();
    }
    expect(isFurnitureViewShape('room')).toBe(false);
    expect(isFurnitureViewShape('stage')).toBe(false);
  });

  it('keeps a plant green whatever the theme', () => {
    const { container } = render(
      <FurnitureView element={shape('plant')} stroke="#64748b" sitters={[]} />,
    );
    expect(container.innerHTML).toContain(`stop-color="${lit(OFFICE_TONES.leaf)}"`);
  });

  it('lays a rug in its own fill', () => {
    const { container } = render(
      <FurnitureView element={shape('rug')} stroke="#64748b" fill="#bbf7d0" sitters={[]} />,
    );
    expect(container.innerHTML).toContain(`stop-color="${lit('#bbf7d0')}"`);
  });

  it('names who sits at a meeting table, with no ring under their chair', () => {
    const { container, getByText } = render(
      <FurnitureView
        element={shape('meeting-table')}
        stroke="#64748b"
        sitters={[{ name: 'Sam', color: '#8b5cf6', seat: 4 }]}
      />,
    );
    expect(getByText('Sam')).toBeTruthy();
    // Named, with no ring under the chair (chair.md "Occupied").
    expect(container.querySelectorAll('ellipse[stroke="#8b5cf6"]')).toHaveLength(0);
  });

  it('draws a room at its own size, with a gap in the wall its doorway is in', () => {
    const room = shape('room', { width: 600, height: 400, roomDoor: 'n' });
    const { container } = render(<RoomView element={room} stroke="#64748b" floor="#f5f0e6" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 600 400');
    // The back wall comes in two runs either side of the doorway.
    const backTops = [...svg.querySelectorAll('rect')].filter(
      (r) => r.getAttribute('y') === '0' && r.getAttribute('height') === '10',
    );
    expect(backTops).toHaveLength(2);
    expect(
      Number(backTops[1]!.getAttribute('x')) - Number(backTops[0]!.getAttribute('width')),
    ).toBe(ROOM_DOOR_WIDTH);
    // New rooms arrive unnamed (office.md "The name"), so the label is the kind alone.
    expect(svg.getAttribute('aria-label')).toBe('Room');
  });

  // docs/specs/009-elements/office.md "Stage".
  it('draws a stage at its own size: its top in its fill, boards, a lit and shaded front edge and a plate', () => {
    const stage = shape('stage', { width: 500, height: 150 });
    const { container } = render(<StageView element={stage} stroke="#64748b" floor="#fbf7ef" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 500 150');
    // The boards, the footlights and their glints (docs/specs/009-elements/venue-pieces.md "The stronger Stage").
    expect(svg.querySelectorAll('path')).toHaveLength(3);
    expect(svg.querySelector(`path[fill="${STAGE_TONES.lamp}"]`)).not.toBeNull();
    const face = [...svg.querySelectorAll('rect')].filter(
      (r) => r.getAttribute('y') === String(150 - STAGE_FRONT),
    );
    // The face, shaded by its own gradient (furniture-art-style.md "Light").
    expect(face).toHaveLength(1);
    expect(svg.innerHTML).toContain(`stop-color="${lit('#fbf7ef')}"`);
    expect(svg.getAttribute('aria-label')).toBe('Stage, Stage');
    const unnamed = render(
      <StageView element={{ ...stage, label: '' }} stroke="#64748b" floor="#fbf7ef" />,
    );
    expect(unnamed.container.querySelector('svg')!.getAttribute('aria-label')).toBe('Stage');
  });

  // docs/specs/012-collaboration/meeting-rooms-and-stage.md "The stage shows who is on it".
  it('adds Everyone Can Hear You beside On Stage while you speak from it, unmuted', () => {
    const stage = shape('stage', { width: 500, height: 150 });
    const view = (speaking: string | null) => (
      <SpeakingStageContext value={speaking}>
        <StageView
          element={stage}
          stroke="#64748b"
          floor="#fbf7ef"
          standers={[{ name: 'You', color: '#0af' }]}
        />
      </SpeakingStageContext>
    );
    const { container, rerender, getByText } = render(view('stage'));
    const badge = () => container.querySelector('[data-stage-heard-by-all]');
    expect(getByText('On Stage')).toBeTruthy();
    // Muted: no badge.
    expect(badge()).toBeNull();
    act(() => setCallSelf({ previewMic: 'on' }));
    expect(badge()!.textContent).toBe('Everyone Can Hear You');
    // Another stage, or none: no badge.
    rerender(view('other'));
    expect(badge()).toBeNull();
    act(() => resetCallSelf());
  });
});

// docs/specs/009-elements/furniture-art-style.md "Light", "Materials".
describe('the shaded illustration style', () => {
  it('writes one gradient per material and a soft shadow, and fills its parts from them', () => {
    const { container } = render(
      <FurnitureView element={shape('chair')} stroke="#64748b" sitters={[]} />,
    );
    const svg = container.querySelector('svg')!;
    // The fabric and the wood as panels, the wood as a face, and the shadow.
    expect(svg.querySelectorAll('linearGradient')).toHaveLength(3);
    expect(svg.querySelectorAll('radialGradient')).toHaveLength(1);
    // The backrest's frame and cushion, the seat and its apron.
    expect(svg.querySelectorAll('rect[fill^="url("]')).toHaveLength(4);
    expect(svg.innerHTML).toContain(`stop-color="${lit(SEAT_FABRIC.chair)}"`);
  });

  it("upholsters a chair in the element's own fill, keeping its wood", () => {
    const { container } = render(
      <FurnitureView
        element={shape('chair', { fillColor: '#aa3355' })}
        stroke="#64748b"
        sitters={[]}
      />,
    );
    expect(container.innerHTML).toContain(`stop-color="${lit('#aa3355')}"`);
    expect(container.innerHTML).toContain(`stop-color="${lit(SEATING_TONES.wood)}"`);
  });

  it('makes a machine solid appliance white when it has no fill', () => {
    const { container } = render(
      <FurnitureView element={shape('water-cooler')} stroke="#64748b" sitters={[]} />,
    );
    expect(container.innerHTML).toContain(`stop-color="${lit(APPLIANCE_WHITE)}"`);
  });
});
