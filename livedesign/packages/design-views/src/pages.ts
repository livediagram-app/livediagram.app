// The `pages` view (docs/specs/024-agents/pages-for-agents.md "Reading: the pages view"): an
// Pages tab's pages in row order, each with its rectangle and the refs of what is on it, and the
// layouts each kind on the tab offers. Kept to the budget like every view: whole lines in order, then what was left out.
import {
  pageSummaries,
  type ModelPartSummary,
  type PagesView,
  type ViewDoor,
} from '@livedesign/api-schema';
import {
  elementIdsOnPage,
  pagesOf,
  layOutPages,
  PAGE_SIZES,
  type Element,
  type PageKind,
} from '@livedesign/design';
import { listedLayers, photosOf } from '@livedesign/photo-engine';
import { layoutCatalogueFor } from '@livedesign/templates';
import { fitLines, fitOf, type ViewLine, type ViewResult } from './budget';
import { headerLine, viewHeader } from './header';
import type { ViewModel } from './model';
import { isObject } from './fields';
import { outlineLine } from './outline';
import { shownFields } from './show';
import { jsonString } from './text';
import { depthFirst } from './tree';

type PagesOptions = { budget?: number; door?: ViewDoor };

const PAGE = { one: 'page line', many: 'page lines' };
const LAYOUTS = { one: 'layout line', many: 'layout lines' };
const ELEMENT = { one: 'element line', many: 'element lines' };

const KIND_ORDER: readonly PageKind[] = ['logo', 'wireframe', 'photo'];
const PHOTO_LAYER = { one: 'layer line', many: 'layer lines' };
const MODEL_PART = { one: 'part line', many: 'part lines' };

const mm = (v: number) => String(Math.round(v * 100) / 100);
const triple = (v: readonly number[]) => v.map(mm).join(',');

/** One part of a model page, as the "model" change takes it back. */
export function modelPartLine(p: ModelPartSummary): string {
  const bits = [
    `part ${p.id}`,
    p.shape,
    ...(p.name ? [jsonString(p.name)] : []),
    ...(p.text ? [`text ${jsonString(p.text)}`] : []),
    `${p.size.map(mm).join('x')} mm`,
    `at ${triple(p.at)}`,
    ...(p.turn && p.turn.some((t) => t) ? [`turn ${triple(p.turn)}`] : []),
    p.hole ? 'hole' : p.colour,
    ...(p.group ? [`group ${p.group}`] : []),
    ...(p.radius ? [`radius ${mm(p.radius)}`] : []),
    ...(p.sides ? [`sides ${p.sides}`] : []),
    ...(p.top !== undefined ? [`top ${mm(p.top)}`] : []),
    ...(p.wall ? [`wall ${mm(p.wall)}`] : []),
    ...(p.thickness ? [`thickness ${mm(p.thickness)}`] : []),
  ];
  return bits.join(' · ');
}

const sizeName = (size: keyof typeof PAGE_SIZES, orientation: 'portrait' | 'landscape' | null) => {
  const s = PAGE_SIZES[size];
  return orientation === 'landscape' ? s.landscape : s.portrait;
};

// The most characters one item list prints, and the items it shows (a layout's lists are short).
const ITEMS_LINE_MAX = 240;

// The text of one item of a list field: its words and numbers, in field order.
const itemText = (item: unknown): string =>
  isObject(item)
    ? Object.values(item)
        .filter(
          (v): v is string | number =>
            (typeof v === 'string' && v.trim() !== '') || typeof v === 'number',
        )
        .map(String)
        .join(' / ')
    : typeof item === 'string' || typeof item === 'number'
      ? String(item)
      : '';

/** What an element's lists hold (process steps, stats, timeline points, chart data), one line each under
 *  its outline line: the content a layout's sample is replaced in, which the outline only counts. */
export function itemLines(el: Element): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(shownFields(el).fields)) {
    if (!Array.isArray(value) || value.length === 0) continue;
    const items = value.map(itemText).filter(Boolean);
    if (items.length === 0) continue;
    const line = `    ${key}: ${items.join(' | ')}`;
    out.push(line.length > ITEMS_LINE_MAX ? `${line.slice(0, ITEMS_LINE_MAX - 1)}…` : line);
  }
  return out;
}

