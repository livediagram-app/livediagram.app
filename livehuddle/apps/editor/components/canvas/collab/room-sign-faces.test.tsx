// @vitest-environment jsdom
// docs/specs/009-elements/screen-and-room-sign.md "Who's inside, on the door": up to three faces and +N on the plaque,
// the Who's Inside names, and the walk-up tag only while you are near; nothing of it on a Free sign.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createShape, type ShapeElement } from '@livehuddle/document';
import { resetMeetingLive, setMeetingLive, type SignLive } from '@/lib/office/meeting-live';
import { RoomSignView } from './RoomSignView';
import { signFacesWidth, signNameRight, signNames, SIGN_FACES_MAX } from './RoomSignFaces';

afterEach(() => {
  cleanup();
  act(() => resetMeetingLive());
});

const person = (name: string, self = false) => ({ id: name, name, color: '#336699', self });
const sign = { ...createShape('room-sign', 0, 0), id: 'sign' } as ShapeElement;
const live = (over: Partial<SignLive>): SignLive => ({
  roomId: 'r',
  name: 'Kitchen',
  status: 'in-use',
  count: 0,
  since: null,
  selfInside: false,
  pod: false,
  people: [],
  ...over,
});

describe('signNames', () => {
  it('lists names with "and", marks you, and counts the rest past the cap', () => {
    expect(signNames([], 3)).toBe('');
    expect(signNames([person('Sam', true)], 3)).toBe('Sam (you)');
    expect(signNames([person('Sam'), person('Jo')], 3)).toBe('Sam and Jo');
    expect(signNames([person('A'), person('B'), person('C')], 3)).toBe('A, B and C');
    expect(signNames([person('A'), person('B'), person('C'), person('D'), person('E')], 3)).toBe(
      'A, B, C and 2 more',
    );
  });
});

describe('signFacesWidth', () => {
  it('is nothing with nobody, grows to three discs, and one more disc for +N', () => {
    expect(signFacesWidth(0)).toBe(0);
    expect(signFacesWidth(2)).toBeGreaterThan(signFacesWidth(1));
    expect(signFacesWidth(SIGN_FACES_MAX + 1)).toBeGreaterThan(signFacesWidth(SIGN_FACES_MAX));
    expect(signFacesWidth(9)).toBe(signFacesWidth(SIGN_FACES_MAX + 1));
    expect(signNameRight(3)).toBeGreaterThan(signNameRight(0));
  });
});

describe('RoomSignView faces', () => {
  const show = (snap: SignLive) => {
    act(() => setMeetingLive(new Map([['sign', snap]])));
    return render(<RoomSignView element={sign} />).container;
  };

  it('shows up to three initials and +N while in use, and no tag far away', () => {
    const people = ['Ana Lee', 'Bo Chu', 'Cy Dunn', 'Di Eve', 'Ed Fox'].map((n) => person(n));
    const c = show(live({ count: 5, people }));
    const faces = c.querySelector('[data-room-sign-faces]')!;
    expect(faces.getAttribute('data-room-sign-faces')).toBe('5');
    expect(faces.textContent).toContain('AL');
    expect(faces.textContent).not.toContain('DE');
    expect(c.querySelector('[data-room-sign-more]')!.textContent).toBe('+2');
    expect(c.querySelector('[data-room-sign-tag]')).toBeNull();
  });

  it('hangs the name tag while you walk near', () => {
    const c = show(live({ count: 2, people: [person('Ana'), person('Bo')], near: true }));
    expect(c.querySelector('[data-room-sign-tag]')!.textContent).toBe('Ana and Bo');
  });

  it('shows no faces and no tag on a Free sign', () => {
    const c = show(live({ status: 'free', people: [person('Ghost')], near: true }));
    expect(c.querySelector('[data-room-sign-faces]')).toBeNull();
    expect(c.querySelector('[data-room-sign-tag]')).toBeNull();
  });
});
