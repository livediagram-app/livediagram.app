// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Schema, type Node as PMNode } from 'prosemirror-model';
import { EditorState, TextSelection } from 'prosemirror-state';
import { Decoration, EditorView } from 'prosemirror-view';
import {
  changedRanges,
  clearPendingNote,
  deleteFootnoteBackward,
  deleteFootnoteForward,
  footnoteKey,
  footnoteNodeView,
  footnoteRefs,
  footnotesPlugin,
  insertFootnote,
  mapBreaks,
  removeFootnoteTr,
  sameFootBreak,
  sameFootBreaks,
  setFootBreaks,
  setSplitRowLooks,
  touchesRefs,
  type FootBreak,
} from './article-footnote-editor';

// The shared footnotes of the two article editors, on a writing schema cut down to what they read: paragraphs,
// code, a `footnote` atom and table rows (each product's full schema is tested in its own editor too).
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*', toDOM: () => ['p', 0] },
    code_block: { group: 'block', content: 'text*', code: true, toDOM: () => ['pre', 0] },
    table: { group: 'block', content: 'table_row+', toDOM: () => ['table', ['tbody', 0]] },
    table_row: { content: 'paragraph+', toDOM: () => ['tr', 0] },
    text: { group: 'inline' },
    footnote: {
      group: 'inline',
      inline: true,
      atom: true,
      attrs: { text: { default: '' } },
      toDOM: () => ['sup', { class: 'ref' }],
    },
  },
});
const n = schema.nodes;
const ref = (text = 'note') => n.footnote.create({ text });
const p = (...parts: (string | PMNode)[]) =>
  n.paragraph.create(
    null,
    parts.map((x) => (typeof x === 'string' ? schema.text(x) : x)),
  );

const views: EditorView[] = [];
afterEach(() => views.splice(0).forEach((v) => v.destroy()));

function stateOf(doc: PMNode, onRef = vi.fn()) {
  return EditorState.create({ doc, plugins: [footnotesPlugin(onRef)] });
}
function viewOf(doc: PMNode, onRef = vi.fn()) {
  const view = new EditorView(document.createElement('div'), {
    state: stateOf(doc, onRef),
    nodeViews: { footnote: footnoteNodeView },
  });
  views.push(view);
  return view;
}
const at = (state: EditorState, pos: number) =>
  state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)));
const refs = (state: EditorState) => footnoteKey.getState(state)!.refs;

// "ab" then a reference at 3, "cd", a reference at 6: positions in `doc`.
const twoRefs = () => n.doc.create(null, [p('ab', ref('one'), 'cd', ref('two'))]);

describe('the references', () => {
  it('are found in order, and numbered by the plugin', () => {
    const doc = twoRefs();
    expect(footnoteRefs(doc)).toEqual([3, 6]);
    expect(refs(stateOf(doc))).toEqual([3, 6]);
  });

  it('move with typing, and are counted again when one is put in or taken out', () => {
    let s = stateOf(twoRefs());
    s = s.apply(s.tr.insertText('xx', 1));
    expect(refs(s)).toEqual([5, 8]);
    s = s.apply(s.tr.delete(5, 6));
    expect(refs(s)).toEqual([7]);
    s = s.apply(s.tr.insert(1, ref()));
    expect(refs(s)).toEqual([1, 8]);
  });

  it('tells whether a change touches them', () => {
    const s = stateOf(twoRefs());
    expect(touchesRefs(s.tr.insertText('x', 1), refs(s))).toBe(false);
    expect(touchesRefs(s.tr.delete(3, 4), refs(s))).toBe(true);
    expect(touchesRefs(s.tr.insert(1, ref()), refs(s))).toBe(true);
  });
});

describe('putting one in and taking one out', () => {
  it('puts a reference in at the caret, the caret after it, its note pending', () => {
    let s = at(stateOf(n.doc.create(null, [p('ab')])), 2);
    expect(insertFootnote(s)).toBe(true);
    insertFootnote(s, (tr) => (s = s.apply(tr)));
    expect(refs(s)).toEqual([2]);
    expect(s.selection.from).toBe(3);
    expect(footnoteKey.getState(s)!.pending).toBe(2);
  });

  it('puts none in a code block, nor in a schema with no footnote', () => {
    const code = at(stateOf(n.doc.create(null, [n.code_block.create(null, schema.text('x'))])), 1);
    expect(insertFootnote(code)).toBe(false);
    const plain = new Schema({
      nodes: { doc: { content: 'paragraph+' }, paragraph: { content: 'text*' }, text: {} },
    });
    const bare = EditorState.create({ doc: plain.node('doc', null, [plain.node('paragraph')]) });
    expect(insertFootnote(bare)).toBe(false);
  });

  it('takes a reference out with Backspace after it or Delete before it, and nothing else', () => {
    let s = at(stateOf(twoRefs()), 4);
    expect(deleteFootnoteForward(s)).toBe(false);
    deleteFootnoteBackward(s, (tr) => (s = s.apply(tr)));
    expect(refs(s)).toEqual([5]);
    s = at(s, 5);
    expect(deleteFootnoteBackward(s)).toBe(false);
    deleteFootnoteForward(s, (tr) => (s = s.apply(tr)));
    expect(refs(s)).toEqual([]);
    const range = stateOf(twoRefs());
    const selected = range.apply(range.tr.setSelection(TextSelection.create(range.doc, 1, 4)));
    expect(deleteFootnoteBackward(selected)).toBe(false);
  });

  it('removes footnote n from its note, the caret where its reference stood', () => {
    const s = stateOf(twoRefs());
    expect(removeFootnoteTr(s, 0)).toBeNull();
    expect(removeFootnoteTr(s, 3)).toBeNull();
    const after = s.apply(removeFootnoteTr(s, 2)!);
    expect(refs(after)).toEqual([3]);
    expect(after.selection.from).toBe(6);
  });
});