export function pagesView(model: ViewModel, options: PagesOptions = {}): ViewResult<PagesView> {
  const tab = model.tab;
  const header = viewHeader('pages', model.facts);
  const door = options.door ?? 'cli';
  const laid = layOutPages(pagesOf(tab));
  const printed = new Set(model.printed.map((el) => el.id));
  const pages = pageSummaries(tab).map((p) => ({
    ...p,
    // Refs of what the views print (elements on hidden layers are counted in the header only).
    refs: [...elementIdsOnPage(tab.elements, laid, p.id)]
      .filter((id) => printed.has(id))
      .map((id) => model.refs.refOf(id)),
  }));
  // Kinds that take layouts: not a photo (its picture).
  const kinds = KIND_ORDER.filter((k) => k !== 'photo' && pages.some((p) => p.kind === k));
  const photos = photosOf(tab);
  const layouts = kinds.map((kind) => ({
    kind,
    layouts: layoutCatalogueFor(kind).layouts.map((l) => ({ id: l.id, label: l.label })),
  }));

  // Every element in reading order, so a page's elements print as the outline does.
  const reading = depthFirst(model.tree.roots);
  const lines: ViewLine[] = [];
  for (const p of pages) {
    const { x, y, width, height } = p.rect;
    const on = new Set(p.refs);
    const nodes = reading.filter((node) => on.has(model.refs.refOf(node.el.id)));
    const photo = p.kind === 'photo' ? photos[p.id] : undefined;
    const facts = [
      photo
        ? `photo ${photo.width}x${photo.height} px, ${photo.layers.length} layer${photo.layers.length === 1 ? '' : 's'}`
        : p.kind === 'model'
          ? `model on ${p.plateSize ? `${p.plateSize.width}x${p.plateSize.depth} mm plate` : 'plate'}${p.plate ? ` (${p.plate})` : ''}, ${p.parts?.length ?? 0} part${p.parts?.length === 1 ? '' : 's'}`
          : `${p.kind ?? 'blank'} ${sizeName(p.size, p.orientation)}`,
      `at ${x},${y} ${width}x${height}`,
      ...(p.background ? [`background ${p.background}`] : []),
      ...(p.locked ? ['locked'] : []),
      p.refs.length ? `${p.refs.length} element${p.refs.length === 1 ? '' : 's'}` : 'empty',
    ];
    lines.push({
      text: `page ${p.place}${p.name ? ` ${jsonString(p.name)}` : ''} ${p.id} · ${facts.join(' · ')}`,
      noun: PAGE,
    });
    // A photo's layers, top first, as the Layers tab lists them (docs/specs/031-photo/photo-pages.md
    // "Agents"): name, kind, visibility, opacity and blend mode.
    if (photo)
      for (const { layer, depth } of listedLayers(photo.layers))
        lines.push({
          text: `${'  '.repeat(depth + 1)}layer ${jsonString(layer.name)} · ${layer.layerKind}${layer.visible === false ? ' · hidden' : ''}${layer.opacity !== undefined && layer.opacity < 1 ? ` · ${Math.round(layer.opacity * 100)}%` : ''}${layer.blend ? ` · ${layer.blend}` : ''}`,
          noun: PHOTO_LAYER,
        });
    // A model's parts (docs/specs/032-model/model-pages.md "Agents"), in the model's order: what the "model" change
    // sets, in mm, Z up, `at` the part's bottom centre.
    for (const part of p.kind === 'model' ? (p.parts ?? []) : [])
      lines.push({ text: `  ${modelPartLine(part)}`, noun: MODEL_PART });
    // What is on it, one outline line each: the refs and text a layout's sample is replaced by.
    for (const node of nodes) {
      lines.push({ text: outlineLine(model, node, 1), noun: ELEMENT });
      for (const text of itemLines(node.el)) lines.push({ text, noun: ELEMENT });
    }
  }
  // A Pages tab always has a page (pagesOf), so the note always applies.
  lines.push({
    text: "Rectangles and elements' x, y are canvas coordinates (the layout view prints positions from the content's corner).",
  });
  if (layouts.length) lines.push({ text: '' });
  for (const l of layouts)
    lines.push({
      text: `layouts ${l.kind}: ${l.layouts.map((x) => x.id).join(', ')}`,
      noun: LAYOUTS,
    });
  const fitted = fitLines({
    header: headerLine(model.facts),
    lines,
    budget: options.budget,
    door,
  });
  return {
    text: fitted.text,
    json: { header, pagesMode: true, pages, layouts, elision: fitted.elision },
    fit: fitOf(fitted),
  };
}
