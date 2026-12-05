// The plan as list_items and `item ls` answer it (docs/specs/026-plan/plan-agents.md "Reading the plan"): each board
// with its columns and the numbers of the cards in them, the items with their column's name, and the card types
// with their fields, so one read gives everything a write names.
import {
  ATTACHMENTS_FIELD,
  boardShowsType,
  compareRank,
  isArchived,
  isTrashed,
  itemStatus,
  itemTitle,
  resolveStatus,
  resolveType,
  statusKey,
  TRASH_STATUS,
  CURRENCY_DEFAULT,
  ratingScaleOf,
  detailsLabelOf,
  detailsGlyphOf,
  tabGlyphOf,
  isCustomCardField,
  namedDisplay,
  PARENT_FIELD_ID,
  tabsOf,
  typeStatusesOf,
  typeCardLayout,
  type Item,
  type ItemFieldValue,
  type ItemTypeDef,
  type PlanStatusName,
  type PlanBoardOutline,
  boardSortText,
  sortCards,
  linkTypesOf,
  calculatedValuesOf,
  childIndexOf,
  doneStatusesOf,
  hasCalculatedFields,
  showsAsPercent,
  typeIn,
  fieldCardIds,
  fieldImageIds,
  fieldPeople,
  holdsSeveral,
  holdsSeveralImages,
  isBlocksField,
  blockingIndexOf,
  clashText,
  cardRefOrKey,
  prefixOf,
  clashesOf,
  hasBlocksFields,
  formulaProblem,
  formulaResultOf,
  formulaScopeOf,
  isFormulaField,
  shownFormula,
  aggregateOf,
  isLookupField,
  isRollupField,
  calculatedResultOf,
  readableFieldsOf,
  rollupProblem,
  durationMinutes,
  durationText,
  instantIso,
  isTimedRange,
  rangeIso,
  isTimeSpent,
  readTimeValue,
  timePerson,
  type CalculatedValue,
  type CustomFieldDef,
  isRichFieldKey,
  REPEAT_FIELD,
  itemRepeat,
  repeatNext,
  repeatRuleWords,
  type BlockingIndex,
  boardFields,
  isFieldWidgetKey,
  itemAssistantOf,
  type BoardWidgetId,
} from '@liveplanner/items';
import { widgetName } from './board-widget-change';
import type { PictureLink } from './card-pictures';
import { pullRequestLister, type ListedPullRequest } from './card-pull-requests';
import type { PlanState } from './plan-state';

export const NO_BOARD_HINT =
  'This plan has no board yet. Add one (board add in the CLI, add_board in the MCP: a preset such as kanban, or columns by name), ' +
  'or start a plan from a template (kanban, project-planner, bug-triage...).';

interface ListedColumn {
  name: string;
  status: string;
  wipLimit?: number;
  // Its cards count as done (docs/specs/026-plan/plan-board.md "Done columns").
  done?: true;
  // A done column's cards list_items left out (plan-agents.md "What list_items leaves out unless asked"): `cards` is
  // then empty.
  closed?: number;
  cards: string[];
}

export interface ListedBoard {
  title: string;
  tab: string;
  tabId: string;
  kind: PlanBoardOutline['kind'];
  takes: string[] | 'every type';
  // Sort Cards, as "Priority (Highest First)": its columns list their cards in that order.
  sortBy?: string[];
  // Its header widgets in order, by the names change_board takes ("Item Count", "Budget Sum").
  widgets?: string[];
  columns: ListedColumn[];
}

export interface ListedItem {
  ref: string;
  id: string;
  type: string;
  status: string | null;
  column: string | null;
  title: string;
  fields: Record<string, unknown>;
  // Each Time Spent field's entries and running timers, by the field's name (docs/specs/026-plan/item-types.md "Time
  // Spent"); only on a card with any.
  time?: Record<string, ListedTime>;
  // Blocked By (docs/specs/026-plan/item-types.md "Blocked By"): its open blockers' count, and the live cards it
  // blocks ("#7 Copy"); each only when there are any.
  blocked?: number;
  blocks?: string[];
  // Its clashes with open blockers (docs/specs/026-plan/plan-views.md "Dependency clashes"), worst first: "Starts 3
  // days before #4 Design is due"; only on a card with any.
  clashes?: string[];
  // A repeating card's rule (docs/specs/026-plan/items.md "Repeating cards"), in words; only on one.
  repeat?: ListedRepeat;
  // Its linked pull requests with a state (docs/specs/026-plan/github-pull-requests.md "Agents"); only on a card with
  // any.
  pullRequests?: ListedPullRequest[];
  // Handed to the calling assistant (plan-agents.md "Cards handed to an assistant"); only on a list_items call that
  // asked handedToMe.
  handedToYou?: true;
}

