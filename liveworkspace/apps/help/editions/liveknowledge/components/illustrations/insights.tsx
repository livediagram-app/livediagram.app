import { Label, Scene } from '@liveworkspace/help-site/art/primitives';
import { Btn, Code, HAIR, Pill, StackedBar, Surface } from './kit';

// The Insights figures (liveworkspace/docs/specs/017-help/help-centre.md "Figures and card icons"): the Connect
// view, a connected agent's card under the AI Editing line, a suggested edit, the questions nobody could answer, two
// pages that disagree, and the Always in Context budget. Each is drawn from the view's own words.

const W = 420;

/** A section's heading in the Insights view, with its one line under it. */
function SectionHead({
  x,
  y,
  title,
  line,
}: {
  x: number;
  y: number;
  title: string;
  line?: string;
}) {
  return (
    <g>
      <Label x={x} y={y} size={9.5} weight={700} tone="strong">
        {title}
      </Label>
      {line ? (
        <Label x={x} y={y + 12} size={6.8} tone="muted">
          {line}
        </Label>
      ) : null}
    </g>
  );
}

/** A dark code box, as the dialog prints an address or a command. */
function CodeBox({
  x,
  y,
  w,
  lines,
}: {
  x: number;
  y: number;
  w: number;
  lines: readonly string[];
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={8 + lines.length * 10}
        rx={4}
        className="fill-slate-900 help-art-as-drawn"
      />
      {lines.map((line, i) => (
        <Code
          key={line}
          x={x + 7}
          y={y + 9 + i * 10}
          size={6.6}
          className="fill-slate-100 help-art-as-drawn"
        >
          {line}
        </Code>
      ))}
    </g>
  );
}

/** One numbered step of the Connect view: its number in a brand circle, its heading and its line. */
function StepHead({
  x,
  y,
  n,
  title,
  line,
}: {
  x: number;
  y: number;
  n: number;
  title: string;
  line: string;
}) {
  return (
    <g>
      <circle cx={x + 7} cy={y + 2} r={7} className="fill-brand-600" />
      <Label x={x + 7} y={y + 2.4} anchor="middle" size={7} weight={700} tone="onAccent">
        {String(n)}
      </Label>
      <SectionHead x={x + 20} y={y + 2} title={title} line={line} />
    </g>
  );
}

const APPS = ['Claude', 'Claude Code', 'ChatGPT', 'Cursor', 'VS Code', 'Other App'] as const;

