// The five apps the one CLI holds (docs/specs/023-cli/cli.md "Commands"): the word that picks each after
// `liveworkspace`, the words accepted for it, its own command, and its CLI, loaded only when it runs.

import type { CliIo } from '@liveworkspace/cli-kit/io';

// What an app's CLI hands the suite (each app's apps/cli/src/entry.ts).
export type AppEntry = {
  run: (argv: string[], io: never) => Promise<number>;
  nodeIo: () => CliIo;
};

export type AppSpec = {
  id: string;
  aliases: readonly string[];
  command: string;
  summary: string;
  load: () => Promise<AppEntry>;
};

export const APPS: readonly AppSpec[] = [
  {
    id: 'diagram',
    aliases: ['diagrams'],
    command: 'livediagram',
    summary: 'diagrams: boxes and arrows, Mermaid, repository links',
    load: () => import('@livediagram/cli/entry'),
  },
  {
    id: 'plan',
    aliases: ['plans', 'planner', 'project'],
    command: 'liveplanner',
    summary: 'plans: boards and cards, sheets, forms',
    load: () => import('@liveplanner/cli/entry'),
  },
  {
    id: 'doc',
    aliases: ['docs', 'document', 'documents'],
    command: 'livedocuments',
    summary: 'docs: slide decks, articles, infographics',
    load: () => import('@livedocuments/cli/entry'),
  },
  {
    id: 'design',
    aliases: ['designs'],
    command: 'livedesign',
    summary: 'designs: pages and components',
    load: () => import('@livedesign/cli/entry'),
  },
  {
    id: 'knowledge',
    aliases: ['kb', 'knowledgebase', 'knowledgebases'],
    command: 'liveknowledge',
    summary: 'knowledgebases: pages, search, Markdown and Notion import',
    load: () => import('@liveknowledge/cli/entry'),
  },
];

// The app a word names: its id, an alias, or its own command (`liveworkspace livediagram …`).
export const appOf = (word: string, apps: readonly AppSpec[] = APPS): AppSpec | null =>
  apps.find((app) => app.id === word || app.command === word || app.aliases.includes(word)) ?? null;