describe('the breaks above the notes', () => {
  const inline: FootBreak = { page: 0, pos: 2, block: false };
  const block: FootBreak = { page: 1, pos: 8, block: true };

  it('compares breaks by page, place, kind and a split row’s other cells', () => {
    expect(sameFootBreaks([inline, block], [{ ...inline }, { ...block }])).toBe(true);
    expect(sameFootBreaks([inline], [inline, block])).toBe(false);
    expect(sameFootBreak({ ...inline, also: [4] }, { ...inline, also: [5] })).toBe(false);
    expect(sameFootBreak({ ...inline, also: [4] }, { ...inline, also: [4] })).toBe(true);
  });

  it('carries a block break through a change, and drops a break inside a block that changed', () => {
    const doc = n.doc.create(null, [p('abcd'), p('efgh'), p('ijkl')]);
    const s = stateOf(doc);
    const elsewhere = s.tr.insertText('x', 14);
    expect(changedRanges(elsewhere)).toEqual([[14, 15]]);
    expect(mapBreaks(elsewhere, [inline, { ...block, pos: 6 }])).toEqual([
      inline,
      { ...block, pos: 6 },
    ]);
    const here = s.tr.insertText('x', 3);
    expect(mapBreaks(here, [inline, { ...block, pos: 6 }])).toEqual([{ ...block, pos: 7 }]);
    const split: FootBreak = { page: 0, pos: 8, block: false, also: [14] };
    expect(mapBreaks(here, [split])).toEqual([{ ...split, pos: 9, also: [15] }]);
    expect(mapBreaks(s.tr.delete(0, 6), [{ ...block, pos: 0 }])).toEqual([]);
  });

  it('draws the breaks, the split rows and the numbers the layout sets, and the pending note clears', () => {
    const cell = (t: string) => n.table_row.create(null, [p(t)]);
    const doc = n.doc.create(null, [
      p('ab', ref('one'), 'cd'),
      p('efgh'),
      n.table.create(null, [cell('r1'), cell('r2')]),
    ]);
    const view = viewOf(doc);
    const rowAt = doc.child(0).nodeSize + doc.child(1).nodeSize + 1;
    setFootBreaks(view, [
      { page: 0, pos: 2, block: false, also: [10] },
      { page: 1, pos: doc.child(0).nodeSize, block: true },
      { page: 2, pos: 999, block: true },
    ]);
    setSplitRowLooks(view, [
      { row: rowAt, attrs: { 'data-split': 'top' } },
      { row: 1, attrs: { 'data-split': 'no' } },
    ]);
    expect(view.dom.querySelectorAll('.article-foot-break')).toHaveLength(2);
    expect(view.dom.querySelector('.article-foot-break-before')).not.toBeNull();
    expect(view.dom.querySelectorAll('[data-split]')).toHaveLength(1);
    expect(view.dom.querySelector('.article-footnote-ref')?.textContent).toBe('Footnote 1');
    // Typing only moves what is drawn.
    view.dispatch(view.state.tr.insertText('z', 1));
    expect(footnoteKey.getState(view.state)!.breaks).toHaveLength(2);
    view.dispatch(view.state.tr.setMeta(footnoteKey, { pending: 4 }));
    clearPendingNote(view);
    expect(footnoteKey.getState(view.state)!.pending).toBeNull();
  });
});

describe('a reference as drawn', () => {
  it('shows its number, keeps it as the numbers change, and hands a press its number', () => {
    const onRef = vi.fn();
    const view = viewOf(twoRefs(), onRef);
    const shown = () =>
      [...view.dom.querySelectorAll('.article-footnote-ref')].map((e) => e.textContent);
    expect(shown()).toEqual(['Footnote 1', 'Footnote 2']);
    view.dispatch(view.state.tr.delete(3, 4));
    expect(shown()).toEqual(['Footnote 1']);
    const handled = view.someProp('handleClickOn', (f) =>
      f(view, 5, view.state.doc.nodeAt(5)!, 5, new MouseEvent('click'), true),
    );
    expect(handled).toBe(true);
    expect(onRef).toHaveBeenCalledWith(1);
    const text = view.someProp('handleClickOn', (f) =>
      f(view, 1, view.state.doc.child(0), 0, new MouseEvent('click'), false),
    );
    // A press on other writing is not the plugin's (someProp reads its false as no answer).
    expect(text).toBeFalsy();
  });

  it('draws no number without its decoration, and refuses another node', () => {
    const view = footnoteNodeView(ref(), {} as EditorView, () => 0, [], undefined as never);
    expect(view.dom.textContent).toBe('Footnote ');
    expect(view.update?.(schema.text('x'), [], undefined as never)).toBe(false);
    const deco = Decoration.node(0, 1, {}, { footnote: 4 });
    expect(view.update?.(ref(), [deco], undefined as never)).toBe(true);
    expect(view.dom.textContent).toBe('Footnote 4');
    expect(view.ignoreMutation?.({} as never)).toBe(true);
  });
});
