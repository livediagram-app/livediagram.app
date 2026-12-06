import type { Alternative, Comparisons } from '@liveworkspace/comparisons';
import { SITE_URL } from '@liveplanner/ui';

// liveplanner's comparisons, drawn by @liveworkspace/comparisons (packages/comparisons/README.md
// "liveplanner"). The hub, every page, their metadata and the sitemap read this list, so adding a
// competitor is a one-place change. Bump the date with any change to them.
const UPDATED = new Date('2026-11-28');

// Facts liveplanner states on more than one page, kept in one place so every comparison says them
// the same way.
const GUEST_START =
  'Anyone can create a plan without signing up: a guest’s new plan is kept in their browser until they press Share, which syncs it in one step.';
const SHARE_LINKS =
  'A share link is an Editor, Participant or view-only link (a Participant can work on cards and cells, comment and vote without changing how the plan is set up), and it can carry a password or an expiry date.';
const AGENTS =
  'An MCP server, a REST API with personal tokens and a command-line tool let scripts and AI agents read the plan and add, edit and move cards, sheets and forms, with their changes shown live. In AI tools that support MCP Apps, a plan opens as a live board view in the chat.';
const FREE =
  'liveplanner is free to start, with almost every feature on the free plan (public roadmaps come with Pro), no ads and no third-party trackers. A board exports as CSV, an image, a PDF or a Markdown outline, a sheet as CSV, and the whole plan as one .liveplanner file that imports back, so your work is never locked in.';
const ACCOUNT =
  'Signing in is optional and free. It adds teams with shared folders, and the tools that keep working while nobody has the plan open: Automations, Email to Board and calendar feeds.';
const SESSIONS =
  'Session tabs run refinement, stand-ups, sprint planning, bug triage and sprint review one card at a time: a queue of real cards, one facilitator, and every decision landing on the card itself.';
const AUTOMATIONS_ROW = {
  label: 'Automation',
  us: 'Rules on card, form, email, time and GitHub triggers, with steps in other apps, free with a sign-in',
};
const GANTT_CLASHES =
  'A Gantt chart that catches clashes: a Blocked By arrow turns amber when dates overlap, and Move N Cards shifts the clashing cards that follow in one undo step.';
const FLOW_CHARTS =
  'Cycle Time, Throughput and Cumulative Flow charts read from card history, on a tab of their own or in a Dashboard slot.';
const CSV_IN =
  'A board imports a CSV or TSV file: each row becomes a card, landing in the column its Status names and with the person its Assignee names. Only a title is required, and one undo takes the whole import back.';
const TRACKER_IN =
  'The Import dialog reads a Trello board’s JSON export, an Asana project’s CSV export, a Jira issues CSV export or a Linear issues CSV export, and makes a new Board tab from it in one step: its lists or statuses as columns, and each card with its description, assignee, dates, labels and priority, plus Trello’s checklists and comments.';