interface ListedRepeat {
  rule: string;
  next: string | null;
  timeZone: string;
}

// A card's repeat as agents read it: the rule in words, its next day and its zone. Undefined when it has none.
function listedRepeat(item: Item, now: number): ListedRepeat | undefined {
  const rule = itemRepeat(item);
  return rule
    ? { rule: repeatRuleWords(rule), next: repeatNext(rule, now), timeZone: rule.timeZone }
    : undefined;
}

// A Time Spent field's time as agents read it: who by name, the time as text, when as ISO times.
interface ListedTime {
  entries: { by: string; time: string; at: string }[];
  running: { by: string; since: string }[];
}

// A card's Blocked By facts from the plan's one blocking lookup: none when it neither waits nor blocks.
function listedBlocking(
  index: BlockingIndex,
  item: Item,
  isDone: (status: string | undefined) => boolean,
  types: readonly ItemTypeDef[],
): Pick<ListedItem, 'blocked' | 'blocks' | 'clashes'> {
  const open = index.open.get(item.id);
  const blocks = index.blocks.get(item.id);
  const clashes = open
    ? clashesOf(item, index, (c) => isDone(itemStatus(c))).map((c) =>
        clashText(c.days, c.blocker, types),
      )
    : [];
  return {
    ...(open ? { blocked: open } : {}),
    ...(blocks?.length ? { blocks: blocks.map((c) => `${ref(c, types)} ${itemTitle(c)}`) } : {}),
    ...(clashes.length ? { clashes } : {}),
  };
}

// A card's Time Spent fields with any time, by name; undefined when none has.
function listedTime(
  item: Item,
  type: ItemTypeDef | undefined,
): Record<string, ListedTime> | undefined {
  let out: Record<string, ListedTime> | undefined;
  for (const f of type?.custom ?? []) {
    if (!isTimeSpent(f) || !type!.fields.includes(f.id)) continue;
    const value = readTimeValue(item.fields[f.id]);
    if (value.entries.length === 0 && value.running.length === 0) continue;
    const name = (id: string) => timePerson(value, id).name;
    (out ??= {})[f.label] = {
      entries: value.entries.map((e) => ({
        by: name(e.by),
        time: durationText(e.minutes, false),
        at: new Date(e.at).toISOString(),
      })),
      running: value.running.map((r) => ({
        by: name(r.by),
        since: new Date(r.start).toISOString(),
      })),
    };
  }
  return out;
}