/** The Connect view: pick an AI app, its steps with the address to copy, and the status that watches for it. */
export function ConnectAgentScene() {
  const x = 30;
  const cardW = 360;
  const appW = 112;
  return (
    <Scene w={W} h={300} bg="plain">
      <Surface x={x} y={8} w={cardW} h={92} r={9}>
        <StepHead
          x={x + 12}
          y={20}
          n={1}
          title="Pick Your AI App"
          line="The app you want to read and write these pages."
        />
        {APPS.map((name, i) => {
          const cx = x + 32 + (i % 3) * (appW + 4);
          const cy = 46 + Math.floor(i / 3) * 24;
          const picked = i === 0;
          return (
            <g key={name}>
              <rect
                x={cx}
                y={cy}
                width={appW}
                height={20}
                rx={5}
                strokeWidth={HAIR}
                className={
                  picked ? 'fill-brand-50 stroke-brand-400' : 'fill-white stroke-slate-200'
                }
              />
              <rect
                x={cx + 5}
                y={cy + 4}
                width={12}
                height={12}
                rx={3}
                className={picked ? 'fill-brand-600' : 'fill-slate-100'}
              />
              <Label x={cx + 22} y={cy + 10.5} size={7} weight={600} tone="strong">
                {name}
              </Label>
            </g>
          );
        })}
      </Surface>
      <Surface x={x} y={108} w={cardW} h={88} r={9}>
        <StepHead
          x={x + 12}
          y={120}
          n={2}
          title="Add liveknowledge to Claude"
          line="On the web and the desktop app"
        />
        <Label x={x + 32} y={148} size={6.8} tone="muted">
          Choose Add custom connector, name it liveknowledge and paste the address as its URL.
        </Label>
        <CodeBox x={x + 32} y={156} w={cardW - 44} lines={['https://mcp.liveworkspace.app/mcp']} />
        <Btn x={x + cardW - 50} y={158} w={34} h={14} label="Copy" size={6.6} />
        <Label x={x + 32} y={185} size={6.8} tone="muted">
          Choose Connect, then approve on the liveworkspace page that opens.
        </Label>
      </Surface>
      <Surface x={x} y={204} w={cardW} h={88} r={9}>
        <StepHead
          x={x + 12}
          y={216}
          n={4}
          title="Check It Worked"
          line="Your app shows here once it reads a page of this knowledgebase."
        />
        <rect
          x={x + 32}
          y={240}
          width={cardW - 44}
          height={40}
          rx={6}
          strokeWidth={HAIR}
          className="fill-slate-50 stroke-slate-200"
        />
        <circle cx={x + 46} cy={260} r={4} className="fill-brand-600" />
        <Label x={x + 58} y={255} size={7.5} weight={700} tone="strong">
          Waiting for Your App
        </Label>
        <Label x={x + 58} y={267} size={6.4} tone="muted">
          Ask it the prompt below. Checking every 10 seconds.
        </Label>
        <Btn x={x + cardW - 70} y={253} w={54} h={14} label="Check Now" size={6.6} />
      </Surface>
    </Scene>
  );
}

/** Connected Agents: the line that says what AI Editing lets every agent change (an Editor's Change at its right),
 *  then a connected agent's card, its chips read through that level. Nothing on the card changes the agent. */
export function AgentCardScene() {
  const x = 40;
  const y = 22;
  const cardY = y + 34;
  return (
    <Scene w={W} h={198} bg="plain">
      <SectionHead x={x} y={14} title="Connected Agents" />
      {/* What agents may change: AI Editing, the one control. */}
      <rect x={x} y={y} width={340} height={24} rx={7} className="fill-slate-50 stroke-slate-200" />
      <path
        d={`M${x + 12} ${y + 7}l5 -2l5 2v4c0 3 -2.2 5 -5 6c-2.8 -1 -5 -3 -5 -6z`}
        className="fill-none stroke-brand-600"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <Label x={x + 28} y={y + 12.5} size={7} weight={700} tone="strong">
        AI Editing: Edit Unverified Pages.
      </Label>
      <Label x={x + 168} y={y + 12.5} size={6.6} tone="muted">
        It applies to every agent.
      </Label>
      <Label x={x + 312} y={y + 12.5} size={7} weight={700} tone="accent">
        Change
      </Label>
      <Surface x={x} y={cardY} w={230} h={132} r={9}>
        <rect
          x={x + 12}
          y={cardY + 12}
          width={20}
          height={20}
          rx={6}
          className="fill-slate-900 help-art-as-drawn"
        />
        <Code
          x={x + 22}
          y={cardY + 22.5}
          size={7}
          anchor="middle"
          className="fill-brand-300 help-art-as-drawn"
        >
          {'>_'}
        </Code>
        <Label x={x + 40} y={cardY + 18} size={8.5} weight={700} tone="strong">
          Coding Agent
        </Label>
        <Label x={x + 40} y={cardY + 29} size={6.6} tone="muted">
          Through the MCP server · Last seen today
        </Label>
        <Pill x={x + 12} y={cardY + 48} label="Reads" tone="slate" size={6.8} h={12} />
        <Pill x={x + 50} y={cardY + 48} label="Suggests Edits" tone="slate" size={6.8} h={12} />
        <Pill
          x={x + 116}
          y={cardY + 48}
          label="Edits Unverified Pages"
          tone="slate"
          size={6.8}
          h={12}
        />
        <Label x={x + 12} y={cardY + 68} size={6.8} tone="body">
          14 pages read this week
        </Label>
        {['Deploying', 'On-Call', 'Release Process'].map((page, i) => (
          <Label key={page} x={x + 12} y={cardY + 84 + i * 13} size={7} weight={600} tone="strong">
            {`${i + 1}. ${page}`}
          </Label>
        ))}
      </Surface>
    </Scene>
  );
}

