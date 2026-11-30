import {
  lucideArrowUpDown,
  lucideCpu,
  lucideShare2,
  lucideShieldCheck,
  lucideSparkles,
  lucideZap,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph, REPO_URL } from '@liveknowledge/ui';
import type { FaqCategory, FaqItem } from '@liveworkspace/marketing-site/lib/faq';

// The /faq page's content (docs/specs/019-marketing/marketing-site.md "Content pages (FAQ)"): questions grouped
// into categories, each with an icon and a one-line blurb. Pure data, exempt from the line target.
// The shape, and what `a` and `aText` are, is @liveworkspace/marketing-site's lib/faq.ts. faq-content.test.tsx
// renders every JSX answer and fails if its text drifts from `aText`, so the structured data stays a faithful
// image of the page. Every answer says what is built today, including what is not.

const ICON = 18;

// The structure groups as the answers name them, and how many structures there are, pinned to STRUCTURE_GROUPS and
// SETUP_STRUCTURES by faq-content.test.tsx. Written out rather than read from @liveknowledge/knowledge: this module
// ships in the FAQ's client bundle.
export const STRUCTURE_GROUP_NAMES = [
  'Company',
  'Engineering',
  'Product',
  'Customers',
  'Operations',
  'Community',
  'Education',
  'Personal',
];
export const STRUCTURE_COUNT_WORD = 'thirty-two';