export interface ListedType {
  id: string;
  name: string;
  color: string;
  glyph: string;
  fields: string[];
  custom: {
    id: string;
    name: string;
    kind: string;
    options?: readonly string[];
    linkType?: string;
    // Every card type a Card field links to, linkType first.
    linkTypes?: readonly string[];
    currency?: string;
    // A Rating field's top score.
    scale?: number;
    // A Calculated field's calculation; such a field is read-only (docs/specs/026-plan/item-types.md "Calculated
    // fields").
    calculation?: string;
    // A Formula's expression with field names, its result kind, and why it stopped working (docs/specs/026-plan/
    // item-types.md "Formula fields").
    formula?: string;
    result?: string;
    formulaError?: string;
    // A Rollup's or Lookup's Card field and field by name ("all" for every child), a Rollup's calculation, and why
    // it stopped working (docs/specs/026-plan/item-types.md "Rollup and Lookup fields").
    through?: string;
    aggregate?: string;
    source?: string;
    error?: string;
    // A share drawn as a Percent field is (docs/specs/026-plan/item-types.md "Percent").
    showAs?: 'percent';
    // A Duration field that tracks time, read-only to agents (docs/specs/026-plan/item-types.md "Time Spent").
    timeSpent?: true;
    withTime?: true;
    readOnly?: true;
    onCard?: boolean;
    // A card of the type must have a value for it (docs/specs/026-plan/item-types.md "Required fields").
    required?: boolean;
    // A Person field that tells its person when a card is theirs (item-types.md "Notifies").
    notifies?: boolean;
    multiple?: boolean;
    // A Blocked By field (item-types.md "Blocked By").
    blocks?: boolean;
  }[];
  // The Assignee tells no one (item-types.md "Notifies"); given only when switched off.
  assigneeNotifies?: false;
  // The column a new card of it starts in, by name.
  defaultStatus?: string;
  // The columns its cards may move into, by name, in its order (docs/specs/026-plan/item-types.md "The statuses a
  // type uses"); a status no board names is left out.
  statuses: string[];
  // What its cards show per size, by place and field name, as change_card_types takes it.
  display: Record<string, Record<string, string[]>>;
  // Each tab's icon and Details' (item-types.md "Tab icons"), the defaults filled in.
  tabs: { name: string; fields: string[]; glyph: string }[];
  // Its card prefix (docs/specs/026-plan/item-types.md "Card number prefixes"), stored or made from its name.
  prefix: string;
  detailsLabel: string;
  detailsGlyph: string;
  // An inherited type's base type by name and its own fields by name (docs/specs/026-plan/item-types.md "Inherited
  // types"); every other part is the base's.
  inherits?: string;
  ownFields?: string[];
  // Its card templates (docs/specs/026-plan/plan-agents.md "Card templates"): id, name and the fields each sets, by
  // name. Absent when it has none.
  templates?: { id: string; name: string; fields: string[] }[];
}

interface PlanListing {
  boards: ListedBoard[];
  notOnBoard: string[];
  count: number;
  items: ListedItem[];
  types: ListedType[];
  hint?: string;
}

// What list_items and `item ls` narrow by, as given: card types and columns, each one or several, by name or id.
interface ListingFilter {
  type?: string | readonly string[] | undefined;
  status?: string | readonly string[] | undefined;
}

// The same narrowing resolved to ids, by the names change_items takes (resolveType, resolveStatus), so a filter
// reads a column or type exactly as a write does. A card in any of them is kept.
export interface ResolvedListingFilter {
  types?: string[];
  statuses?: string[];
}

const namesOf = (given: string | readonly string[] | undefined): string[] =>
  (typeof given === 'string' ? [given] : (given ?? [])).filter((n) => n);

type ListingFilterRefusal = { ok: false; code: string; message: string };

// Resolves a listing's filter, or refuses a name the project does not have with the names it does. Trashed cards
// are listed too, so "Trash" (the Trash's own status) is a column a filter may name.
export function resolveListingFilter(
  state: PlanState,
  filter: ListingFilter,
): ({ ok: true } & ResolvedListingFilter) | ListingFilterRefusal {
  const out: ResolvedListingFilter = {};
  for (const name of namesOf(filter.type)) {
    const t = resolveType(name, state.plan.types);
    if (!t.ok) return { ok: false, code: t.code, message: t.message };
    (out.types ??= []).push(t.type.id);
  }
  for (const name of namesOf(filter.status)) {
    if (name === TRASH_STATUS || statusKey(name) === statusKey('Trash')) {
      (out.statuses ??= []).push(TRASH_STATUS);
      continue;
    }
    if (state.plan.statuses.length === 0)
      return {
        ok: false,
        code: 'status_unknown',
        message: `No column "${name}": the plan has no board yet, so no card is in a column.`,
      };
    const s = resolveStatus(name, state.plan.statuses);
    if (!s.ok) return { ok: false, code: s.code, message: s.message };
    (out.statuses ??= []).push(s.status);
  }
  return { ok: true, ...out };
}

// A card as agents name it: its number with its type's prefix ("WI-12"; docs/specs/026-plan/item-types.md "Card number
// prefixes"), "#12" for a type the catalogue lacks. Every form ("WI-12", "#12", "12") reads back as the card.
const ref = (item: Item, types: readonly ItemTypeDef[]) => cardRefOrKey(item, types);

function columnName(status: string | undefined, state: PlanState): string | null {
  if (!status) return null;
  if (status === TRASH_STATUS) return 'Trash';
  return state.plan.statuses.find((s) => s.status === status)?.name ?? null;
}

