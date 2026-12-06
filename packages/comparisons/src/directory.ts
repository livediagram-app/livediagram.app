// Which tools each app is compared with (README.md), for liveworkspace.app/compare, which points at every app's
// comparisons but cannot read the apps' own lists. Each app's lib/alternatives.test.ts holds its row to its list:
// the same slugs and names, in the same order. `job` is what the tool is compared at ("Compete on their ground"),
// in a few words for its tile.

export type ComparedTool = { slug: string; name: string; job: string };

export type ComparingApp =
  'livediagram' | 'liveplanner' | 'livedocuments' | 'livedesign' | 'livehuddle' | 'liveknowledge';

export const COMPARED_TOOLS: Record<ComparingApp, readonly ComparedTool[]> = {
  livediagram: [
    { slug: 'microsoft-whiteboard', name: 'Microsoft Whiteboard', job: 'Whiteboard' },
    { slug: 'miro', name: 'Miro', job: 'Workspace and whiteboard' },
    { slug: 'xmind', name: 'XMind', job: 'Mind mapping' },
    { slug: 'excalidraw', name: 'Excalidraw', job: 'Sketched whiteboard' },
    { slug: 'drawio', name: 'draw.io', job: 'Diagram editor' },
    { slug: 'figjam', name: 'FigJam', job: 'Workspace and whiteboard' },
    { slug: 'lucidchart', name: 'Lucidchart', job: 'Diagram editor' },
  ],
  liveplanner: [
    { slug: 'trello', name: 'Trello', job: 'Kanban board' },
    { slug: 'asana', name: 'Asana', job: 'Work management' },
    { slug: 'monday', name: 'Monday.com', job: 'Work management' },
    { slug: 'notion', name: 'Notion', job: 'Workspace databases' },
    { slug: 'jira', name: 'Jira', job: 'Issue tracker' },
    { slug: 'clickup', name: 'ClickUp', job: 'Work management' },
    { slug: 'airtable', name: 'Airtable', job: 'Spreadsheet-database' },
    { slug: 'smartsheet', name: 'Smartsheet', job: 'Spreadsheet projects' },
  ],
  livedocuments: [{ slug: 'google-slides', name: 'Google Slides', job: 'Presentations' }],
  livedesign: [{ slug: 'figma', name: 'Figma', job: 'Design tool' }],
  livehuddle: [
    { slug: 'gather', name: 'Gather', job: 'Virtual office' },
    { slug: 'kumospace', name: 'Kumospace', job: 'Virtual office' },
  ],
  liveknowledge: [
    { slug: 'notion-wiki', name: 'Notion', job: 'Team wiki' },
    { slug: 'confluence', name: 'Confluence', job: 'Team wiki' },
    { slug: 'slite', name: 'Slite', job: 'Knowledge base' },
    { slug: 'guru', name: 'Guru', job: 'Verified knowledge' },
    { slug: 'gitbook', name: 'GitBook', job: 'Documentation' },
    { slug: 'outline', name: 'Outline', job: 'Open team wiki' },
  ],
};

// An app's row (null for one with no comparisons) by its brand name ('livediagram').
export function comparedTools(app: string): readonly ComparedTool[] | null {
  return app in COMPARED_TOOLS ? COMPARED_TOOLS[app as ComparingApp] : null;
}