export const FAQ_CATEGORIES: FaqCategory[] = [
  {
    id: 'getting-started',
    title: 'Getting Started',
    blurb: 'What liveknowledge is, what it costs and how to begin.',
    icon: lucideGlyph(lucideZap, ICON),
    items: [
      {
        q: 'What is liveknowledge?',
        a: 'A team knowledgebase, for people and for AI. Your team writes its how-tos, decisions and handbooks as pages in a page tree. Each page has an owner and a verified date, and your colleagues and your agents read the same pages under the same rules. It is part of liveworkspace, beside livediagram, liveplanner, livedocuments, livedesign and livehuddle.',
      },
      {
        q: 'Is liveknowledge free?',
        a: (
          <>
            It is free to start, with no card and no trial clock, and it is open source under the
            MIT licence: the code is on{' '}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            . Writing, linking, verifying, searching and connecting an agent cost nothing. Ask runs
            on built-in AI, included with daily limits. A team may add its own Claude or OpenAI key
            instead, and that usage is paid to the provider, not to us.
          </>
        ),
        aText:
          'It is free to start, with no card and no trial clock, and it is open source under the MIT licence: the code is on GitHub. Writing, linking, verifying, searching and connecting an agent cost nothing. Ask runs on built-in AI, included with daily limits. A team may add its own Claude or OpenAI key instead, and that usage is paid to the provider, not to us.',
      },
      {
        q: 'Is there a paid tier?',
        a: 'Everything this site describes is free to use, built-in AI included. A paid plan only raises a few limits, such as pages per knowledgebase and how many knowledgebases you publish to the web, and a team’s own Claude or OpenAI key is free to add on any plan.',
      },
      {
        q: 'How do I start a knowledgebase?',
        a: 'Open the editor and a new knowledgebase starts on a screen of choices. Start blank, pick a structure such as Team Handbook or Runbooks and On-Call with its pages already in place, import from Notion, Confluence or a folder of Markdown, or describe what it is for and AI proposes the pages for you to accept. Describe to Set Up runs on built-in AI, or on your team’s own key if it adds one.',
      },
      {
        q: 'Do I need an account?',
        a: 'Not to write. Open the editor and start a knowledgebase, and it is kept Offline in your browser. Verifying pages, Ask, Describe to Set Up, Insights, sharing and connecting an agent need a free account, because each of them has to know who you are.',
      },
      {
        q: 'What is liveknowledge not?',
        a: 'It is not a slide or page layout tool: for slide decks, infographics and documents laid out on paper pages, use livedocuments. It is not a chat or a project tracker either. A knowledgebase page is writing, with tables, pictures, charts and drawings in the text.',
      },
      {
        q: 'How do I edit a page?',
        a: 'A page opens to read. Press Edit, or double-click the writing, and you are in a draft that everyone editing the page shares live, each with their own caret. Readers, search, Ask and agents keep seeing the saved page until someone presses Save. Cancel leaves the draft to anyone still editing; if you are the last, it asks before throwing your changes away.',
      },
      {
        q: 'Can a page have a cover?',
        a: 'Yes. Add Cover, beside the reading time under a page’s title, sets a picture, one of the theme’s gradients or an animated background across the top of the page. Knowledgebase Style sets the look of every page at once: its theme and its fonts.',
      },
      {
        q: 'How big can a knowledgebase be?',
        a: 'Up to 500 pages, nested up to eight levels deep. Both limits are checked on the server as well as in the editor, and the control that would pass one says why it is disabled.',
      },
      {
        q: 'Can I organise pages other than by the tree?',
        a: 'Yes, with labels. A page carries up to ten, such as Onboarding or Security, and a label means the same on every page. Press one to filter the page tree to it, and narrow a search or a question in Ask to it.',
      },
      {
        q: 'Can I follow a page for changes?',
        a: 'Yes. Watch follows one page, and Watch This Section follows a page and every page under it, including ones added later. You hear when someone saves a change, never of a draft’s keystrokes. Nobody sees who watches a page, only how many do.',
      },
      {
        q: 'Are there templates?',
        a: `Yes, and each is a whole knowledgebase rather than a single page: ${STRUCTURE_COUNT_WORD} structures such as Team Handbook, Engineering Handbook, Runbooks and On-Call and Sales Playbook, each a tree of pages with a line on what belongs on each and the headings to write under. They are grouped under ${STRUCTURE_GROUP_NAMES.slice(0, -1).join(', ')} and ${STRUCTURE_GROUP_NAMES.at(-1)}. Pick one from the template gallery or from a new knowledgebase’s start.`,
      },
    ],
  },
  {
    id: 'verification',
    title: 'Trust and Verification',
    blurb: 'Owners, verified pages and reviews that come due.',
    icon: lucideGlyph(lucideShieldCheck, ICON),
    items: [
      {
        q: 'How does verification work?',
        a: 'Each page has an owner. An Editor or a Participant presses Verify, and the page shows a green tick with who verified it and when. The knowledgebase has one Review Period (30, 90, 180 or 365 days, or never), and once it has passed a page reads Review Due until someone verifies it again. Nothing is verified automatically, and a large change made after verifying is marked Changed Since Verified.',
      },
      {
        q: 'Who can verify a page?',
        a: 'Editors and Participants. Viewers see every page’s state but cannot change it. Only an Editor sets the Review Period, from Page Health beside any page, and it applies to every page. Verifying needs an account, so a knowledgebase kept Offline has no verified pages.',
      },
      {
        q: 'How do owners know a review is due?',
        a: 'The Knowledgebase Home lists Yours to Review: the pages you own whose review is due, oldest first, each with a Still Right button that verifies it. Each owner also gets one email, Pages Due for Review, at most once a day, while their Knowledgebase Reviews notification is on.',
      },
      {
        q: 'Can I check that people have read a page?',
        a: 'Yes. An Editor marks a page Required Reading for everyone or for chosen people, and each of them sees a banner with I’ve Read This until they confirm. Editors and the page’s owner see who has read it and who has not, and saving a big change can ask everyone to read it again.',
      },
      {
        q: 'What is a page’s Health Score?',
        a: 'A number from 0 to 100 in Page Health, worked out from the page’s verification, freshness, owner, length, structure, links, open issues and whether it is read, with the reason it lost most. Agents receive the same score with every passage, and weigh a low-scoring page as less reliable.',
      },
      {
        q: 'What is AI Context?',
        a: 'A section in every page’s right rail: whether the page is Always in Context (handed to every agent first, with its size in tokens), the questions Ask answered from it, and which agents read it this week, each shown once there is one. Always in Context pages share a budget of 8,000 tokens, and a page that would pass it says so.',
      },
      {
        q: 'What does Insights show?',
        a: 'Which agents read your knowledgebase and what they read most, the questions nobody could answer, pages that disagree with each other, the edits agents have suggested, and the pages you marked Always in Context. Finding pages that disagree uses a model, built-in AI or your own key; the rest needs none.',
      },
    ],
  },
  {
    id: 'ask',
    title: 'Ask and AI',
    blurb: 'Cited answers, built-in AI, your own key and search.',
    icon: lucideGlyph(lucideSparkles, ICON),
    items: [
      {
        q: 'What is Ask?',
        a: 'Ask answers a question in plain words from your knowledgebase’s own pages. Each claim carries a numbered citation, and a Sources rail shows every cited passage with its page and who verified it. A trust line says how many of the pages it used are verified.',
      },
      {
        q: 'Who pays for Ask?',
        a: 'liveknowledge does: Ask runs on built-in AI, included, with daily limits. An Editor may add the team’s own Claude or OpenAI key in AI Settings, paid to that provider. Search, verification, import, export and the agent connection need no AI.',
      },
      {
        q: 'What are the built-in AI limits?',
        a: 'Built-in AI is Cloudflare Workers AI, paid for by liveknowledge: 30 questions a person a day, 100 a knowledgebase a day and 20 conflict checks a knowledgebase a day, with a drafted page counted as a question, and 10 Describe to Set Up suggestions a person a day. Once your team adds its own key, everything uses that instead. A server you run yourself has built-in AI only if it is set up with it.',
      },
      {
        q: 'Is my API key safe?',
        a: 'The key is sent once over TLS, encrypted before it is stored, and kept with that knowledgebase. It is never sent back to a browser: AI Settings shows only its last four characters, with Replace and Remove. It is never written to logs or telemetry.',
      },
      {
        q: 'What happens when the pages do not cover my question?',
        a: 'Ask says so instead of guessing. The part it could not answer is shown as a Knowledge Gap, recorded in Insights with how often it was asked, and an Editor can start a page from it.',
      },
      {
        q: 'Can Ask answer from our diagrams and plans?',
        a: 'Yes. Ask reads the diagrams, plans, documents, designs and Spaces connected to the knowledgebase as sources, and an Editor may add one team folder. It answers from pages first, names each source with its app and a link to it, and only uses an item the person asking can open. A source is never marked verified.',
      },
      {
        q: 'Does search need AI?',
        a: 'No. Search is keyword search over your pages, split into passages, and it works for every role and in an Offline knowledgebase. Semantic search is not built.',
      },
      {
        q: 'Can someone with a share link use Ask?',
        a: 'Not anonymously. Ask is off for anonymous share links, because strangers would spend your team’s AI. People you share the knowledgebase with by name can ask, at any role.',
      },
    ],
  },
  {
    id: 'agents',
    title: 'Agents',
    blurb: 'The MCP server, the command line and what an agent may do.',
    icon: lucideGlyph(lucideCpu, ICON),
    items: [
      {
        q: 'Can I connect my own AI tool?',
        a: (
          <>
            Yes. liveknowledge has an MCP server and a command line. Connect Claude, ChatGPT,
            Cursor, VS Code or any MCP client from <a href="/ai">Build with AI</a>: one address, one
            approval, then your agent can read the knowledgebase.
          </>
        ),
        aText:
          'Yes. liveknowledge has an MCP server and a command line. Connect Claude, ChatGPT, Cursor, VS Code or any MCP client from Build with AI: one address, one approval, then your agent can read the knowledgebase.',
      },
      {
        q: 'What can an agent see?',
        a: 'Only what the person or token it acts for can open. Share roles apply to agents exactly as to people: a Viewer’s agent reads, and a Participant’s or an Editor’s agent can also suggest edits. A read-only connection never suggests.',
      },
      {
        q: 'Can an agent change a page?',
        a: 'By default an agent’s edit arrives as a suggestion with its reason, and a person accepts or dismisses it. Accepting applies it as one undo step and does not verify the page. An Editor chooses how far agents may go with AI Editing: Suggest Edits Only, Edit Unverified Pages or Edit Any Page. That one setting applies to every connected agent, never past its person’s role, and every page an agent changes says so.',
      },
      {
        q: 'What does an agent get with a passage?',
        a: 'How far to trust it: whether the page is verified, when, whether its review is due, and any page it is known to disagree with. Reading a whole page also gives who verified it, its backlinks and its subpages.',
      },
      {
        q: 'Does liveknowledge train a model on my pages?',
        a: 'No. Ask sends your question and the passages it found to built-in AI (Cloudflare Workers AI, run by liveknowledge), or to Claude or OpenAI under your team’s own key if it added one. Describe to Set Up sends only what you describe, and the titles of pages already there. An agent you connect reads only what you let it.',
      },
    ],
  },
  {
    id: 'import-export',
    title: 'Import and Export',
    blurb: 'Bringing pages in from elsewhere, and taking them out.',
    icon: lucideGlyph(lucideArrowUpDown, ICON),
    items: [
      {
        q: 'Can I import from Notion and Confluence?',
        a: 'Yes. In the editor’s Import dialog choose Notion (its Markdown and CSV export, a .zip), Confluence (a space’s HTML export, a .zip) or a folder of Markdown. You see the pages and pictures it found before anything is imported. For a Google Doc, choose File › Download › Markdown (.md) in Google Docs, then in Import choose Into This Page and Markdown, and pick the file. Several docs: download each, put them in one folder and import the folder.',
      },
      {
        q: 'What comes across in an import?',
        a: 'The pages and their hierarchy, the links between them and their pictures. A Notion database’s CSV becomes a table on its page, Confluence’s info, note and warning boxes become quotes, and code blocks stay code. Other attachments are listed by name, because liveknowledge stores pictures only. Imported pages start unverified, with no owner.',
      },
      {
        q: 'How large an import can I make?',
        a: 'An archive up to 200 MB and 500 pages (the size of a knowledgebase), with pictures up to 10 MB each. The archive is read in your browser, and pages are written in batches, so a failed page is reported by name and the rest are kept.',
      },
      {
        q: 'How do I get my pages out?',
        a: 'A page exports to Markdown, PDF and Word, and also to PNG, SVG and JSON. The command line exports a whole knowledgebase as a folder of Markdown with relative links, so it can be kept beside a repository.',
      },
    ],
  },
  {
    id: 'sharing',
    title: 'Sharing and Privacy',
    blurb: 'Roles, Offline, and what liveknowledge does not do yet.',
    icon: lucideGlyph(lucideShare2, ICON),
    items: [
      {
        q: 'How is a knowledgebase shared?',
        a: 'Like every liveworkspace item: by link or with named people, as Editor, Participant or Viewer. A Participant does everything an Editor does except the Review Period, Knowledgebase Style, AI Settings and who has access: it edits pages, changes the page tree, sets covers, verifies and imports. A Viewer reads, searches, asks and exports.',
      },
      {
        q: 'Can I restrict a single page?',
        a: 'No. Sharing is per knowledgebase, as it is for every liveworkspace app, and page-level permissions are not built. To keep some pages to fewer people, put them in a knowledgebase of their own.',
      },
      {
        q: 'Does liveknowledge work offline?',
        a: 'Yes. A knowledgebase kept Offline lives only in your browser, where it is written, searched and exported without an account. Verification, Ask, Describe to Set Up, Insights and sharing need the server, so they are not available for an Offline knowledgebase.',
      },
      {
        q: 'Can I publish a knowledgebase as a public website?',
        a: 'Yes. Publish to the Web puts a knowledgebase, or one section of it, on a public site anyone can read and search, with no account. Only saved writing goes public, never drafts or comments. Free publishes one knowledgebase at a time and Pro up to ten. A custom domain is not built.',
      },
      {
        q: 'Can I start a call or a card from a page?',
        a: 'Yes. Call, at the top beside Copy and Share, starts a livehuddle call about the knowledgebase in a new tab, and anyone who opens the knowledgebase sees the call is on and can join. Send to Plan turns a paragraph, a list item or a comment into a card on a liveplanner board, linked back to its place on the page.',
      },
      {
        q: 'Is there a mobile app?',
        a: 'There is no native app. The editor runs in a phone’s browser and can be installed to the home screen.',
      },
      {
        q: 'What is tracked?',
        a: 'Anonymous, first-party counts of which features are used, sent to liveworkspace’s own telemetry service and listed publicly on /telemetry. No third-party analytics, no advertising pixels, and never the words you write.',
      },
    ],
  },
];

// The landing page's questions (docs/specs/019-marketing/marketing-site.md "Structure" 9): eight of the answers
// above, by question, in the order the page asks them. faq-content.test.tsx fails if one no longer exists.
const LANDING_QUESTIONS = [
  'Is liveknowledge free?',
  'Who pays for Ask?',
  'What can an agent see?',
  'How does verification work?',
  'Can I import from Notion and Confluence?',
  'How do I edit a page?',
  'Does liveknowledge work offline?',
  'What is liveknowledge not?',
];

const ALL_ITEMS = FAQ_CATEGORIES.flatMap((c) => c.items);

export const LANDING_FAQ: FaqItem[] = LANDING_QUESTIONS.flatMap((q) => {
  const item = ALL_ITEMS.find((i) => i.q === q);
  return item ? [item] : [];
});

/** How many questions the landing page means to show; the test holds LANDING_FAQ to it. */
export const LANDING_FAQ_COUNT = LANDING_QUESTIONS.length;