// A Formula as an agent reads it: its expression with names (as change_card_types takes it back), its result, and
// why it stopped working when it has.
function listedFormula(f: CustomFieldDef, t: ItemTypeDef) {
  const problem = formulaProblem(f, t);
  return {
    formula: shownFormula(f.formula ?? '', formulaScopeOf(t)),
    result: formulaResultOf(f),
    ...(problem ? { formulaError: problem } : {}),
  };
}

// A Rollup or Lookup as an agent reads it (docs/specs/026-plan/item-types.md "Rollup and Lookup fields"): the Card
// field it reads through and the field it reads, by name (as change_card_types takes them back; "all" for every
// child), a Rollup's calculation, its result, and why it stopped working when it has.
function listedRollup(f: CustomFieldDef, t: ItemTypeDef, types: readonly ItemTypeDef[]) {
  const rollup = isRollupField(f);
  const nameOf = (id: string | undefined): string | undefined => {
    if (id === undefined) return undefined;
    for (const ty of types) {
      const hit = readableFieldsOf(ty).find((r) => r.id === id);
      if (hit) return hit.name;
    }
    return id;
  };
  const problem = rollupProblem(f, t, types);
  return {
    through: rollup && !f.through ? 'all' : nameOf(f.through),
    ...(rollup ? { aggregate: aggregateOf(f) } : {}),
    ...(f.source ? { source: nameOf(f.source) } : {}),
    result: calculatedResultOf(f),
    ...(f.result === 'currency' ? { currency: f.currency ?? CURRENCY_DEFAULT } : {}),
    ...(problem ? { error: problem } : {}),
  };
}

// An item's fields with its custom fields under their names ("Severity"), as writes name them; a custom field its
// type no longer has keeps its id. A card link (Parent, a Card field) reads as its card's number and title
// ("#12 Fix login"), which writes take back. A Calculated field's value, worked out (`calculated`), is listed too.
// Formatting runs (`descriptionRich`, `<id>Rich`) are listed when `rich` is true; else left out, and the caller told of
// each card that had any.
function namedFields(
  item: Item,
  types: readonly ItemTypeDef[],
  byId: ReadonlyMap<string, Item>,
  link: PictureLink,
  calculated: Record<string, CalculatedValue> | undefined,
  rich: RichFields,
): Record<string, unknown> {
  const custom = types.find((t) => t.id === item.type)?.custom ?? [];
  const out: Record<string, unknown> = {};
  const fields = calculated ? { ...item.fields, ...calculated } : item.fields;
  let richLeftOut = false;
  for (const [key, value] of Object.entries(fields)) {
    // A repeat reads as its own entry (listedRepeat), in words.
    if (key === REPEAT_FIELD) continue;
    // The title and the status stand on the card itself (`title`, `status`, `column`), so they are said once.
    if (key === 'title' || key === 'status') continue;
    // An AI assistant Assignee says it is one, and who it works for (plan-agents.md "Cards handed to an assistant").
    if (key === 'assignee') {
      const assistant = itemAssistantOf(item);
      if (assistant) {
        out[key] = listedAssistant(assistant);
        continue;
      }
    }
    if (rich !== true && isRichFieldKey(key)) {
      richLeftOut = true;
      continue;
    }
    const field = custom.find((f) => f.id === key);
    const label = field?.label;
    // A name a built-in or another field already uses keeps the id, so nothing is overwritten.
    out[label && !(label in fields) && !(label in out) ? label : key] = listedValue(
      key,
      field,
      value,
      byId,
      link,
      types,
    );
  }
  if (richLeftOut && rich !== true) rich.onLeftOut();
  return out;
}

// An assistant as agents read it: by name, marked, with the person it works for; never its client or person ids.
const listedAssistant = (a: NonNullable<ReturnType<typeof itemAssistantOf>>) => ({
  id: a.id,
  name: a.name,
  color: a.color,
  assistant: true as const,
  worksFor: a.assistant.person.name,
});

// Whether a card's formatting runs are listed: true, or left out with a word to the caller for each card that had some.
export type RichFields = true | { onLeftOut: () => void };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

