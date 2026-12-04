// The CLI's words for the MCP tools the shared refusals name (docs/specs/015-api/cli.md "Output"): one engine answers
// both, and its messages say "Find it with find_documents", which is no command here. Each tool maps to the command that
// does its job, and an error names that instead.

// Each MCP tool by the command that does what it does: `<resource> <verb>`, or a top-level command and its words.
export const COMMAND_OF_TOOL: Readonly<Record<string, string>> = {
  find_documents: 'document ls',
  read_document: 'document view',
  list_templates: 'template ls',
  search_icons: 'icon search',
  create_document: 'document create',
  add_tab: 'tab add',
  update_document: 'changeset apply',
  share_document: 'document share',
  rename_document: 'document rename',
  style_document: 'api POST /documents/<id>/tabs/<tabId>/changesets',
  delete_document: 'document rm',
  list_trash: 'api GET /trash',
  restore_document: 'document restore',
  archive_document: 'document archive',
  unarchive_document: 'document unarchive',
  export_document: 'tab render',
  list_changes: 'changeset ls',
  revert_change: 'changeset revert',
  import_document: 'document create',
  list_threads: 'comment ls',
  change_tabs: 'tab folder',
  change_threads: 'comment add',
  list_rules: 'rule ls',
  change_rules: 'rule set',
  view_tab: 'document view',
  view_live: 'watch',
  view_edit: 'changeset apply',
  list_images: 'image ls',
  upload_image: 'image add',
  delete_image: 'image rm',
};

const TOOL_WORD = new RegExp(`\\b(${Object.keys(COMMAND_OF_TOOL).join('|')})\\b`, 'g');

/** `text` with each MCP tool it names written as the CLI command: "add_tab" → "livediagram tab add". */
export function inCliWords(text: string): string {
  return text.replace(TOOL_WORD, (tool) => `livediagram ${COMMAND_OF_TOOL[tool]}`);
}
