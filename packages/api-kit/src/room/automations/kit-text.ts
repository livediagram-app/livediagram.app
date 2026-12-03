// The item's text for Summarise with AI, the same in every product room (liveworkspace/docs/specs/002-architecture/
// architecture.md "One room, five products"; liveworkspace/docs/specs/018-automations/automations.md "AI"): one
// tab's rendered view, or every tab's in order under its name. Read a tab at a time and stopped once the model's
// window is full, so an item of many large tabs never holds more than one body. The product hands in its tab list,
// its tab read and its own agent view.

export interface ItemTextInput<Tab> {
  // The item's tabs in order (no bodies).
  tabs(): Promise<readonly { id: string; name: string }[]>;
  // One tab's body, or null when it is gone.
  tab(tabId: string): Promise<Tab | null>;
  // The tab as the summary reads it; `tabIds` are the item's tabs in order, for the view's links.
  render(tab: Tab, tabIds: readonly string[]): string;
  // The model's window, in characters (@liveworkspace/automations/item AI_SUMMARISE_TEXT_MAX).
  max: number;
}

/** One tab's text (`tabId`), or the whole item's: each tab under its name, until the model's window is full. */
export async function itemText<Tab>(input: ItemTextInput<Tab>, tabId?: string): Promise<string> {
  const tabs = await input.tabs();
  const ids = tabs.map((t) => t.id);
  if (tabId !== undefined) {
    const tab = await input.tab(tabId);
    return tab ? input.render(tab, ids) : '';
  }
  const parts: string[] = [];
  let held = 0;
  for (const listed of tabs) {
    if (held >= input.max) break;
    const tab = await input.tab(listed.id);
    if (!tab) continue;
    const part = `# ${listed.name}\n${input.render(tab, ids)}`;
    parts.push(part);
    held += part.length + 2;
  }
  return parts.join('\n\n');
}

// The `pages` view's lines that are for an agent editing the tab: the layouts each kind offers and the note on
// coordinates.
const NOT_WORDS = /^(layouts \w+: |Rectangles and elements' x, y )/;

/** The words of a rendered `pages` view only: its header, its note on coordinates and the layouts each kind offers
 *  are for an agent that edits the tab, and would spend the model's window on nothing the summary needs. */
export const pagesWords = (rendered: string): string =>
  rendered
    .split('\n')
    .filter((line, i) => !(i === 0 && line.startsWith('tab ')) && !NOT_WORDS.test(line))
    .join('\n')
    .trim();