// A field's value as list_items reads it: a card link as "#12 Fix login", and a field that holds several as a comma
// list of its cards or people's names (docs/specs/026-plan/item-types.md "Holds Several"); the rest as stored.
function listedValue(
  key: string,
  field: CustomFieldDef | undefined,
  value: unknown,
  byId: ReadonlyMap<string, Item>,
  link: PictureLink,
  types: readonly ItemTypeDef[],
): unknown {
  const linkText = (id: string) => {
    const linked = byId.get(id);
    return linked ? `${ref(linked, types)} ${itemTitle(linked)}` : id;
  };
  // An Image field its picture, a Several Images field its list of them, whichever way the value was stored, each as
  // its id and a link the agent can read (docs/specs/026-plan/item-types.md "Image fields"); Attachments each entry
  // as stored, with its link (items.md "Attachments").
  if (field?.kind === 'image') {
    const pictures = fieldImageIds(field, value).map((id) => ({ id, link: link(id) }));
    return holdsSeveralImages(field) ? pictures : (pictures[0] ?? null);
  }
  if (key === ATTACHMENTS_FIELD && Array.isArray(value))
    return value.map((a: unknown) =>
      isObject(a) && typeof a['id'] === 'string' ? { ...a, link: link(a['id']) } : a,
    );
  if (holdsSeveral(field) && field!.kind === 'card')
    return fieldCardIds(field, value).map(linkText).join(', ');
  if (holdsSeveral(field))
    return fieldPeople(field, value)
      .map((p) => p.name)
      .join(', ');
  if ((key === PARENT_FIELD_ID || field?.kind === 'card') && typeof value === 'string')
    return linkText(value);
  // "2h 30m"; a Time Spent field its total (docs/specs/026-plan/item-types.md "Duration").
  // ISO 8601: a moment as its UTC instant, a range as its interval (docs/specs/026-plan/item-types.md "Date and
  // Time", "Date Range").
  if (field?.kind === 'datetime') return instantIso(value) ?? value;
  if (field?.kind === 'daterange') return rangeIso(value as ItemFieldValue) ?? value;
  if (field?.kind === 'duration') {
    const m = durationMinutes(field, value as ItemFieldValue);
    // Ungrouped, so an agent writing it back with change_items keeps the value (item-types.md "Duration").
    return m === undefined ? null : durationText(m, false);
  }
  return value;
}

const withTime = (time: Record<string, ListedTime> | undefined) => (time ? { time } : {});
const withRepeat = (repeat: ListedRepeat | undefined) => (repeat ? { repeat } : {});
const withPullRequests = (pullRequests: ListedPullRequest[] | undefined) =>
  pullRequests ? { pullRequests } : {};

