import { describe, expect, it } from 'vitest';
import { boundaryEventsOf, seatOnEdge } from './bpmn-boundary';
import { widenToLabels, type BoxedElement, type Element } from './index';

// docs/specs/009-elements/bpmn.md "Events on a task's edge".
type Box = BoxedElement & Element;
const task = (id: string, x = 0, label = 'Request damage assessment') =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    bpmn: 'task',
    x,
    y: 0,
    width: 130,
    height: 70,
    label,
  }) as Box;
const timer = (id: string, x: number, y: number, bpmn = 'intermediate-timer') =>
  ({ id, type: 'shape', shape: 'circle', bpmn, x, y, width: 40, height: 40, label: '' }) as Box;
const at = (els: Element[], id: string) => els.find((e) => e.id === id) as Box;

describe('boundaryEventsOf', () => {
  it('pairs an intermediate event overlapping a task, and nothing else', () => {
    const els = [
      task('t'),
      timer('on', 100, 50),
      timer('off', 400, 50),
      timer('start', 10, 50, 'start'),
      {
        ...task('big', 0),
        id: 'big',
        bpmn: 'intermediate',
        shape: 'circle',
        width: 200,
        height: 200,
      } as Box,
    ];
    expect([...boundaryEventsOf(els)]).toEqual([['on', 't']]);
    expect(boundaryEventsOf([timer('alone', 0, 0)]).size).toBe(0);
  });
});

describe('seatOnEdge', () => {
  it('centres the event on the foot, inside the corners', () => {
    expect(seatOnEdge(timer('e', 110, 20), task('t'))).toMatchObject({ x: 90, y: 50 });
    expect(seatOnEdge(timer('e', -30, 20), task('t'))).toMatchObject({ x: 0, y: 50 });
    const seated = timer('e', 40, 50);
    expect(seatOnEdge(seated, task('t'))).toBe(seated);
  });
});

describe('widenToLabels with an event on a task', () => {
  it('grows the task clear of the event and seats it on the new foot', () => {
    const out = widenToLabels([task('t'), timer('e', 100, 50)]);
    expect(at(out, 't').height).toBeGreaterThan(70);
    expect(at(out, 'e').y + 20).toBe(at(out, 't').height);
  });

  it('fits a kept task when its event is new, and leaves a kept pair as it is', () => {
    const els = [task('t'), timer('e', 100, 50)];
    expect(at(widenToLabels(els, new Set(['t'])), 't').height).toBeGreaterThan(70);
    expect(widenToLabels(els, new Set(['t', 'e']))).toEqual(els);
  });
});
