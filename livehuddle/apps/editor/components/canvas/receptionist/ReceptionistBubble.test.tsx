// @vitest-environment jsdom

// The Receptionist's bubble (docs/specs/008-canvas/receptionist.md "The welcome", "Asking the Receptionist", "The topics").

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import {
  askReceptionist,
  getReceptionistState,
  openReceptionist,
  resetReceptionistState,
  sayReceptionistFarewell,
  setReceptionistPerson,
  showReceptionistTopic,
} from '@/lib/receptionist/receptionist-store';
import { Space3DOverlayProvider } from '@/components/canvas/space-3d/Space3DOverlay';
import { ViewportStoreProvider } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { createViewportStore } from '@liveworkspace/workbench/lib/viewport-store';
import { Profiler } from 'react';
import { SPEECH_TOP_CLEAR } from '@livehuddle/avatar/speech';
import { ReceptionistBubble } from './ReceptionistBubble';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/telemetry', () => ({ track }));

const bubble = () =>
  render(<ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />);
const replies = () => screen.getAllByRole('button').map((b) => b.textContent);
// His whole line, as a screen reader hears it (the typed text shows a letter at a time).
const said = () => document.querySelector('[aria-live] .sr-only')?.textContent;

beforeEach(() => {
  resetReceptionistState();
  setReceptionistPerson({ speak: true, edit: true }, []);
});
afterEach(() => {
  cleanup();
  resetReceptionistState();
  track.mockReset();
  document.body.innerHTML = '';
});