/** An edit an agent suggested: the page, the agent, its reason, the lines out and in, and the three buttons. */
export function SuggestedEditScene() {
  const x = 50;
  const y = 22;
  return (
    <Scene w={W} h={168} bg="plain">
      <SectionHead x={x} y={14} title="Edits Suggested by Agents" />
      <Surface x={x} y={y} w={320} h={136} r={9}>
        <Label x={x + 12} y={y + 16} size={8.5} weight={700} tone="strong">
          Deploying
        </Label>
        <Label x={x + 12} y={y + 28} size={6.6} tone="muted">
          Coding Agent · The deploy day moved in March.
        </Label>
        <rect x={x + 12} y={y + 38} width={296} height={18} rx={4} className="fill-rose-50" />
        <Label
          x={x + 18}
          y={y + 47.4}
          size={7.5}
          weight={700}
          className="fill-rose-700 dark:fill-rose-300"
        >
          −
        </Label>
        <Label
          x={x + 28}
          y={y + 47.4}
          size={7.2}
          className="fill-rose-800 line-through dark:fill-rose-200"
        >
          We deploy on Tuesdays, after the checks pass.
        </Label>
        <rect x={x + 12} y={y + 60} width={296} height={18} rx={4} className="fill-emerald-50" />
        <Label
          x={x + 18}
          y={y + 69.4}
          size={7.5}
          weight={700}
          className="fill-emerald-700 dark:fill-emerald-300"
        >
          +
        </Label>
        <Label
          x={x + 28}
          y={y + 69.4}
          size={7.2}
          className="fill-emerald-800 dark:fill-emerald-200"
        >
          We deploy on Mondays, after the checks pass.
        </Label>
        <line
          x1={x}
          y1={y + 92}
          x2={x + 320}
          y2={y + 92}
          className="stroke-slate-100"
          strokeWidth={HAIR}
        />
        <Btn x={x + 12} y={y + 104} w={44} h={16} label="Accept" variant="primary" size={7.2} />
        <Btn x={x + 62} y={y + 104} w={70} h={16} label="Open the Page" size={7.2} />
        <Btn x={x + 138} y={y + 104} w={46} h={16} label="Dismiss" variant="quiet" size={7.2} />
      </Surface>
    </Scene>
  );
}

const QUESTIONS = [
  { q: 'What is our parental leave policy?', by: 'Asked 4 times by people and the Coding Agent' },
  { q: 'Who is on call at weekends?', by: 'Asked twice by people' },
  { q: 'How do we rotate the API keys?', by: 'Asked once by the CLI' },
] as const;

/** Questions Nobody Could Answer: a row a question, how often it was asked and by whom, Draft a Page and dismiss. */
export function QuestionsScene() {
  const x = 40;
  return (
    <Scene w={W} h={162} bg="plain">
      <SectionHead
        x={x}
        y={14}
        title="Questions Nobody Could Answer"
        line="A question the pages do not cover is kept here, with how often it was asked."
      />
      {QUESTIONS.map((row, i) => {
        const y = 38 + i * 40;
        return (
          <Surface key={row.q} x={x} y={y} w={340} h={34} r={8}>
            <Label x={x + 12} y={y + 13} size={8} weight={700} tone="strong">
              {row.q}
            </Label>
            <Label x={x + 12} y={y + 25} size={6.6} tone="muted">
              {row.by}
            </Label>
            <Btn x={x + 262} y={y + 9} w={52} h={16} label="Draft a Page" size={6.8} />
            <path
              d={`M${x + 322} ${y + 14} l6 6 M${x + 328} ${y + 14} l-6 6`}
              className="stroke-slate-400"
              strokeWidth={1.1}
              strokeLinecap="round"
            />
          </Surface>
        );
      })}
    </Scene>
  );
}