// A card type as list_items answers it: everything change_card_types sets, by the names it takes. Its Default
// State by column name when `statuses` has it.
export function listedType(
  t: ItemTypeDef,
  statuses: readonly PlanStatusName[] = [],
  // The catalogue, naming the fields a Rollup or Lookup reads on other types.
  types: readonly ItemTypeDef[] = [t],
): ListedType {
  const fieldName = (f: string) => (t.custom ?? []).find((c) => c.id === f)?.label ?? f;
  const status = t.defaultStatus;
  return {
    id: t.id,
    name: t.label,
    color: t.color,
    glyph: t.glyph,
    fields: t.fields.filter((f) => !isCustomCardField(f)),
    custom: (t.custom ?? []).map((f) => ({
      id: f.id,
      name: f.label,
      kind: f.kind,
      ...(f.options ? { options: f.options } : {}),
      ...(f.linkType ? { linkType: f.linkType, linkTypes: linkTypesOf(f) } : {}),
      ...(f.kind === 'currency' ? { currency: f.currency ?? CURRENCY_DEFAULT } : {}),
      ...(f.kind === 'rating' ? { scale: ratingScaleOf(f) } : {}),
      ...(f.kind === 'calculated' ? { calculation: f.calculation } : {}),
      ...(isFormulaField(f) ? listedFormula(f, t) : {}),
      ...(isRollupField(f) || isLookupField(f) ? listedRollup(f, t, types) : {}),
      ...(f.kind === 'calculated' && showsAsPercent(f) ? { showAs: 'percent' as const } : {}),
      ...(isTimeSpent(f) ? { timeSpent: true as const } : {}),
      ...(isTimedRange(f) ? { withTime: true as const } : {}),
      ...(f.kind === 'calculated' || isTimeSpent(f) ? { readOnly: true as const } : {}),
      ...(f.onCard ? { onCard: true } : {}),
      ...(f.required ? { required: true } : {}),
      ...(f.notifies ? { notifies: true } : {}),
      ...(holdsSeveral(f) || holdsSeveralImages(f) ? { multiple: true } : {}),
      ...(isBlocksField(f) ? { blocks: true } : {}),
    })),
    ...(t.assigneeNotifies === false ? { assigneeNotifies: false as const } : {}),
    ...(status ? { defaultStatus: statuses.find((s) => s.status === status)?.name ?? status } : {}),
    statuses: typeStatusesOf(
      t,
      statuses.map((s) => s.status),
    ).flatMap((id) => statuses.filter((s) => s.status === id).map((s) => s.name)),
    display: namedDisplay(t, (size) => typeCardLayout(t, size)),
    tabs: tabsOf(t).map((tab) => ({
      name: tab.label,
      fields: tab.fields.map(fieldName),
      glyph: tabGlyphOf(tab),
    })),
    prefix: prefixOf(types, t.id) ?? prefixOf([t], t.id)!,
    detailsLabel: detailsLabelOf(t),
    detailsGlyph: detailsGlyphOf(t),
    ...(t.inherits
      ? {
          inherits: types.find((b) => b.id === t.inherits)?.label ?? t.inherits,
          ownFields: (t.ownFields ?? []).map(fieldName),
        }
      : {}),
    ...(t.templates?.length
      ? {
          templates: t.templates.map((tp) => ({
            id: tp.id,
            name: tp.name,
            // A Rich key reads as its field's name, once.
            fields: [
              ...new Set(
                Object.keys(tp.fields).map((k) =>
                  fieldName(isRichFieldKey(k) ? k.slice(0, -'Rich'.length) : k),
                ),
              ),
            ],
          })),
        }
      : {}),
  };
}

// Each of `types` listed against the plan's columns.
export const listedTypes = (types: readonly ItemTypeDef[], statuses: readonly PlanStatusName[]) =>
  types.map((t) => listedType(t, statuses, types));

// A board's header widgets by name, as change_board answers them. Its fields are read only when it shows a field
// widget, so a board of built-in widgets costs a lookup a widget.
function listedWidgets(
  widgets: readonly BoardWidgetId[],
  takes: string[] | null,
  types: readonly ItemTypeDef[],
): string[] {
  const fields = widgets.some(isFieldWidgetKey)
    ? boardFields({ addTypes: takes ?? undefined }, types, false)
    : [];
  return widgets.map((w) => widgetName(w, fields));
}

// A picture's link when the caller names none: the api's byte read by its path alone (the uploader reads it).
const pathOnlyLink: PictureLink = (id) => `/api/images/${encodeURIComponent(id)}`;

// The boards' columns and the live cards no board shows, sorted as the boards draw them. With `closedOut`, a done
// column lists none of its cards and says how many it left out (list_items' default).
export function listedBoards(
  state: PlanState,
  { closedOut = false }: { closedOut?: boolean } = {},
): { boards: ListedBoard[]; notOnBoard: string[] } {
  const { plan } = state;
  const live = state.items
    .filter((i) => !isTrashed(i) && !isArchived(i))
    .sort((a, b) => compareRank(a.rank, b.rank) || a.key - b.key);
  const onABoard = new Set<string>();
  const byId = new Map(state.items.map((i) => [i.id, i]));
  const isDone = doneStatusesOf(plan.boards);
  const boards = plan.boards.map((b): ListedBoard => {
    const filed = b.kind === 'board';
    return {
      title: b.title,
      tab: b.tabName,
      tabId: b.tabId,
      kind: b.kind,
      // A type the catalogue lacks is named by its id, not the fallback "Item".
      takes: b.types
        ? b.types.map((id) => plan.types.find((t) => t.id === id)?.label ?? id)
        : 'every type',
      ...(b.sortBy ? { sortBy: boardSortText(b.sortBy, plan.types) } : {}),
      ...(b.widgets ? { widgets: listedWidgets(b.widgets, b.types, plan.types) } : {}),
      columns: b.columns.map((c) => {
        const cards = filed
          ? sortCards(
              live.filter(
                (i) =>
                  itemStatus(i) === c.status &&
                  boardShowsType({ addTypes: b.types ?? undefined }, i.type, plan.types),
              ),
              b.sortBy,
              plan.types,
              byId,
              isDone,
            )
          : [];
        for (const i of cards) onABoard.add(i.id);
        const cut = closedOut && isDone(c.status) && cards.length > 0;
        return {
          name: c.name,
          status: c.status,
          ...(c.wipLimit ? { wipLimit: c.wipLimit } : {}),
          ...(c.done ? { done: true as const } : {}),
          ...(cut ? { closed: cards.length } : {}),
          cards: cut ? [] : cards.map((i) => ref(i, plan.types)),
        };
      }),
    };
  });
  return {
    boards,
    notOnBoard: live.filter((i) => !onABoard.has(i.id)).map((i) => ref(i, plan.types)),
  };
}

