// An event drawn on a task's edge (docs/specs/009-elements/bpmn.md "Events on a task's edge"): a BPMN intermediate
// event whose circle overlaps a task or sub-process is that task's boundary event. It sits on the task's bottom edge,
// its centre on the line, and the task keeps the event's height clear of its label. A task grown for its label used
// to carry the badge it had on its foot up over its name ("Request dan... assessment", run b07).

import { bpmnSymbolOf } from './bpmn';
import type { BoxedElement, Element } from './index';

type Box = BoxedElement & Element;

const symbolOf = (b: Box) => (b.type === 'shape' ? bpmnSymbolOf(b) : undefined);
const isTask = (b: Box) => {
  const s = symbolOf(b);
  return s !== undefined && (s.startsWith('task') || s === 'subprocess');
};
const isEvent = (b: Box) => symbolOf(b)?.startsWith('intermediate') === true;
const meets = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Each boundary event's id with its task's: an intermediate event overlapping a task smaller than it. Linear in the
 *  tasks times the events, both few on a tab. */
export function boundaryEventsOf(boxes: readonly Box[]): Map<string, string> {
  const tasks = boxes.filter(isTask);
  const on = new Map<string, string>();
  if (tasks.length === 0) return on;
  for (const e of boxes) {
    if (!isEvent(e)) continue;
    const t = tasks.find((t) => meets(e, t) && e.width < t.width && e.height < t.height);
    if (t) on.set(e.id, t.id);
  }
  return on;
}

/** The room a task keeps clear of its label: the tallest event on its edge, by task id. */
export function boundaryReserve(
  boxes: readonly Box[],
  on: ReadonlyMap<string, string>,
): Map<string, number> {
  const byId = new Map(boxes.map((b) => [b.id, b] as const));
  const reserve = new Map<string, number>();
  for (const [e, t] of on) reserve.set(t, Math.max(reserve.get(t) ?? 0, byId.get(e)!.height));
  return reserve;
}

/** The event seated on its task's bottom edge: its centre on the line, across where it was, kept inside the corners. */
export function seatOnEdge(event: Box, task: Box): Box {
  const r = event.width / 2;
  const cx = Math.min(Math.max(event.x + r, task.x + r), task.x + task.width - r);
  const x = cx - r;
  const y = task.y + task.height - event.height / 2;
  return x === event.x && y === event.y ? event : { ...event, x, y };
}