const LIST: Alternative[] = [
  {
    slug: 'trello',
    name: 'Trello',
    highlights: ['WIP limits', 'Sheets beside the board', 'No sign-up'],
    title: 'Trello alternative · liveplanner',
    description:
      'A free Trello alternative: kanban boards with WIP limits, your own card types, Sheets, Dashboards and Forms, with no sign-up to start.',
    h1: 'The free Trello alternative',
    lede: 'Trello made the kanban board familiar to everyone: lists, cards, drag and drop. liveplanner keeps that simplicity and puts more beside it in one plan: Sheets with real formulas, Dashboards of live slots and Forms whose answers arrive as cards, all free and ready without an account.',
    rows: [
      {
        label: 'Price',
        us: 'Free (Pro adds public roadmaps and higher limits)',
        them: 'Free for up to 10 collaborators, then paid plans per user',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a board',
      },
      { label: 'Kanban boards', us: 'Yes, with WIP limits and swimlanes', them: 'Yes, its core' },
      { ...AUTOMATIONS_ROW, them: 'Butler rules and buttons, 250 runs a month free' },
      {
        label: 'Custom fields',
        us: 'Card types with fields of your own',
        them: 'Custom fields on cards, on paid plans',
      },
      {
        label: 'Beyond the board',
        us: 'Sheets, Dashboards, Forms and Gantt and calendar charts in the same plan, all free',
        them: 'Timeline, calendar and table views on Premium, and Power-Ups for integrations',
      },
    ],
    themBest: [
      'You want the most widely known kanban board, with polished mobile apps your team already uses.',
      'Your work leans on Power-Ups and integrations from Trello’s large ecosystem.',
      'Your organisation already runs on Atlassian, and Trello fits beside Jira and Confluence.',
    ],
    usBest: [
      'Boards with WIP limits: a column’s count turns amber the moment it goes over, and swimlanes split the board by assignee, type, priority or any field.',
      'One card, every board: the same card can sit on the sprint board and the roadmap, and moving it on one moves it on both.',
      SESSIONS,
      'Card types of your own, with text, number, date, choice, person, formula and linked-card fields, and card templates that start a card already filled in.',
      'A Sheet tab with over 150 functions next to the board, reading its cards or listing them as rows that stay linked both ways.',
      'A Gantt chart and due and start calendars drawn from the cards, free for everyone, with bars you drag to change dates.',
      'Publish a board as a public roadmap: visitors upvote cards and send ideas through a form, with no account needed.',
      'Forms on a public link: each answer becomes a card on the board, ready to move along, and no account is needed to answer.',
      'Dashboards that bring boards, sheets, charts and notes onto one page, all live.',
      'Free, with no ads, no trackers and no sign-up to start.',
    ],
    sections: [
      {
        heading: 'The board you know, with room to grow',
        paragraphs: [
          'A liveplanner board works the way a Trello board does: columns of cards you drag along as the work moves. Open a card for its description, checklist, assignee, dates and comments, and @mention a teammate to send them an email that opens it. Then the board goes a little further: WIP limits on columns, swimlanes by any field, header widgets such as Due Soon and Stale Cards that narrow the board to just those cards, and hidden writing with a reveal for retros.',
          'Cards are items rather than copies, so one card can appear on several boards at once. A team board and a personal board can show the same work without anyone keeping two lists in step.',
        ],
      },
      {
        heading: 'Everything for the work, in one plan',
        paragraphs: [
          'A plan holds as many tabs as you need. Beside a Board tab you can add a Sheet tab for the budget, a Form tab that collects requests, and a Dashboard tab that shows the board, the sheet and a Gantt chart of the cards on one page. Everything reads from the same cards, so nothing has to be copied across or kept in sync by hand.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE, `Coming from Trello? ${TRACKER_IN}`],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Trello?',
        a: 'Yes. Almost every feature works on the free plan, with no trial. Pro adds public roadmaps and raises a few limits.',
      },
      {
        q: 'Can I move my Trello boards across?',
        a: 'Yes. Export the board from Trello as JSON and import it: it becomes a new Board tab, with Trello’s lists as columns and each card keeping its description, members, dates, labels, checklists and comments. Archived lists and cards are left out. It is a one-off import, not a sync.',
      },
      {
        q: 'Does liveplanner have Power-Ups or automations?',
        a: 'Automations, yes: rules act when a card moves, a field changes, a form response lands or a due date nears, from a ready-made template or your own, much as Butler does. Power-Ups, no: there is no marketplace of add-ons. A REST API, an MCP server and a command-line tool let your own scripts and AI agents read and change the cards instead.',
      },
      {
        q: 'Do my teammates need an account?',
        a: `No. Share a link and anyone who opens it works on the board with you, live, without signing up. ${ACCOUNT}`,
      },
    ],
  },
  {
    slug: 'asana',
    name: 'Asana',
    highlights: ['No seats needed', 'Live Gantt chart', 'No trackers'],
    title: 'Asana alternative · liveplanner',
    description:
      'A free Asana alternative: boards of cards, Gantt and calendar charts, Sheets, Dashboards and Forms, with no seats needed and no sign-up to start.',
    h1: 'A free Asana alternative',
    lede: 'Asana is a mature work-management platform, built for organisations coordinating many teams and goals. liveplanner is a lighter place to plan: boards of cards, live charts of them, sheets, dashboards and forms in one plan, free for everyone and ready without an account.',
    rows: [
      {
        label: 'Price',
        us: 'Free (Pro adds public roadmaps and higher limits)',
        them: 'Free for up to two people, then paid plans per seat',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a plan',
      },
      {
        label: 'Views of the work',
        us: 'Boards, Gantt chart, due and start calendars, charts by field, all free',
        them: 'List, board and calendar views, with timeline and Gantt on paid plans',
      },
      {
        label: 'Spreadsheets',
        us: 'Sheet tabs with over 150 functions',
        them: 'Not a spreadsheet tool',
      },
      {
        label: 'Forms',
        us: 'Public forms whose answers become cards or rows',
        them: 'Forms that create tasks, on paid plans',
      },
      { ...AUTOMATIONS_ROW, them: 'Rules on paid plans' },
    ],
    themBest: [
      'You need portfolio and goal tracking across many teams, with workload and reporting built for managers.',
      'You rely on rules, approvals and a large catalogue of integrations to route work automatically.',
      'Your organisation wants enterprise administration, security controls and support from one vendor.',
    ],
    usBest: [
      'No seats needed: almost every feature works on the free plan, and nobody needs an account to start.',
      'A Gantt chart, due and start calendars and charts by field, all drawn live from the cards, with bars you drag to change dates.',
      SESSIONS,
      GANTT_CLASHES,
      'Automations free with a sign-in: rules that move, assign and label cards on card, form, time and email triggers, and post to Slack or Microsoft Teams.',
      'Card types of your own with the fields your team tracks, from text and numbers to a link to another card.',
      'Sheet tabs beside the board, with formulas that read the cards or list them as rows linked both ways.',
      'Dashboards of live slots: a board you can work on, a sheet you can edit, a chart, a figure like Completion, or a note.',
      'Forms on a public link, each answer landing as a card or a row the moment it is sent.',
      AGENTS,
    ],
    sections: [
      {
        heading: 'Planning without the overhead',
        paragraphs: [
          'Asana is at its best when a whole organisation plans in it, with portfolios, goals and workload views tying teams together. Many teams need less: a board of the work, dates on the cards, a chart of what runs when, and a place to share it. liveplanner aims at that. A plan opens in a click, every tab is live for everyone, and there is nothing to configure before you can start.',
        ],
      },
      {
        heading: 'Charts that are never out of date',
        paragraphs: [
          'Every chart in liveplanner is drawn from the cards themselves. The Gantt chart draws a bar from each card’s start to its due date, filled to the share of its child cards that are done; drag an end to change the date. The calendars list what is due or starting each day, and Cards by Field breaks the work down by person, priority or any field of your own. Cycle Time, Throughput and Cumulative Flow read each card’s history to show how fast work moves and where it piles up. Put any of them in a Dashboard slot beside the board and the sheet, and the page stays current as the cards move.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Asana?',
        a: 'Yes. Nobody needs a seat to start: almost every feature works on the free plan, and Pro adds public roadmaps and raises a few limits.',
      },
      {
        q: 'Can I import my Asana projects?',
        a: 'Yes. Export the project from Asana as CSV and import it: it becomes a new Board tab, with its sections as columns and each task keeping its notes, assignee, start and due dates, tags and priority. It is a one-off import, not a sync.',
      },
      {
        q: 'Does liveplanner have portfolios and goals?',
        a: 'Not as Asana does. You can plan objectives with the OKRs template and see several boards’ work on one Dashboard, but there is no portfolio layer across many projects. If that is central to how you work, Asana is the better fit.',
      },
      {
        q: 'Can AI tools work with my plan?',
        a: 'Yes. An MCP server, a REST API and a command-line tool let AI agents and scripts read your boards, sheets and forms and add, edit and move cards, naming columns and fields as the board shows them.',
      },
    ],
  },
  {
    slug: 'monday',
    name: 'Monday.com',
    highlights: ['No feature gating', 'Live dashboards', 'Export anytime'],
    title: 'Monday.com alternative · liveplanner',
    description:
      'A free Monday.com alternative: boards with your own card types and fields, Sheets, Dashboards and Forms, with no seats needed.',
    h1: 'A free Monday.com alternative',
    lede: 'Monday.com is a flexible, colourful work platform with boards of items, many column types and a deep set of automations. liveplanner covers the everyday core of that, boards with fields of your own, dashboards and forms, in a free planner you can start without an account.',
    rows: [
      {
        label: 'Price',
        us: 'Free (Pro adds public roadmaps and higher limits)',
        them: 'Paid plans per seat from three seats, free for two',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a board',
      },
      {
        label: 'Custom fields',
        us: 'Card types with text, number, date, choice and linked-card fields',
        them: 'Many column types on each board',
      },
      {
        label: 'Dashboards',
        us: 'Dashboard tabs of live boards, sheets, charts and notes',
        them: 'Dashboards of widgets across boards',
      },
      {
        label: 'Automation',
        us: 'Rules on card, form, email, time and GitHub triggers, plus an API, MCP and CLI for scripts and AI agents',
        them: 'Automation recipes and integrations, from the Standard plan',
      },
    ],
    themBest: [
      'You want automation recipes for many outside tools and a broad marketplace of integrations, set up without code.',
      'Your teams run CRM, service or development work on purpose-built products from the same vendor.',
      'You need enterprise permissions, audit and administration at scale.',
    ],
    usBest: [
      'Every feature on the free plan, with no seats needed as the team grows.',
      'Card types with fields of your own, and one card that can sit on several boards at once.',
      'Dashboards whose slots are live: work on the board, edit the sheet, and watch the chart redraw, all on one page.',
      'Sheet tabs with over 150 functions, conditional formatting, dropdowns and charts from any cells.',
      'Forms on a public link, with sections, a closing date or a response limit, and each answer landing as a card or a row.',
      'Automations free for anyone signed in, with nothing to buy before a rule can run.',
      'No account needed to start, and share links at three levels for the people you work with.',
    ],
    sections: [
      {
        heading: 'Boards, fields and dashboards, without seats',
        paragraphs: [
          'Monday.com charges by seat, so adding a person to the work is a purchasing decision. In liveplanner it is a link. Almost every feature works on the free plan, and a guest can open a shared plan and work on it with you straight away.',
          'The building blocks will feel familiar: boards of cards, card types that carry the fields your team tracks, swimlanes by any field, header widgets that count what is due or stale, and Dashboard tabs that lay boards, sheets and charts out in rows of slots, each one live.',
        ],
      },
      {
        heading: 'Where Monday.com goes further',
        paragraphs: [
          'Monday.com has invested heavily in no-code automation and integrations, and in products built for particular teams. liveplanner’s Automations work inside the plan, moving, assigning, labelling and stamping dates, start from mail sent to a board, a GitHub pull request or another tool’s call, and post to Slack, Microsoft Teams, email or your own service, but there is no catalogue of recipes for outside tools. Past that, a REST API, an MCP server and a command-line tool let a script or an AI agent do the rest.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [FREE, CSV_IN],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Monday.com?',
        a: 'Yes. Almost every feature works on the free plan, with no seats needed. Pro adds public roadmaps and raises a few limits.',
      },
      {
        q: 'Can I bring my Monday.com boards across?',
        a: 'There is no direct importer. If you export a board’s items to a spreadsheet and save it as CSV, a liveplanner board imports it: each row becomes a card, in the column its Status names.',
      },
      {
        q: 'Does liveplanner have automations?',
        a: 'Yes. Rules act when a card moves, a field changes, a form response lands or a due date nears, from a ready-made template or your own, and can post to Slack, Microsoft Teams, email or your own service as signed JSON. Rules run on our servers, so writing one needs a free sign-in. A REST API, an MCP server and a command-line tool let your own scripts and AI agents change cards, sheets and forms too, with their edits shown live to everyone.',
      },
      {
        q: 'Do guests need an account?',
        a: 'No. Anyone with a share link can open the plan and, if the link allows it, work on it with you live, without signing up.',
      },
    ],
  },
  {
    slug: 'notion',
    name: 'Notion',
    highlights: ['Real spreadsheets', 'Boards with WIP limits', 'Forms to cards'],
    title: 'Notion alternative for boards and planning · liveplanner',
    description:
      'A free alternative to Notion’s boards and databases: kanban boards, Sheets with formulas, Dashboards and Forms that fill your board.',
    h1: 'A free alternative to Notion for planning',
    lede: 'Notion is a flexible workspace of pages and databases, loved for wikis, notes and docs, and its databases can be shown as boards, tables and timelines. liveplanner focuses on the planning side: boards of cards, real spreadsheets, dashboards and forms, live for everyone and free to use.',
    rows: [
      {
        label: 'Price',
        us: 'Free (Pro adds public roadmaps and higher limits)',
        them: 'Free plan, then paid plans',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create pages',
      },
      {
        label: 'Boards',
        us: 'Board tabs with WIP limits, swimlanes and header widgets',
        them: 'Board views of a database',
      },
      {
        label: 'Spreadsheets',
        us: 'Sheet tabs with over 150 functions and charts',
        them: 'Database tables with formula properties',
      },
      {
        label: 'Docs and wikis',
        us: 'Rich-text card descriptions and notes on dashboards',
        them: 'Its core strength',
      },
      { ...AUTOMATIONS_ROW, them: 'Buttons on the free plan, database automations on paid plans' },
    ],
    themBest: [
      'You want one home for docs, wikis and notes as well as plans, with databases woven through the pages.',
      'Your team writes a lot, and long-form pages matter more than boards and sheets.',
      'You rely on Notion’s templates, integrations and AI features inside the workspace.',
    ],
    usBest: [
      'Boards built for moving work: WIP limits, swimlanes, Due Soon and Stale Cards widgets, and hidden writing with a reveal for retros.',
      'A real spreadsheet on its own tab, with cell references, over 150 functions, conditional formatting and charts over the cells.',
      'Gantt and calendar charts you can drag cards across, drawn live from the cards.',
      'Forms on a public link whose answers land as cards on a board or rows in a sheet.',
      'Automations on every board, free: rules that move, assign and label cards when they change, a form answer lands or a due date nears.',
      'Plans tied to your pages: Send to Plan turns a paragraph in livedocuments or a page’s thread in liveknowledge into a card that shows its status back there, and charts in those pages follow the plan’s numbers live.',
      'Real-time editing with live cursors and each person’s selection in their colour, cell by cell in a Sheet.',
      'Free, with no ads, no trackers and no sign-up to start.',
    ],
    sections: [
      {
        heading: 'A planner rather than a workspace',
        paragraphs: [
          'Notion’s strength is breadth: pages, docs and databases in one flexible tree. liveplanner is narrower on purpose. A plan is a set of tabs for the work itself, Board, Sheet, Dashboard and Form tabs, and each one is built for its job. A board has WIP limits and swimlanes; a sheet is a real spreadsheet with A1 references and fill-down; a dashboard lays live slots out in rows; a form collects answers from anyone with the link.',
        ],
      },
      {
        heading: 'Spreadsheets that are spreadsheets',
        paragraphs: [
          'A Notion database table gives each row properties and lets a formula work within a row. A liveplanner Sheet is a grid of cells: write =SUM(B2:D2), fill it down, name a cell TaxRate and use it anywhere, and chart a range as bars, lines or a pie. Copy and paste works with Google Sheets and Excel, and CSV files come in and go out. A sheet can also list the board’s cards as rows that stay linked both ways.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Can liveplanner replace Notion?',
        a: 'For planning, often yes: boards, sheets, dashboards and forms are what liveplanner is built for. For docs, wikis and notes, no: Notion is the better tool there, and many teams will use both.',
      },
      {
        q: 'Can I import a Notion database?',
        a: 'There is no direct importer, but Notion can export a database as CSV. A liveplanner board imports CSV, each row becoming a card, and a Sheet takes CSV too.',
      },
      {
        q: 'Can I embed a liveplanner board in Notion?',
        a: 'Yes. The Share dialog gives you an iframe to embed the plan in Notion, a wiki or any page that allows iframes, live as people edit it.',
      },
      {
        q: 'Is it free?',
        a: 'Yes. Almost every feature works on the free plan, with no trial. Pro adds public roadmaps and raises a few limits.',
      },
    ],
  },
  {
    slug: 'jira',
    name: 'Jira',
    highlights: ['Nothing to configure', 'Bug reports to cards', 'API, MCP and CLI'],
    title: 'Jira alternative for lighter planning · liveplanner',
    description:
      'A free alternative to Jira for lighter planning: kanban boards, bug triage and your own card types, ready without an account.',
    h1: 'A lighter, free alternative to Jira',
    lede: 'Jira is the established issue tracker for software teams, with sprints, backlogs, workflows and deep links into development tools. liveplanner is a lighter place to plan: kanban boards with WIP limits, a bug triage template and your own card types, alongside sheets, dashboards and forms, free and ready without an account.',
    rows: [
      {
        label: 'Price',
        us: 'Free (Pro adds public roadmaps and higher limits)',
        them: 'Free for small teams, then paid plans',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An Atlassian account and a site',
      },
      {
        label: 'Boards',
        us: 'Kanban boards with WIP limits and swimlanes',
        them: 'Scrum and kanban boards with sprints and backlogs',
      },
      {
        label: 'Workflows',
        us: 'Columns you name, and card types with your own fields',
        them: 'Configurable workflows, issue types and permissions',
      },
      { ...AUTOMATIONS_ROW, them: 'Automation rules, with a monthly step allowance by plan' },
      {
        label: 'Developer integrations',
        us: 'GitHub pull requests on cards and in rules, plus a REST API, MCP server and CLI',
        them: 'Deep links to code, builds and deployments',
      },
    ],
    themBest: [
      'You run scrum with sprints, backlogs, story points and velocity reporting.',
      'You need configurable workflows with transitions, permissions and audit across many projects.',
      'You want issues linked to branches, builds and deployments across many development tools.',
    ],
    usBest: [
      'Open a board in a click, with nothing to configure and no account needed.',
      SESSIONS,
      'A Bug Triage template and a Bug Report form: reports from anyone with the link arrive as cards, ready to triage.',
      'Card types such as Bug or Task with the fields your team tracks, and an All Cards board that filters by any of them.',
      FLOW_CHARTS,
      'Publish a board as a public roadmap: customers upvote what they want and suggest ideas through a form, with no account.',
      'Boards, sheets, dashboards and forms in one plan, so the plan, the numbers and the intake sit together.',
      AGENTS,
      'Free, with no seats needed, no ads and no trackers.',
    ],
    sections: [
      {
        heading: 'When Jira is more than you need',
        paragraphs: [
          'Jira is built to model how a software organisation works, and that power comes with set-up: projects, schemes, workflows and permissions. A small team, a side project or a non-software team often wants a board it can start using today. liveplanner opens a plan in a click, and a Bug Triage, Kanban or Task Tracker template sets the board up with columns and card types ready to fill.',
        ],
      },
      {
        heading: 'Intake that lands on the board',
        paragraphs: [
          'Share a Bug Report or Feature Request form on a public link, and each answer becomes a card on the board with its answers in the card’s fields. Nobody needs an account to answer, the form shows them nothing else of yours, and you can close it, set a closing date or cap the number of responses. New answers show on the form, in your Inbox and, at most every 15 minutes, by email.',
        ],
      },
      {
        heading: 'Free, private, and scriptable',
        paragraphs: [FREE, AGENTS],
      },
    ],
    faqs: [
      {
        q: 'Does liveplanner support sprints?',
        a: 'You can run the meetings: a Sprint Planning session commits the top of the backlog card by card, estimating as you go, against a capacity you set, and a Sprint Review walks what got done with the room’s feedback kept on each card. There are no sprint objects or velocity reports, though: the sprint itself is a board, as the Project Planner template has it, so if scrum reporting matters to you, Jira is the better fit.',
      },
      {
        q: 'Can I import my Jira issues?',
        a: 'Yes. Export your issues from Jira as CSV and import them: they become a new Board tab, with Jira’s statuses as columns and each issue keeping its key, type, description, assignee, reporter, priority, story points, sprint, dates, labels and comments. It is a one-off import, not a sync.',
      },
      {
        q: 'Does liveplanner link to GitHub or my CI?',
        a: 'GitHub, yes: connect a plan and each card shows its pull requests’ state (draft, open, checks passing or failing, merged or closed), and Automations can move, assign or comment on a card when a pull request opens, merges or its checks finish. Other CI and development tools have no built-in link, but a rule can be started from any tool by its own address, and the REST API, MCP server and command-line tool let your own scripts and AI agents create and move cards.',
      },
      {
        q: 'Is it free?',
        a: 'Yes. Almost every feature works on the free plan, with no seats needed and no trial. Pro adds public roadmaps and raises a few limits.',
      },
    ],
  },
  {
    slug: 'clickup',
    name: 'ClickUp',
    highlights: ['Less to learn', 'Live for everyone', 'No sign-up'],
    title: 'ClickUp alternative · liveplanner',
    description:
      'A free ClickUp alternative: a simpler planner of boards, Sheets, Dashboards and Forms, with no seats needed and no sign-up to start.',
    h1: 'A simpler, free ClickUp alternative',
    lede: 'ClickUp aims to be an everything app for work, with tasks, docs, goals, chat and a long list of views and settings. liveplanner is deliberately smaller: boards of cards, sheets, dashboards and forms in one plan, each built well for its job, free for everyone and ready without an account.',
    rows: [
      {
        label: 'Price',
        us: 'Free (Pro adds public roadmaps and higher limits)',
        them: 'Free plan, then paid plans',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account and a workspace',
      },
      {
        label: 'Scope',
        us: 'Boards, Sheets, Dashboards and Forms',
        them: 'Tasks, docs, goals, chat and many views',
      },
      {
        label: 'Custom fields',
        us: 'Card types with fields of your own',
        them: 'Custom fields and task types',
      },
      { label: 'Real-time multiplayer', us: 'Yes, live cursors on every tab', them: 'Yes' },
      {
        label: 'Timelines, dashboards and time tracking',
        us: 'Gantt chart, Dashboard tabs and Time Tracking fields, free for everyone',
        them: 'Trials on the free plan; Gantt and time tracking from Core, dashboards from Business',
      },
    ],
    themBest: [
      'You want tasks, docs, goals, time tracking and chat in one product, and are happy to configure it.',
      'You need a very wide choice of views and settings for every team’s way of working.',
      'You rely on built-in automations and integrations.',
    ],
    usBest: [
      'Fewer things, each done carefully: a board, a sheet, a dashboard and a form, with little to set up.',
      'Edits land live for everyone, with live cursors on boards and each person’s selection outlined in a Sheet.',
      SESSIONS,
      'Card types with fields of your own, and one card on as many boards as need it.',
      'A Gantt chart and due and start calendars you can drag cards across.',
      'Time Tracking fields with timers anyone can start, adding up on the card and in the board’s Time widget.',
      'Forms whose answers arrive as cards or rows, with no account needed to answer.',
      'Free, with no ads, no trackers and no sign-up to start.',
    ],
    sections: [
      {
        heading: 'Less to learn',
        paragraphs: [
          'ClickUp’s range is its appeal: whatever a team does, there is probably a view or a setting for it. The cost is set-up and a lot to learn. liveplanner starts from a template or a blank tab, and each tab does one job: a Board tab for the work, a Sheet tab for the numbers, a Dashboard tab to see it all, and a Form tab to collect what comes in.',
        ],
      },
      {
        heading: 'Live for everyone',
        paragraphs: [
          'Everything in a plan is shared in real time. Teammates’ cursors move across the board, a card moved by one person moves for everyone, and two people typing in different cells of a Sheet never overwrite each other. Comments live on cards and on single cells, @mentions send an email that opens the right place, and the Inbox gathers what is still waiting on you.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to ClickUp?',
        a: 'Yes. Almost every feature works on the free plan, with no trial. Pro adds public roadmaps and raises a few limits.',
      },
      {
        q: 'Does liveplanner have docs, goals and time tracking?',
        a: 'Time tracking, yes: give a card type a Time Tracking field and each card gets a timer anyone can start, its entries adding up on the card and in the board’s Time widget. Docs and goals are not separate features: cards hold rich-text descriptions and checklists, and the OKRs template plans objectives on a board. If you need those as full products, ClickUp covers more.',
      },
      {
        q: 'Can I import from ClickUp?',
        a: 'There is no direct importer. A CSV export of your tasks imports onto a liveplanner board, each row becoming a card in the column its Status names.',
      },
      {
        q: 'Do my collaborators need accounts?',
        a: 'No. Share an Editor, Participant or view-only link and anyone who opens it joins you live, without signing up.',
      },
    ],
  },
  {
    slug: 'airtable',
    name: 'Airtable',
    highlights: ['Cards as rows', '150+ functions', 'No seats needed'],
    title: 'Airtable alternative · liveplanner',
    description:
      'A free Airtable alternative: Sheets with real formulas, boards of cards linked to rows, Dashboards and Forms, no sign-up to start.',
    h1: 'A free Airtable alternative',
    lede: 'Airtable blends a spreadsheet with a database: typed fields, linked records and many views of the same base. liveplanner comes at the same work from a planner’s side, with boards of cards, real spreadsheets that can list those cards as rows, dashboards and forms, free to use.',
    rows: [
      {
        label: 'Price',
        us: 'Free (Pro adds public roadmaps and higher limits)',
        them: 'Free for up to 5 editors, then paid plans per seat',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a base',
      },
      {
        label: 'Data model',
        us: 'Cards with typed fields, and spreadsheet cells',
        them: 'A relational database of tables and linked records',
      },
      {
        label: 'Formulas',
        us: 'Over 150 spreadsheet functions, and formula, rollup and lookup fields on cards',
        them: 'Formula fields computed per record',
      },
      {
        label: 'Forms',
        us: 'Public forms whose answers become cards or rows',
        them: 'Form views that add records',
      },
    ],
    themBest: [
      'Your work is a true relational database, with many linked tables and lookups between them.',
      'You build apps and interfaces on top of your data for other teams to use.',
      'You rely on built-in automations, scripting and a broad set of integrations.',
    ],
    usBest: [
      'A real spreadsheet: cells, ranges, fill-down, named ranges and over 150 functions, with paste from Excel and Google Sheets.',
      'Cards as rows, linked both ways: change a cell and the card changes, move the card and its row follows.',
      'Boards with WIP limits and swimlanes, and Gantt and calendar charts drawn from the same cards.',
      'Dashboards of live slots, with a board, a sheet, a chart and a figure like a column total side by side.',
      'Forms on a public link, with sections, a cover and your tab’s look.',
      'Free for everyone, with no trackers, and ready without an account.',
    ],
    sections: [
      {
        heading: 'Spreadsheet and board, one set of work',
        paragraphs: [
          'In liveplanner a card is one item wherever it shows. A board shows cards in columns; a Sheet can list the same cards as rows, a column per field, and the two stay linked both ways. Formulas can also read the cards directly, so a budget sheet can total the estimates on the board without anyone copying numbers across.',
          'Sheets have the tools you would expect from a spreadsheet: number formats, sort, filter and freeze, dropdowns and checkboxes, rules that refuse a value that does not fit, conditional formatting and charts over the cells.',
        ],
      },
      {
        heading: 'Where Airtable goes further',
        paragraphs: [
          'Airtable is a database first. A base of many related tables, and interfaces and apps built on top of it for other teams, are things liveplanner does not try to match. Cards do link to cards, and Rollup and Lookup fields total or show the fields of the cards they link to, but if your work is shaped like a database of related tables, Airtable is the better tool; if it is shaped like a plan with numbers beside it, liveplanner may be the simpler one.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Airtable?',
        a: 'Yes. Almost every feature works on the free plan, with no seats needed and no trial. Pro adds public roadmaps and raises a few limits.',
      },
      {
        q: 'Can I bring my Airtable data across?',
        a: 'Yes, through CSV. Airtable can download a view as CSV; a liveplanner Sheet takes CSV files, and a board imports CSV with each row becoming a card.',
      },
      {
        q: 'Does liveplanner have linked records between tables?',
        a: 'Partly. A card can have a field that links to other cards, a Project card and its tasks link to each other, and Rollup and Lookup fields total a card’s linked cards or show one of their fields. There are no separate tables of records, though: every card lives in the plan, and a base of many related tables remains Airtable’s strength.',
      },
      {
        q: 'Do people need an account to fill in a form?',
        a: 'No. A published form has a link anyone can fill in without signing in, and they see the form and nothing else of yours.',
      },
    ],
  },
  {
    slug: 'smartsheet',
    name: 'Smartsheet',
    highlights: ['Gantt from your cards', 'Live dashboards', 'No seats needed'],
    title: 'Smartsheet alternative · liveplanner',
    description:
      'A free Smartsheet alternative: Sheets with real formulas, Gantt charts of your cards, live Dashboards and Forms, with no seats needed.',
    h1: 'A free Smartsheet alternative',
    lede: 'Smartsheet brings spreadsheet-style work management to large organisations, with grid, Gantt, card and calendar views, reports and dashboards. liveplanner offers the everyday parts of that, sheets, boards, a Gantt chart of the cards, live dashboards and forms, in a free planner you can start without an account.',
    rows: [
      {
        label: 'Price',
        us: 'Free (Pro adds public roadmaps and higher limits)',
        them: 'Paid plans per member, after a free trial',
      },
      {
        label: 'Start without an account',
        us: 'Yes, create and edit as a guest',
        them: 'An account to create a sheet',
      },
      {
        label: 'Views of the work',
        us: 'Boards, Gantt chart, calendars, charts by field',
        them: 'Grid, Gantt, board, calendar and timeline views',
      },
      {
        label: 'Spreadsheets',
        us: 'Sheet tabs with over 150 functions and charts',
        them: 'Sheets with formulas at the core',
      },
      {
        label: 'Dashboards',
        us: 'Dashboard tabs of live boards, sheets, charts and notes',
        them: 'Dashboards and cross-sheet reports',
      },
    ],
    themBest: [
      'You manage large programmes with cross-sheet reports, resource management and portfolio views.',
      'You need enterprise governance, approvals and administration across many teams.',
      'Your organisation already standardises on Smartsheet and its integrations.',
    ],
    usBest: [
      'No seats needed: almost every feature works on the free plan.',
      'A Gantt chart drawn from the cards, with bars you drag to change dates, swimlanes by any field and a line for today.',
      GANTT_CLASHES,
      'Sheet tabs beside the board, reading its cards or listing them as rows linked both ways.',
      'Dashboards whose slots stay live: work on the board, edit the sheet and watch the chart redraw.',
      'Forms on a public link whose answers land as cards or rows the moment they are sent.',
      'Real-time editing for everyone with the link, no account needed.',
    ],
    sections: [
      {
        heading: 'The plan, the numbers and the timeline together',
        paragraphs: [
          'A liveplanner plan keeps everything in one place. The Project Planner template sets up a board of projects and their tasks; a Gantt chart draws every card with a start and a due date, filled to the share of its child cards that are done; a Sheet holds the budget; and a Dashboard puts all of it on one page. Because every view reads the same cards, changing a date on the Gantt moves the card on the board too.',
        ],
      },
      {
        heading: 'Where Smartsheet goes further',
        paragraphs: [
          'Smartsheet is built for programmes that span many sheets and teams: reports that roll up across sheets, resource and portfolio management, and the administration a large organisation expects. liveplanner has none of that layer, and is the simpler choice for a team or a project rather than a whole portfolio.',
        ],
      },
      {
        heading: 'Free, private, and yours to keep',
        paragraphs: [`${GUEST_START} ${SHARE_LINKS}`, FREE],
      },
    ],
    faqs: [
      {
        q: 'Is liveplanner a free alternative to Smartsheet?',
        a: 'Yes. Almost every feature works on the free plan, with no trial. Pro adds public roadmaps and raises a few limits.',
      },
      {
        q: 'Can I bring my Smartsheet sheets across?',
        a: 'Through a spreadsheet file, yes. Export a sheet, save it as CSV, and open it in a liveplanner Sheet, or import it onto a board where each row becomes a card. Formulas come across as their values, so you may want to rewrite the key ones.',
      },
      {
        q: 'Does liveplanner have a Gantt chart?',
        a: 'Yes. A Gantt chart can fill a tab of its own or sit in a Dashboard slot. It draws each card with a start and a due date as a bar, shows swimlanes by any field, and lets you drag a bar to change its dates. Blocked By links draw as arrows, turning amber when two cards’ dates clash, and one press moves the clashing cards that follow.',
      },
      {
        q: 'Can I work with people outside my organisation?',
        a: 'Yes. Share an Editor, Participant or view-only link, with an optional password or expiry date, and they join you without signing up.',
      },
    ],
  },
];

export const COMPARISONS: Comparisons = {
  app: 'liveplanner',
  siteUrl: SITE_URL,
  updated: UPDATED,
  hub: {
    title: 'How liveplanner compares · alternatives',
    description:
      'Honest, side-by-side comparisons of liveplanner with Trello, Asana, Notion, Jira, Airtable and more, including where each is the better pick.',
    heading: 'How liveplanner compares',
    lede: 'Thinking about another tool? Here is an honest, side-by-side look at how liveplanner compares, including where each one is the better pick.',
  },
  alternatives: LIST,
};