// Each card as list_items and `item ls` list it, from one read of the plan: the lookups a card's calculated fields,
// blockers and pull requests need are made once, and a card's fields are worked out only when it is listed.
export function itemLister(
  state: PlanState,
  pictureLink: PictureLink = pathOnlyLink,
  rich: RichFields = true,
): (i: Item) => ListedItem {
  const { plan } = state;
  const now = Date.now();
  const byId = new Map(state.items.map((i) => [i.id, i]));
  const isDone = doneStatusesOf(plan.boards);
  // Blocked By, read once for every card, and only when a type has a Blocks field.
  const blocking = hasBlocksFields(plan.types)
    ? blockingIndexOf(state.items, plan.types, isDone)
    : null;
  // Calculated fields (docs/specs/026-plan/item-types.md "Calculated fields"), worked out from what was read, and only
  // when a type has one.
  const calc = hasCalculatedFields(plan.types)
    ? { index: childIndexOf(state.items, plan.types), isDone }
    : null;
  // Linked pull requests' states, as the board picks them, and only when the api answered any.
  const prsOf = pullRequestLister(state.pullRequests, plan.types);
  return (i) => ({
    ref: ref(i, plan.types),
    id: i.id,
    type: i.type,
    status: itemStatus(i) ?? null,
    column: columnName(itemStatus(i), state),
    title: itemTitle(i),
    fields: namedFields(
      i,
      plan.types,
      byId,
      pictureLink,
      calc
        ? calculatedValuesOf(
            i,
            typeIn(plan.types, i.type),
            calc.index,
            calc.isDone,
            byId,
            plan.types,
          )
        : undefined,
      rich,
    ),
    ...withTime(
      listedTime(
        i,
        plan.types.find((t) => t.id === i.type),
      ),
    ),
    ...withRepeat(listedRepeat(i, now)),
    ...(blocking ? listedBlocking(blocking, i, isDone, plan.types) : {}),
    ...withPullRequests(prsOf(i)),
  });
}

// Whether a card is of one of a resolved filter's card types and in one of its columns.
export const passesListingFilter = (filter: ResolvedListingFilter, i: Item): boolean =>
  (!filter.types || filter.types.includes(i.type)) &&
  (!filter.statuses || filter.statuses.includes(itemStatus(i) ?? ''));

// The plan, narrowed by a filter resolveListingFilter resolved, every card listed with its formatting (the CLI's
// `item ls`; list_items pages it with listItemsPage). `pictureLink` makes each picture's link (pictureLinkFor the plan
// on its host), worked out as the fields are read, so listing pictures asks nothing more.
export function planListing(
  state: PlanState,
  filter: ResolvedListingFilter = {},
  pictureLink: PictureLink = pathOnlyLink,
): PlanListing {
  const { plan } = state;
  const { boards, notOnBoard } = listedBoards(state);
  const items = state.items
    .filter((i) => passesListingFilter(filter, i))
    .sort((a, b) => a.key - b.key)
    .map(itemLister(state, pictureLink));
  return {
    boards,
    notOnBoard,
    count: items.length,
    items,
    types: listedTypes(plan.types, plan.statuses),
    ...(plan.boards.length === 0 ? { hint: NO_BOARD_HINT } : {}),
  };
}
