// @vitest-environment jsdom

import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livehuddle/document';
import { seatPoints } from '@livehuddle/avatar/seats';
import { setReal3DPicker } from '@/lib/real-3d/real-3d-pick';
import type { PeerRowsSource } from '@/lib/peer-motion';
import { PieceHoverTip } from './PieceHoverTip';

// A piece's hover in Real 3D (docs/specs/009-elements/chair.md "A taken seat can't be chosen", Work Tracker 1562; and
// team-pieces.md's Signpost): walking, a taken seat names who has it, beside the pointer; editing, seats say nothing.

const rows = vi.hoisted(() => ({ current: [] as unknown[] }));
vi.mock('@/hooks/collab/usePeerRows', () => ({ readPeerAvatarRows: () => rows.current }));

const sofa = { id: 'sofa', type: 'shape', shape: 'sofa', x: 0, y: 0, width: 136, height: 76 };
const [left] = seatPoints({ ...sofa, shape: 'sofa' });
const board = [sofa] as unknown as Element[];

let main: HTMLElement;
beforeEach(() => {
  vi.useFakeTimers();
  main = document.createElement('main');
  document.body.append(main);
  rows.current = [
    { name: 'Sam', avatar: { x: 0, y: 0, seatedOn: 'sofa', seat: { index: 0, at: 1, tie: 0.5 } } },
  ];
  setReal3DPicker(() => ({ id: 'sofa', point: left!, z: 30 }));
});
afterEach(() => {
  setReal3DPicker(null);
  main.remove();
  vi.useRealTimers();
});

const hover = (
  init: Partial<{ buttons: number; pointerType: string }> = {},
  on: HTMLElement = main,
) =>
  act(() => {
    const e = new MouseEvent('pointermove', {
      clientX: 40,
      clientY: 50,
      buttons: init.buttons ?? 0,
      bubbles: true,
    });
    Object.defineProperty(e, 'pointerType', { value: init.pointerType ?? 'mouse' });
    on.dispatchEvent(e);
    vi.advanceTimersByTime(20);
  });

const tip = () => document.querySelector('[data-piece-hover]');

describe('PieceHoverTip', () => {
  it('names who sits on the seat under the pointer while walking, and goes on leaving', () => {
    render(
      <PieceHoverTip
        mainRef={{ current: main }}
        elements={board}
        walking
        peers={{} as PeerRowsSource}
      />,
    );
    hover();
    expect(tip()?.textContent).toBe('Taken by Sam');
    act(() => {
      main.dispatchEvent(new MouseEvent('pointerleave'));
    });
    expect(tip()).toBeNull();
  });

  it('says nothing for a finger or a held button', () => {
    render(
      <PieceHoverTip
        mainRef={{ current: main }}
        elements={board}
        walking
        peers={{} as PeerRowsSource}
      />,
    );
    hover({ pointerType: 'touch' });
    expect(tip()).toBeNull();
    hover({ buttons: 1 });
    expect(tip()).toBeNull();
  });

  // The seat under the Call dock or the corner cluster is hidden by it: the pointer is on the chrome, not the seat.
  it('says nothing over the Call dock or other chrome standing over the scene', () => {
    const dock = document.createElement('div');
    dock.setAttribute('data-call-dock', '');
    const inDock = document.createElement('span');
    dock.append(inDock);
    const cluster = document.createElement('div');
    cluster.setAttribute('data-cluster-buttons', '');
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    main.append(dock, cluster, menu);
    render(
      <PieceHoverTip
        mainRef={{ current: main }}
        elements={board}
        walking
        peers={{} as PeerRowsSource}
      />,
    );
    for (const over of [inDock, cluster, menu]) {
      hover({}, over);
      expect(tip()).toBeNull();
    }
    hover();
    expect(tip()?.textContent).toBe('Taken by Sam');
    hover({}, inDock);
    expect(tip()).toBeNull();
  });

  it('listens to nothing while editing a tab with no signpost', () => {
    render(
      <PieceHoverTip
        mainRef={{ current: main }}
        elements={board}
        walking={false}
        peers={{} as PeerRowsSource}
      />,
    );
    hover();
    expect(tip()).toBeNull();
  });

  // team-pieces.md "Pressing an arm in Real 3D": a Signpost's arm says where it walks to, in Edit or Walk.
  it("says where a Signpost's arm walks to, with a seat on the tab too", () => {
    const host = document.createElement('div');
    host.setAttribute('data-element-id', 'post');
    host.setAttribute('data-element-kind', 'signpost');
    const arm = document.createElement('button');
    arm.setAttribute('data-signpost-arm', '0');
    arm.setAttribute('aria-label', 'Walk to Kitchen');
    host.append(arm);
    main.append(host);
    setReal3DPicker(() => ({ id: 'post', point: { x: 0, y: 0 }, z: 40 }));
    const post = {
      id: 'post',
      type: 'shape',
      shape: 'signpost',
      x: 300,
      y: 0,
      width: 40,
      height: 60,
    };
    const withPost = [...board, post] as unknown as Element[];
    render(
      <PieceHoverTip
        mainRef={{ current: main }}
        elements={withPost}
        walking={false}
        peers={{} as PeerRowsSource}
      />,
    );
    hover();
    expect(tip()?.textContent).toBe('Walk to Kitchen');
  });
});
