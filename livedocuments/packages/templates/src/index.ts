// The template library (docs/specs/008-canvas/canvas-and-palette.md Quick Start + docs/specs/015-api/mcp-server.md MCP): the
// catalogue (kinds, titles, categories, canvas overrides) and the pure
// per-template element builders. Shared by the editor's picker and the
// MCP worker so the two can't drift.
export * from './templates';
export * from './template-canvas-overrides';
export * from './template-modes';
export * from './template-categories';
export { templateKeywords } from './template-keywords';
export { templateMatchesQuery, templateQueryWords } from './template-search';
export { POPULAR_TEMPLATE_KINDS } from './popular';
export { isUntitledDocumentName, UNTITLED_DOCUMENT_NAME } from './untitled';
export * from './template-layers';
export { buildTemplate, templateTabs, type TemplateTabDef } from './build-template';
export * from './page-layouts';
export * from './slide-layouts';
export * from './layout-catalogue';
export { buildPageLayout, buildPageLayoutOver } from './page-layout-build';
export { SOFT_BOX_OPACITY, SOFT_BOX_PRESET } from './layout-soft-boxes';
export { headlineTextScale } from './page-layout-kit';
export { carryPageContent, warmLayoutPlaceholders } from './page-layout-carry';
export * from './template-tab';
export { templateTitleTabName } from './template-title-name';
export { templateCatalogue } from './template-catalogue';
export {
  automationTabTemplateNames,
  automationTabTemplates,
  type AutomationTabTemplate,
} from './template-catalogue';
export { withBlankPageThemed } from './blank-page-templates';
export { templatePageKind } from './template-page-kinds';
export { templateExampleText } from './template-example-text';