describe('ReceptionistBubble', () => {
  it('draws nothing while closed', () => {
    const { container } = bubble();
    expect(container.innerHTML).toBe('');
  });

  it('welcomes with every topic in one list, then I’ll Explore and, for an Editor, Leave', () => {
    openReceptionist('welcome');
    render(
      <ReceptionistBubble
        head={{ x: 100, y: 100 }}
        feet={{ x: 100, y: 180 }}
        zoom={1}
        onLeave={() => {}}
      />,
    );
    expect(said()).toBe("Welcome in! I'm the receptionist. What should I show you?");
    const all = replies();
    expect(all).toHaveLength(17);
    expect(all.slice(-2)).toEqual(["I'll Explore", 'Ask to Leave']);
    expect(all).not.toContain('More Topics ›');
    for (const group of ['Talk', 'Meet', 'Move', 'You', 'Space'])
      expect(screen.getByText(group)).toBeTruthy();
  });

  it('answers a topic, rings its control, and goes back to the list', () => {
    const cluster = document.createElement('div');
    cluster.setAttribute('data-zoom-cluster', '');
    cluster.getBoundingClientRect = () =>
      ({ left: 10, top: 20, width: 100, height: 50 }) as DOMRect;
    document.body.appendChild(cluster);
    openReceptionist('welcome');
    bubble();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Getting Around' }));
    fireEvent.click(screen.getByRole('button', { name: 'Getting Around' }));
    expect(track).toHaveBeenCalledWith('UI', 'View', 'ReceptionistTopicGettingAround');
    expect(said()).toMatch(/Arrow keys or a click on the floor/);
    const ring = document.querySelector<HTMLElement>('[data-receptionist-ring]')!;
    expect(ring.style.left).toBe('4px');
    expect(ring.style.width).toBe('112px');
    fireEvent.click(screen.getByRole('button', { name: 'Another Topic' }));
    expect(getReceptionistState().chat).toMatchObject({ topicId: null });
  });

  it('rings nothing for a control that is not on screen, or for a room', () => {
    openReceptionist('welcome');
    bubble();
    act(() => showReceptionistTopic('getting-around'));
    expect(document.querySelector('[data-receptionist-ring]')).toBeNull();
    act(() => showReceptionistTopic('rooms'));
    expect(document.querySelector('[data-receptionist-ring]')).toBeNull();
  });

  it('keeps heard topics in the list with a tick, and closes on I’ll Explore', () => {
    setReceptionistPerson({ speak: true, edit: true }, ['look']);
    askReceptionist();
    bubble();
    expect(said()).toBe('What can I help with?');
    const heard = screen.getByRole('button', { name: /Looking Like Me\s*\(heard\)/ });
    expect(heard.textContent).toMatch(/^✓/);
    expect(screen.getByRole('button', { name: 'Talking to People' })).toBeTruthy();
    // Only an Editor's bubble with somewhere to send him offers Leave.
    expect(screen.queryByRole('button', { name: 'Ask to Leave' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: "I'll Explore" }));
    expect(getReceptionistState().chat.open).toBe(false);
  });

  it('says hello back by first name with the topics straight away, and answers a bell you rang', () => {
    setReceptionistPerson({ speak: true, edit: true }, [], 'Sam');
    openReceptionist('back');
    const { unmount } = bubble();
    expect(said()).toBe('Welcome back, Sam! What can I help with?');
    expect(screen.getByRole('button', { name: 'Getting Around' })).toBeTruthy();
    expect(screen.getByRole('button', { name: "I'll Explore" })).toBeTruthy();
    unmount();
    openReceptionist('bell');
    bubble();
    expect(said()).toBe('You rang, Sam? What can I help with?');
    expect(screen.getByRole('button', { name: 'Getting Around' })).toBeTruthy();
  });

  it('says goodbye with no replies once asked to leave', () => {
    const leave = vi.fn();
    askReceptionist();
    render(
      <ReceptionistBubble
        head={{ x: 100, y: 100 }}
        feet={{ x: 100, y: 180 }}
        zoom={1}
        onLeave={leave}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ask to Leave' }));
    expect(leave).toHaveBeenCalledOnce();
    act(() => sayReceptionistFarewell());
    expect(said()).toBe("Of course. Bring me back any time from the Avatar Pad's menu.");
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('leaves out what the person may not do', () => {
    setReceptionistPerson({ speak: false, edit: false }, []);
    askReceptionist();
    bubble();
    expect(screen.queryByRole('button', { name: 'Say, Actions and React' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Building the Space' })).toBeNull();
  });

  it('flips under his feet when there is no room above him, and keeps off the sides', () => {
    const root = document.createElement('div');
    root.setAttribute('data-canvas-root', '');
    document.body.appendChild(root);
    root.getBoundingClientRect = () => ({ left: 0, right: 400, top: 0, bottom: 800 }) as DOMRect;
    // The card sits 40px past the left edge, and too high to fit above him; it moves with its nudge.
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this === root) return { left: 0, right: 400, top: 0, bottom: 800 } as DOMRect;
        const shift = Number(/translateX\((-?[\d.]+)px\)/.exec(this.style.transform)?.[1] ?? 0);
        return {
          left: -40 + shift,
          right: 300 + shift,
          top: 10,
          bottom: 210,
          width: 340,
          height: 200,
        } as DOMRect;
      });
    openReceptionist('welcome');
    render(<ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />, {
      container: root,
    });
    const dialog = screen.getByRole('dialog', { name: 'Receptionist' });
    expect(dialog.style.top).toBe('180px');
    expect((dialog.firstElementChild as HTMLElement).style.transform).toBe('translateX(56px)');
    spy.mockRestore();
  });

  // docs/specs/008-canvas/3d-view.md "What it shows": in 3D the card stands over his head, drawn in the overlay.
  it('goes back over his head when the 3D view turns on, and into the overlay, never under his feet', () => {
    const root = document.createElement('div');
    root.setAttribute('data-canvas-root', '');
    document.body.appendChild(root);
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this === root) return { left: 0, right: 400, top: 0, bottom: 800 } as DOMRect;
        const shift = Number(/translateX\((-?[\d.]+)px\)/.exec(this.style.transform)?.[1] ?? 0);
        return {
          left: -40 + shift,
          right: 300 + shift,
          top: 10,
          bottom: 210,
          width: 340,
          height: 200,
        } as DOMRect;
      });
    openReceptionist('welcome');
    const card = (on: boolean, node: HTMLElement | null = null) => (
      <Space3DOverlayProvider value={{ on, node }}>
        <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
      </Space3DOverlayProvider>
    );
    const { rerender } = render(card(false), { container: root });
    const dialog = () => screen.getByRole('dialog', { name: 'Receptionist' });
    // Flat, with no room above him, it flips under his feet.
    expect(dialog().style.top).toBe('180px');
    // The 3D view turns on: placed again, over his head.
    rerender(card(true));
    expect(dialog().style.top).toBe('100px');
    // With the overlay drawn, the card is in it, outside the world.
    const overlay = root.appendChild(document.createElement('div'));
    rerender(card(true, overlay));
    expect(overlay.contains(dialog())).toBe(true);
    expect(dialog().style.top).toBe('100px');
    spy.mockRestore();
  });

  // receptionist.md "His bubble": in 3D, with no room over his head for the whole card, it stands beside him, level with
  // his head, on the side with room, its tail dropped, rather than capped to a sliver with no topics showing.
  it('stands beside him in 3D when there is no room over his head', () => {
    const root = document.body.appendChild(document.createElement('div'));
    root.setAttribute('data-canvas-root', '');
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this === root) return { left: 0, right: 1200, top: 0, bottom: 800 } as DOMRect;
        const x = Number(/translateX\((-?[\d.]+)px\)/.exec(this.style.transform)?.[1] ?? 0);
        const y = Number(/translateY\((-?[\d.]+)px\)/.exec(this.style.transform)?.[1] ?? 0);
        // Centred on his head (x 350), its foot just over it (y 210), 200 px tall: more than the room above.
        return {
          left: 200 + x,
          right: 500 + x,
          top: 10 + y,
          bottom: 210 + y,
          width: 300,
          height: 200,
        } as DOMRect;
      });
    openReceptionist('welcome');
    render(
      <Space3DOverlayProvider value={{ on: true, node: null }}>
        <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
      </Space3DOverlayProvider>,
      { container: root },
    );
    const card = screen.getByRole('dialog', { name: 'Receptionist' })
      .firstElementChild as HTMLElement;
    // To his right (more room there), 12 px off his head; its middle level with his head (216: its foot plus the tail),
    // so its top at 116, but never above the top edge's clearance; it stood with its top at 10.
    const lift = Math.max(116, SPEECH_TOP_CLEAR) - 10;
    expect(card.style.transform).toBe(`translateX(162px) translateY(${lift}px)`);
    // No tail: it points at nothing beside him.
    expect(card.querySelector('.rotate-45')).toBeNull();
    spy.mockRestore();
  });

  // QA 2026-11-30: as a guest's view swung into 3D the camera's depth outgrew the fit's range, so the card stood twice its
  // own size on screen; its lift, set in its own px and measured in screen px, flipped a pixel each pass for ever
  // ("Maximum update depth exceeded"). Measured through the scale, it settles at once, standing where it should.
  it('settles beside him in 3D however large the camera draws it', () => {
    const root = document.body.appendChild(document.createElement('div'));
    root.setAttribute('data-canvas-root', '');
    const k = 2;
    const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get: () => 150,
    });
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this === root) return { left: 0, right: 1600, top: 0, bottom: 900 } as DOMRect;
        const x = Number(/translateX\((-?[\d.]+)px\)/.exec(this.style.transform)?.[1] ?? 0);
        const y = Number(/translateY\((-?[\d.]+)px\)/.exec(this.style.transform)?.[1] ?? 0);
        // Drawn at twice its size, its foot over his head (y 300): its own px are two on screen.
        const top = 0 + y * k;
        return {
          left: 200 + x * k,
          right: 200 + 150 * k + x * k,
          top,
          bottom: top + 300,
          width: 150 * k,
          height: 300,
        } as DOMRect;
      });
    const card = () => (
      <Space3DOverlayProvider value={{ on: true, node: null }}>
        <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
      </Space3DOverlayProvider>
    );
    try {
      openReceptionist('welcome');
      const { rerender } = render(card(), { container: root });
      const inner = screen.getByRole('dialog', { name: 'Receptionist' })
        .firstElementChild as HTMLElement;
      const y = Number(/translateY\((-?[\d.]+)px\)/.exec(inner.style.transform)?.[1] ?? 0);
      // Its middle level with his head (its foot plus the tail), on screen: the lift is in its own px.
      expect(Math.abs(y * k + 150 - (300 + 6))).toBeLessThanOrEqual(k * 2);
      // Measured again where it stands, it stays put.
      const placed = inner.style.transform;
      rerender(card());
      expect(inner.style.transform).toBe(placed);
    } finally {
      spy.mockRestore();
      if (width) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', width);
    }
  });

  // receptionist.md "His bubble" (Work Tracker 1256): on a 390 x 844 phone his head stood near the top, so the card went
  // under his feet over the desk's Welcome, or in 3D was capped to a sliver. The view pans to make room over his head,
  // the card never covers a Welcome under his feet, and a capped card keeps 160 px of its topics.
  describe('on a phone with no room over his head', () => {
    // The card 300 px wide and 200 tall, its foot over his head, moved down by the view's pan (offset y, zoom 1).
    let root: HTMLElement;
    let welcome: HTMLElement;
    let store: ReturnType<typeof createViewportStore>;
    let spy: MockInstance<(this: HTMLElement) => DOMRect>;
    // In 3D the camera's depth scales the card by 1.5, times the dialog's own scale.
    let depth = 1;
    const dialog = () => screen.getByRole('dialog', { name: 'Receptionist' });
    const list = () => dialog().querySelector<HTMLElement>('.flex.min-h-0.flex-col') as HTMLElement;
    const frame = () => act(() => new Promise((done) => setTimeout(done, 40)));
    beforeEach(() => {
      depth = 1;
      store = createViewportStore(1);
      root = document.body.appendChild(document.createElement('div'));
      root.setAttribute('data-canvas-root', '');
      // A desk's Welcome under his feet (his feet at 296 before any pan), moved with the view.
      welcome = document.body.appendChild(document.createElement('div'));
      welcome.setAttribute('data-bubble-keep-clear', '');
      spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this === root) return { left: 0, right: 390, top: 0, bottom: 844 } as DOMRect;
        const y = store.get().offset.y;
        if (this === welcome)
          return {
            left: 114,
            right: 276,
            top: 310 + y,
            bottom: 346 + y,
            width: 162,
            height: 36,
          } as DOMRect;
        const scale = Number(
          /scale\(([\d.]+)\)/.exec(this.parentElement?.style.transform ?? '')?.[1] ?? 1,
        );
        const w = 300 * depth * scale;
        const h = 200 * depth * scale;
        const shift = Number(/translateX\((-?[\d.]+)px\)/.exec(this.style.transform)?.[1] ?? 0);
        // Its foot over his head (x 190, y 210 + pan).
        return {
          left: 190 - w / 2 + shift,
          right: 190 + w / 2 + shift,
          top: 210 + y - h,
          bottom: 210 + y,
          width: w,
          height: h,
        } as DOMRect;
      });
      openReceptionist('welcome');
    });
    afterEach(() => spy.mockRestore());

    it('pans the view down so the card stands over his head at its own height', async () => {
      render(
        <ViewportStoreProvider store={store}>
          <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
        </ViewportStoreProvider>,
        { container: root },
      );
      await frame();
      // Room over his head: 216 - 6 - SPEECH_TOP_CLEAR; the card is 200 tall, so the view pans by the shortfall.
      expect(store.get().offset.y).toBe(200 - (216 - 6 - SPEECH_TOP_CLEAR));
      expect(dialog().style.top).toBe('100px');
      expect(list().style.maxHeight).toBe('');
    });

    it('never goes under his feet over a Welcome where the view cannot pan, and keeps 160 px of topics', () => {
      render(<ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />, {
        container: root,
      });
      // Under his feet it would cover the Welcome on a 390 px screen with no side to move to: over his head, capped.
      expect(dialog().style.top).toBe('100px');
      expect(list().style.maxHeight).toBe('160px');
    });

    it('still goes under his feet where nothing there is kept clear', () => {
      welcome.remove();
      render(<ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />, {
        container: root,
      });
      expect(dialog().style.top).toBe('180px');
    });

    it('in 3D pans too, and reads at its own size however near the camera', async () => {
      depth = 1.5;
      const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
        configurable: true,
        get: () => 300,
      });
      try {
        render(
          <ViewportStoreProvider store={store}>
            <Space3DOverlayProvider value={{ on: true, node: null }}>
              <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
            </Space3DOverlayProvider>
          </ViewportStoreProvider>,
          { container: root },
        );
        await frame();
        // Scaled back by the depth: 300 px wide on screen, not 450 past a phone's sides.
        const card = dialog().firstElementChild as HTMLElement;
        expect(Math.round(card.getBoundingClientRect().width)).toBe(300);
        // The view panned to make room over his head, and it stands there whole, with its tail, never beside him.
        expect(store.get().offset.y).toBeGreaterThan(0);
        expect(dialog().style.top).toBe('100px');
        expect(list().style.maxHeight).toBe('');
        expect(card.style.transform).not.toContain('translateY');
        expect(card.querySelector('.rotate-45')).not.toBeNull();
      } finally {
        if (width) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', width);
      }
    });

    // A phone's load: the flat view's first pass put the card under his feet, then the 3D view turned on. Under his
    // feet the card wears no fit, so the depth measured there scaled the fit on every pass, never settling ("Maximum
    // update depth exceeded"). It goes over his head, fits once, and a measure of the same box sets nothing again.
    it('settles when the 3D view turns on under his feet, and a repeated measure sets nothing', () => {
      welcome.remove();
      depth = 1.5;
      const width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
        configurable: true,
        get: () => 300,
      });
      const renders = vi.fn();
      const card = (on: boolean) => (
        <Profiler id="bubble" onRender={renders}>
          <Space3DOverlayProvider value={{ on, node: null }}>
            <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
          </Space3DOverlayProvider>
        </Profiler>
      );
      try {
        const { rerender } = render(card(false), { container: root });
        expect(dialog().style.top).toBe('180px');
        rerender(card(true));
        expect(dialog().style.top).toBe('100px');
        const inner = dialog().firstElementChild as HTMLElement;
        expect(Math.round(inner.getBoundingClientRect().width)).toBe(300);
        renders.mockClear();
        rerender(card(true));
        expect(renders).toHaveBeenCalledTimes(1);
      } finally {
        if (width) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', width);
      }
    });
  });

  // A Community link: the Community bar takes the canvas's top, so the card's height sat right at the room over his head.
  // Measured over his head it was a little too tall, under his feet a little short, and each pass flipped its place
  // ("Maximum update depth exceeded"). It keeps a place, in a bounded number of renders.
  it('keeps a place under the Community bar when each place measures the card differently', () => {
    const root = document.body.appendChild(document.createElement('div'));
    root.setAttribute('data-canvas-root', '');
    const spy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this === root) return { left: 0, right: 390, top: 48, bottom: 844 } as DOMRect;
        const under = this.closest<HTMLElement>('[role=dialog]')?.style.top === '180px';
        // Over his head (foot at 210) too tall for the room; under his feet (top at 306) short enough to go back.
        const h = under ? 40 : 200;
        const top = under ? 306 : 210 - h;
        return { left: 40, right: 340, top, bottom: top + h, width: 300, height: h } as DOMRect;
      });
    const renders = vi.fn();
    openReceptionist('welcome');
    try {
      expect(() =>
        render(
          <Profiler id="bubble" onRender={renders}>
            <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
          </Profiler>,
          { container: root },
        ),
      ).not.toThrow();
      expect(renders.mock.calls.length).toBeLessThanOrEqual(10);
      expect(screen.getByRole('dialog', { name: 'Receptionist' })).toBeTruthy();
    } finally {
      spy.mockRestore();
    }
  });

  // Work Tracker 912: on a 390 px phone the welcome ran off the screen's right edge. His head's canvas point and the
  // zoom stay the same through a pan, a camera fit or a resize, so the card is placed again on each, near either edge.
  describe('kept on screen as the view or the window changes', () => {
    // The canvas, a phone's width; the card 300 px wide, standing where the view puts it (`pan`), moved by its nudge.
    let pan = 0;
    let spy: MockInstance<(this: HTMLElement) => DOMRect>;
    let root: HTMLElement;
    const nudge = () =>
      (screen.getByRole('dialog', { name: 'Receptionist' }).firstElementChild as HTMLElement).style
        .transform;
    const frame = () => act(() => new Promise((done) => setTimeout(done, 40)));
    beforeEach(() => {
      pan = 0;
      root = document.body.appendChild(document.createElement('div'));
      root.setAttribute('data-canvas-root', '');
      spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this === root) return { left: 0, right: 390, top: 0, bottom: 844 } as DOMRect;
        const shift = Number(/translateX\((-?[\d.]+)px\)/.exec(this.style.transform)?.[1] ?? 0);
        const left = 40 + pan + shift;
        return {
          left,
          right: left + 300,
          top: 300,
          bottom: 500,
          width: 300,
          height: 200,
        } as DOMRect;
      });
      openReceptionist('welcome');
    });
    afterEach(() => spy.mockRestore());

    it('nudges back inside the right edge after the view pans him there', async () => {
      const store = createViewportStore(1);
      render(
        <ViewportStoreProvider store={store}>
          <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
        </ViewportStoreProvider>,
        { container: root },
      );
      // 40..340 fits inside 16..374.
      expect(nudge()).toBe('');
      // The camera moves him 120 px right: 160..460, past the right edge.
      pan = 120;
      act(() => store.setOffset({ x: 120, y: 0 }));
      await frame();
      expect(nudge()).toBe('translateX(-86px)');
      // And back near the left edge: 16 px in from it.
      pan = -60;
      act(() => store.setOffset({ x: -60, y: 0 }));
      await frame();
      expect(nudge()).toBe('translateX(36px)');
    });

    it('nudges back inside after the window resizes, with no view to watch', async () => {
      render(<ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />, {
        container: root,
      });
      expect(nudge()).toBe('');
      pan = 100;
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      await frame();
      expect(nudge()).toBe('translateX(-66px)');
    });

    it('stops watching once it closes', async () => {
      const store = createViewportStore(1);
      const { rerender } = render(
        <ViewportStoreProvider store={store}>
          <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
        </ViewportStoreProvider>,
        { container: root },
      );
      act(() => resetReceptionistState());
      rerender(
        <ViewportStoreProvider store={store}>
          <ReceptionistBubble head={{ x: 100, y: 100 }} feet={{ x: 100, y: 180 }} zoom={1} />
        </ViewportStoreProvider>,
      );
      const calls = spy.mock.calls.length;
      act(() => store.setOffset({ x: 50, y: 0 }));
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      await frame();
      expect(spy.mock.calls.length).toBe(calls);
    });
  });
});
