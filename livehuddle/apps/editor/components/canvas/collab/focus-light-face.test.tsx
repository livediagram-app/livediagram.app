// @vitest-environment jsdom
// docs/specs/009-elements/team-pieces.md "Focus Light": the light's face and words follow its store entry, and a Hot
// Desk's card shows the same colour as a dot.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createShape, FOCUS_LIGHT_TONES, type ShapeElement } from '@livehuddle/document';
import { resetDeskLights, setDeskLights, type DeskLight } from '@/lib/office/focus-lights';
import { FocusLightFace, focusLightTone, focusLightWords } from './FocusLightFace';
import { HotDeskLightDot } from './HotDeskLightDot';

afterEach(() => {
  cleanup();
  act(() => resetDeskLights());
});

const light = { ...createShape('focus-light', 0, 0), id: 'l' } as ShapeElement;
const state = (over: Partial<DeskLight>): DeskLight => ({
  light: 'off',
  who: null,
  self: false,
  status: null,
  desk: true,
  ...over,
});

describe('focusLightWords', () => {
  it('names the colour, the sitter and why, and says when there is no desk or nobody', () => {
    expect(focusLightWords(state({ light: 'red', who: 'Priya', status: 'focus' }))).toMatch(
      /^Focus Light: Red, Priya is /,
    );
    expect(focusLightWords(state({ light: 'green', who: 'Me', self: true }))).toBe(
      'Focus Light: Green, Me (you)',
    );
    expect(focusLightWords(state({}))).toBe('Focus Light: Off, nobody at this desk');
    expect(focusLightWords(state({ desk: false }))).toBe('Focus Light: Off, No Desk');
    expect(focusLightWords(undefined)).toBe('Focus Light: Off, No Desk');
    expect(focusLightTone('off')).toBeNull();
    expect(focusLightTone('red')).toBe(FOCUS_LIGHT_TONES.red);
  });
});

describe('FocusLightFace', () => {
  it('glows with its entry and goes off when it changes', () => {
    const { container } = render(<FocusLightFace element={light} />);
    expect(container.querySelector('[data-focus-light]')!.getAttribute('data-focus-light')).toBe(
      'off',
    );
    act(() => setDeskLights(new Map([['l', state({ light: 'red', who: 'Sam', status: 'dnd' })]])));
    const svg = container.querySelector('[data-focus-light]')!;
    expect(svg.getAttribute('data-focus-light')).toBe('red');
    expect(svg.getAttribute('aria-label')).toMatch(/Red, Sam is/);
    act(() => setDeskLights(new Map([['l', state({})]])));
    expect(container.querySelector('[data-focus-light]')!.getAttribute('data-focus-light')).toBe(
      'off',
    );
  });
});

describe('HotDeskLightDot', () => {
  it('draws nothing while nobody sits, and the colour while someone does', () => {
    const { container } = render(
      <svg>
        <HotDeskLightDot deskId="h" cx={5} cy={5} />
      </svg>,
    );
    expect(container.querySelector('[data-hot-desk-light]')).toBeNull();
    act(() => setDeskLights(new Map([['h', state({ light: 'green', who: 'Jo' })]])));
    expect(
      container.querySelector('[data-hot-desk-light]')!.getAttribute('data-hot-desk-light'),
    ).toBe('green');
  });
});
