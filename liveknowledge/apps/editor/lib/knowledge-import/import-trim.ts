// An import over what the open knowledgebase holds (docs/specs/030-knowledgebase/tiers.md "Import over the limit"):
// its fixed per-knowledgebase bound, the same on every tier (an owner's pages over all their knowledgebases are not
// limited, owner 2026-12-06), and the words of the import's offer to take the first pages that fit, of a full
// knowledgebase and of the finished import's note.

const count = (n: number) => n.toLocaleString('en-US');

/** What bounds the open knowledgebase: `max` is the most pages it may hold in all. */
export type PagesBound = { max: number };

type TrimOffer = { title: string; detail: string; importLabel: string };

/** "42 more pages fit", what happens to the rest, and Import First 42. */
export function trimOffer(found: number, room: number, bound: PagesBound): TrimOffer {
  const leftOut = found - room;
  return {
    title: `${count(room)} more ${room === 1 ? 'page fits' : 'pages fit'}`,
    detail: `A Knowledgebase holds ${count(bound.max)} pages. We'll import the first ${count(room)}, in the export's order, and leave out the other ${count(leftOut)}.`,
    importLabel: `Import First ${count(room)}`,
  };
}

/** A full knowledgebase: "This Knowledgebase holds 500 pages, the most one can." */
export function fullSentence(bound: PagesBound): string {
  return `This Knowledgebase holds ${count(bound.max)} pages, the most one can.`;
}

/** "Imported 42 of 84 pages. The other 42 were left out: this Knowledgebase is full." */
export function trimmedToast(imported: number, leftOut: number): string {
  return `Imported ${count(imported)} of ${count(imported + leftOut)} pages. The other ${count(leftOut)} were left out: this Knowledgebase is full.`;
}