/** One side of a disagreement: the page, its trust, the passage, and the button that says it is the right one. */
function Side({
  x,
  y,
  page,
  trust,
  lines,
  tone,
}: {
  x: number;
  y: number;
  page: string;
  trust: string;
  lines: readonly string[];
  tone: 'brand' | 'amber';
}) {
  return (
    <g>
      <Surface x={x} y={y} w={166} h={98} r={8}>
        <Label x={x + 10} y={y + 14} size={8} weight={700} tone="strong">
          {page}
        </Label>
        <Pill x={x + 10} y={y + 28} label={trust} tone={tone} size={6.4} h={11} />
        {lines.map((line, i) => (
          <Label key={line} x={x + 10} y={y + 46 + i * 11} size={6.8} tone="body">
            {line}
          </Label>
        ))}
        <Btn x={x + 10} y={y + 74} w={146} h={15} label={`${page} Is Right`} size={6.4} />
      </Surface>
    </g>
  );
}

/** Pages That Disagree: the question both answer, the two passages side by side, and how to settle it. */
export function ConflictScene() {
  const x = 38;
  return (
    <Scene w={W} h={178} bg="plain">
      <SectionHead x={x} y={14} title="Pages That Disagree" />
      <Label x={x} y={30} size={7.5} weight={600} tone="strong">
        Which day do we deploy?
      </Label>
      <Side
        x={x}
        y={40}
        page="Deploying"
        trust="Verified 2 Mar"
        lines={['We deploy on Mondays, after', 'the checks pass.']}
        tone="brand"
      />
      <Side
        x={x + 178}
        y={40}
        page="Release Process"
        trust="Review Due"
        lines={['Releases go out every', 'Tuesday afternoon.']}
        tone="amber"
      />
      <Btn x={x} y={148} w={74} h={16} label="Ask Both Owners" size={7} />
      <Btn x={x + 80} y={148} w={70} h={16} label="Not a Conflict" variant="quiet" size={7} />
    </Scene>
  );
}

const CONTEXT = [
  { page: 'Start Here', tokens: '1,240 tokens' },
  { page: 'How We Work', tokens: '2,310 tokens' },
  { page: 'Where Things Are', tokens: '860 tokens' },
] as const;

/** Always in Context: the budget bar, each page with its size and a remove button, and Add a Page. */
export function ContextBudgetScene() {
  const x = 60;
  return (
    <Scene w={W} h={170} bg="plain">
      <SectionHead x={x} y={14} title="Always in Context" />
      <Btn x={x + 244} y={6} w={56} h={15} label="Add a Page" size={7} />
      <StackedBar
        x={x}
        y={30}
        w={300}
        h={8}
        parts={[
          { share: 4410 / 8000, className: 'fill-brand-600' },
          { share: 1 - 4410 / 8000, className: 'fill-slate-100' },
        ]}
      />
      <Label x={x} y={48} size={7} tone="muted">
        4,410 of 8,000 tokens
      </Label>
      {CONTEXT.map((row, i) => {
        const y = 60 + i * 30;
        return (
          <Surface key={row.page} x={x} y={y} w={300} h={24} r={7}>
            <Label x={x + 12} y={y + 12.4} size={8} weight={600} tone="strong">
              {row.page}
            </Label>
            <Label x={x + 262} y={y + 12.4} anchor="end" size={7} tone="muted">
              {row.tokens}
            </Label>
            <path
              d={`M${x + 280} ${y + 9} l6 6 M${x + 286} ${y + 9} l-6 6`}
              className="stroke-slate-400"
              strokeWidth={1.1}
              strokeLinecap="round"
            />
          </Surface>
        );
      })}
    </Scene>
  );
}
