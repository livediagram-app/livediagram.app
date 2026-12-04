// The template library (docs/specs/008-canvas/canvas-and-palette.md Quick Start + docs/specs/015-api/mcp-server.md MCP): the
// catalogue (kinds, titles, categories, canvas overrides) and the pure
// per-template element builders. Shared by the editor's picker and the
// MCP so the two can't drift.
export * from './templates';
export * from './template-canvas-overrides';
export * from './template-modes';
export * from './template-categories';
export { templateKeywords } from './template-keywords';
export { templateMatchesQuery, templateQueryWords } from './template-search';
export {
  POPULAR_BY_MODE,
  POPULAR_PER_MODE,
  POPULAR_TEMPLATE_KINDS,
  popularKindsFor,
} from './popular';
export { isUntitledDesignName, UNTITLED_DESIGN_NAME } from './legacy-untitled';
export * from './template-layers';
export {
  MODEL_TEMPLATE_KINDS,
  isModelTemplate,
  modelTemplateParts,
  type ModelTemplateKind,
} from './model-templates';
export { buildTemplate, templateTabs, type TemplateTabDef } from './build-template';
export {
  WIREFRAME_FLOWS,
  isWireframeFlowKind,
  type WireframeFlowKind,
} from './wireframe-flow-data';
export {
  LOGO_EXPLORATIONS,
  isLogoExplorationKind,
  type LogoExplorationKind,
} from './logo-exploration-data';
export * from './page-layouts';
export * from './logo-layouts';
export * from './layout-catalogue';
export { buildPageLayout, buildPageLayoutOver } from './page-layout-build';
export { carryPageContent, warmLayoutPlaceholders } from './page-layout-carry';
export * from './template-tab';
export { templateCatalogue } from './template-catalogue';
export {
  automationTabTemplateNames,
  automationTabTemplates,
  type AutomationTabTemplate,
} from './template-catalogue';
export { templatePageKind } from './template-page-kinds';
export { templateExampleText } from './template-example-text';
