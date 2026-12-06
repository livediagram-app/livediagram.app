// Each limit's illustration in the comparison's info card (liveworkspace/docs/specs/019-subscription/subscription.md
// "What people see": each row explains itself): a 280 by 120 drawing of what the limit counts, in the brand and slate
// ramps through classes so it follows light and dark, as the tools' explainers are drawn
// (@liveworkspace/ui/tool-explainer-art, whose Email to Board and Walkthroughs drawings two rows reuse). One moving
// part each, which stops under reduced motion with the class itself.
import type { LimitKey } from '@liveworkspace/subscription';
import { emailToBoardArt, walkthroughsArt } from '@liveworkspace/ui/tool-explainer-art';
import type { ReactNode } from 'react';

const CARD = 'fill-white stroke-slate-200 dark:fill-slate-800 dark:stroke-slate-600';
const LINE = 'fill-slate-200 dark:fill-slate-600';
const SOFT = 'fill-brand-100 dark:fill-brand-500/25';
const BRAND = 'fill-brand-500 dark:fill-brand-400';
const STROKE_BRAND = 'stroke-brand-500 dark:stroke-brand-400';
const STROKE_SOFT = 'stroke-brand-300 dark:stroke-brand-500/60';
const FLOAT = 'animate-empty-float';
const FLOAT_STYLE = { transformBox: 'fill-box', transformOrigin: 'center' } as const;

function Art({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 280 120" fill="none" role="img" aria-label={label}>
      {children}
    </svg>
  );
}

/** A dashed arrow from (x1, y) to (x2, y). */
function Arrow({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  return (
    <g className={STROKE_BRAND} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${x1} ${y} H${x2 - 2}`} strokeDasharray="3 5" />
      <path d={`M${x2 - 7} ${y - 6} l7 6 -7 6`} />
    </g>
  );
}

/** A browser window, its bar dotted, with what it shows inside. */
function Window({
  x,
  y,
  w,
  h,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  children?: ReactNode;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={9} className={CARD} strokeWidth={1.5} />
      <path
        d={`M${x} ${y + 16} H${x + w}`}
        className="stroke-slate-200 dark:stroke-slate-600"
        strokeWidth={1.5}
      />
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={x + 10 + i * 8} cy={y + 8} r={2.2} className={LINE} />
      ))}
      {children}
    </g>
  );
}

/** A globe badge: the page is public. */
function Globe({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g className={FLOAT} style={FLOAT_STYLE}>
      <circle cx={cx} cy={cy} r={15} className={BRAND} />
      <g className="stroke-white" strokeWidth={1.6} fill="none">
        <circle cx={cx} cy={cy} r={8} />
        <ellipse cx={cx} cy={cy} rx={3.6} ry={8} />
        <path d={`M${cx - 8} ${cy} H${cx + 8}`} />
      </g>
    </g>
  );
}

/** A four-point sparkle: AI. */
function Sparkle({
  cx,
  cy,
  r,
  className = BRAND,
}: {
  cx: number;
  cy: number;
  r: number;
  className?: string;
}) {
  const k = r * 0.28;
  return (
    <path
      d={`M${cx} ${cy - r} Q${cx + k} ${cy - k} ${cx + r} ${cy} Q${cx + k} ${cy + k} ${cx} ${cy + r} Q${cx - k} ${cy + k} ${cx - r} ${cy} Q${cx - k} ${cy - k} ${cx} ${cy - r} Z`}
      className={className}
    />
  );
}

/** A month of days, `filled` of them used. */
function Month({ x, y, filled }: { x: number; y: number; filled: number }) {
  return (
    <g>
      <rect x={x} y={y} width={96} height={84} rx={10} className={CARD} strokeWidth={1.5} />
      <path
        d={`M${x} ${y + 10} a10 10 0 0 1 10 -10 h76 a10 10 0 0 1 10 10 v8 h-96 z`}
        className={BRAND}
      />
      {Array.from({ length: 20 }, (_, i) => (
        <rect
          key={i}
          x={x + 9 + (i % 5) * 16}
          y={y + 26 + Math.floor(i / 5) * 13}
          width={12}
          height={9}
          rx={2.5}
          className={i < filled ? SOFT : LINE}
          opacity={i < filled ? 1 : 0.6}
        />
      ))}
    </g>
  );
}

/** Automation Runs: a rule's trigger fires, and each run fills a day of the month. */
const runsArt = (
  <Art label="A rule running, each run counted in the month">
    <g className={FLOAT} style={FLOAT_STYLE}>
      <rect x="26" y="34" width="78" height="52" rx="10" className={CARD} strokeWidth={1.5} />
      <path d="M58 44 l-9 15 h9 l-4 13 13 -18 h-9 l4 -10 z" className={BRAND} />
      <rect x="74" y="50" width="20" height="4" rx="2" className={LINE} />
      <rect x="74" y="60" width="14" height="4" rx="2" className={LINE} />
    </g>
    <Arrow x1={114} x2={150} y={60} />
    <Month x={160} y={18} filled={13} />
  </Art>
);

/** Automation Rules: rules stacked, each "when this, do that". */
const rulesArt = (
  <Art label="Automation rules, each a trigger and its steps">
    {[
      { y: 14, tone: BRAND },
      { y: 46, tone: 'fill-amber-400' },
      { y: 78, tone: 'fill-emerald-400' },
    ].map((r, i) => (
      <g
        key={r.y}
        className={i === 1 ? FLOAT : undefined}
        style={i === 1 ? FLOAT_STYLE : undefined}
      >
        <rect x="58" y={r.y} width="164" height="28" rx="8" className={CARD} strokeWidth={1.5} />
        <circle cx="74" cy={r.y + 14} r="6" className={r.tone} />
        <rect x="86" y={r.y + 12} width="34" height="4" rx="2" className={LINE} />
        <path
          d={`M130 ${r.y + 14} h22 m-6 -5 l6 5 -6 5`}
          className={STROKE_SOFT}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="162" y={r.y + 8} width="48" height="12" rx="4" className={SOFT} />
      </g>
    ))}
  </Art>
);

/** Form Responses: a form's answers land as rows. */
const formResponsesArt = (
  <Art label="Answers to a form, each one a response">
    <g className={FLOAT} style={FLOAT_STYLE}>
      <rect x="24" y="14" width="88" height="92" rx="10" className={CARD} strokeWidth={1.5} />
      <rect x="35" y="25" width="40" height="6" rx="3" className={BRAND} />
      {[40, 62].map((y) => (
        <g key={y}>
          <rect x="35" y={y} width="30" height="4" rx="2" className={LINE} />
          <rect
            x="35"
            y={y + 8}
            width="66"
            height="9"
            rx="3"
            className="fill-slate-50 stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-600"
          />
        </g>
      ))}
      <rect x="35" y="87" width="34" height="11" rx="4" className={BRAND} />
    </g>
    <Arrow x1={122} x2={156} y={60} />
    {[22, 44, 66, 88].map((y, i) => (
      <g key={y} opacity={1 - i * 0.18}>
        <rect x="166" y={y - 9} width="92" height="18" rx="5" className={CARD} strokeWidth={1.5} />
        <circle cx="178" cy={y} r="4" className={i === 0 ? BRAND : SOFT} />
        <rect x="188" y={y - 2} width="58" height="4" rx="2" className={LINE} />
      </g>
    ))}
  </Art>
);

/** Public Roadmaps: a board on a public page, its cards upvoted. */
const publicRoadmapsArt = (
  <Art label="A board published as a public page with votes">
    <Window x={34} y={14} w={196} h={94}>
      {[0, 1, 2].map((col) => (
        <g key={col}>
          <rect
            x={44 + col * 60}
            y={38}
            width={24}
            height={5}
            rx={2.5}
            className={col === 1 ? BRAND : LINE}
          />
          {[0, 1].map((row) => (
            <g key={row}>
              <rect
                x={44 + col * 60}
                y={50 + row * 26}
                width={52}
                height={20}
                rx={5}
                className={CARD}
                strokeWidth={1.3}
              />
              <path
                d={`M${52 + col * 60} ${63 + row * 26} l4 -5 4 5`}
                className={STROKE_BRAND}
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x={66 + col * 60}
                y={58 + row * 26}
                width={22}
                height={4}
                rx={2}
                className={LINE}
              />
            </g>
          ))}
        </g>
      ))}
    </Window>
    <Globe cx={232} cy={22} />
  </Art>
);

/** Public Knowledgebases: a knowledgebase as a public site, its page tree and a page. */
const publicKnowledgebasesArt = (
  <Art label="A knowledgebase published as a public site">
    <Window x={34} y={14} w={196} h={94}>
      <rect x="42" y="38" width="10" height="4" rx="2" className={BRAND} />
      {[48, 58, 68, 78, 88].map((y, i) => (
        <rect
          key={y}
          x={i % 2 ? 50 : 42}
          y={y}
          width={i % 2 ? 30 : 38}
          height="4"
          rx="2"
          className={LINE}
        />
      ))}
      <path d="M92 30 V100" className="stroke-slate-200 dark:stroke-slate-600" strokeWidth={1.5} />
      <rect
        x="104"
        y="38"
        width="70"
        height="7"
        rx="3.5"
        className="fill-slate-700 dark:fill-slate-200"
      />
      {[54, 64, 74].map((y, i) => (
        <rect key={y} x="104" y={y} width={i === 2 ? 80 : 112} height="4" rx="2" className={LINE} />
      ))}
      <rect x="104" y="84" width="112" height="14" rx="4" className={SOFT} />
    </Window>
    <Globe cx={232} cy={22} />
  </Art>
);

/** AI Credits: built-in AI's operations, each spending credits from the month's. */
const aiCreditsArt = (
  <Art label="Built-in AI spending credits from the month">
    <g className={FLOAT} style={FLOAT_STYLE}>
      <circle cx="84" cy="56" r="34" className={SOFT} />
      <Sparkle cx={84} cy={56} r={20} />
      <Sparkle cx={112} cy={28} r={7} className="fill-brand-300 dark:fill-brand-300" />
    </g>
    {[0, 1, 2].map((i) => (
      <g key={i}>
        <ellipse
          cx={176 + i * 26}
          cy={44}
          rx={11}
          ry={11}
          className="fill-amber-300 dark:fill-amber-400"
        />
        <ellipse
          cx={176 + i * 26}
          cy={44}
          rx={6.5}
          ry={6.5}
          className="fill-amber-200 dark:fill-amber-300"
        />
      </g>
    ))}
    <rect x="160" y="74" width="96" height="10" rx="5" className={LINE} />
    <rect x="160" y="74" width="58" height="10" rx="5" className={BRAND} />
  </Art>
);

/** Bring Your Own AI: your own key runs the AI, spending none of the credits. */
const ownAiKeyArt = (
  <Art label="Your own AI key running the AI">
    <g className={FLOAT} style={FLOAT_STYLE}>
      <circle cx="74" cy="60" r="20" className={CARD} strokeWidth={2} />
      <circle cx="74" cy="60" r="8" className={SOFT} />
      <path
        d="M94 60 H140 v12 M126 60 v10"
        className={STROKE_BRAND}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
    <path
      d="M152 60 h18"
      className={STROKE_SOFT}
      strokeWidth={2}
      strokeDasharray="3 5"
      strokeLinecap="round"
    />
    <circle cx="206" cy="60" r="32" className={SOFT} />
    <Sparkle cx={206} cy={60} r={18} />
  </Art>
);

/** Image Storage: pictures kept, filling the space. */
const imageStorageArt = (
  <Art label="Pictures kept in your storage">
    {[
      { x: 34, y: 30, r: -8 },
      { x: 58, y: 22, r: 5 },
    ].map((p) => (
      <g key={p.x} transform={`rotate(${p.r} ${p.x + 32} ${p.y + 26})`}>
        <rect x={p.x} y={p.y} width="64" height="52" rx="7" className={CARD} strokeWidth={1.5} />
        <circle cx={p.x + 18} cy={p.y + 16} r="5" className="fill-amber-300" />
        <path
          d={`M${p.x + 6} ${p.y + 44} l16 -16 12 10 10 -8 14 14`}
          className={STROKE_BRAND}
          strokeWidth={2}
          strokeLinejoin="round"
        />
      </g>
    ))}
    <Arrow x1={136} x2={166} y={60} />
    <g className={FLOAT} style={FLOAT_STYLE}>
      <rect x="176" y="22" width="78" height="76" rx="10" className={CARD} strokeWidth={1.5} />
      <rect x="186" y="34" width="58" height="12" rx="4" className={SOFT} />
      <rect x="186" y="52" width="58" height="12" rx="4" className={SOFT} />
      <rect x="186" y="70" width="58" height="12" rx="4" className={LINE} />
    </g>
  </Art>
);

/** Largest Image: one picture, measured. */
const imageMaxArt = (
  <Art label="The largest picture you can upload">
    <g className={FLOAT} style={FLOAT_STYLE}>
      <rect x="90" y="18" width="100" height="76" rx="9" className={CARD} strokeWidth={1.5} />
      <circle cx="116" cy="40" r="7" className="fill-amber-300" />
      <path
        d="M98 86 l26 -26 18 16 16 -12 24 22"
        className={STROKE_BRAND}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
    </g>
    <path
      d="M90 106 H190 M90 101 v10 M190 101 v10"
      className={STROKE_SOFT}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Art>
);

/** Version History and Snapshots: versions along a timeline, one restored. */
const historyArt = (
  <Art label="Versions of your work kept along a timeline">
    <path
      d="M30 76 H250"
      className="stroke-slate-200 dark:stroke-slate-600"
      strokeWidth={2}
      strokeLinecap="round"
    />
    {[52, 104, 156, 208].map((x, i) => (
      <g key={x}>
        <circle cx={x} cy={76} r={i === 2 ? 7 : 5} className={i === 2 ? BRAND : SOFT} />
        {i === 2 ? null : <rect x={x - 16} y={88} width={32} height={4} rx={2} className={LINE} />}
      </g>
    ))}
    <g className={FLOAT} style={FLOAT_STYLE}>
      <rect x="126" y="14" width="60" height="44" rx="8" className={CARD} strokeWidth={1.5} />
      <rect x="136" y="24" width="26" height="5" rx="2.5" className={BRAND} />
      <rect x="136" y="35" width="40" height="4" rx="2" className={LINE} />
      <rect x="136" y="44" width="30" height="4" rx="2" className={LINE} />
    </g>
    <path d="M156 58 v8" className={STROKE_BRAND} strokeWidth={2} strokeDasharray="2 3" />
  </Art>
);

/** Trash: a deleted item waits in the Trash, and comes back out. */
const trashArt = (
  <Art label="A deleted item kept in the Trash for a while">
    <g className={FLOAT} style={FLOAT_STYLE}>
      <rect x="114" y="10" width="52" height="38" rx="7" className={CARD} strokeWidth={1.5} />
      <rect x="123" y="19" width="22" height="5" rx="2.5" className={BRAND} />
      <rect x="123" y="30" width="34" height="4" rx="2" className={LINE} />
    </g>
    <path
      d="M140 52 v6 m-5 -2 l5 -6 5 6"
      className={STROKE_BRAND}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M110 66 H170"
      className="stroke-slate-400 dark:stroke-slate-500"
      strokeWidth={3}
      strokeLinecap="round"
    />
    <path
      d="M132 66 v-4 h16 v4"
      className="stroke-slate-400 dark:stroke-slate-500"
      strokeWidth={2.5}
      strokeLinejoin="round"
    />
    <path d="M116 70 l5 38 h38 l5 -38 z" className={CARD} strokeWidth={1.8} />
    {[130, 140, 150].map((x) => (
      <path
        key={x}
        d={`M${x} 78 v22`}
        className="stroke-slate-200 dark:stroke-slate-600"
        strokeWidth={2}
        strokeLinecap="round"
      />
    ))}
    <rect x="196" y="74" width="52" height="22" rx="11" className={SOFT} />
    <rect x="208" y="83" width="28" height="4" rx="2" className={BRAND} />
  </Art>
);

/** Walkthroughs Stored: recordings kept, side by side. */
const walkthroughsStoredArt = (
  <Art label="Recorded walkthroughs you keep">
    {[34, 108, 182].map((x, i) => (
      <g key={x} className={i === 1 ? FLOAT : undefined} style={i === 1 ? FLOAT_STYLE : undefined}>
        <rect x={x} y="30" width="64" height="48" rx="8" className={CARD} strokeWidth={1.5} />
        <circle cx={x + 32} cy="54" r="12" className={i === 1 ? BRAND : SOFT} />
        <path d={`M${x + 28} 48 l10 6 -10 6 z`} className={i === 1 ? 'fill-white' : BRAND} />
        <rect x={x} y="86" width="40" height="4" rx="2" className={LINE} />
      </g>
    ))}
  </Art>
);

/** Call Minutes: people in a call, the minutes ticking. */
const callMinutesArt = (
  <Art label="People in a call, each minute counted">
    {[48, 120].map((x, i) => (
      <g key={x}>
        <rect
          x={x}
          y="24"
          width="64"
          height="56"
          rx="10"
          className={i ? SOFT : CARD}
          strokeWidth={1.5}
        />
        <circle cx={x + 32} cy="46" r="11" className={i ? BRAND : 'fill-amber-300'} />
        <path d={`M${x + 14} 76 a18 14 0 0 1 36 0`} className={i ? BRAND : 'fill-amber-300'} />
      </g>
    ))}
    <g className={FLOAT} style={FLOAT_STYLE}>
      <rect x="196" y="40" width="58" height="26" rx="13" className={CARD} strokeWidth={1.5} />
      <circle
        cx="212"
        cy="53"
        r="7"
        className="stroke-brand-500 dark:stroke-brand-400"
        strokeWidth={2}
      />
      <path d="M212 49 v4 l3 2" className={STROKE_BRAND} strokeWidth={1.6} strokeLinecap="round" />
      <rect x="224" y="51" width="22" height="4" rx="2" className={BRAND} />
    </g>
  </Art>
);

/** AI Knowledge History: what agents read and asked, kept for a while. */
const aiKnowledgeHistoryArt = (
  <Art label="What AI agents read and asked, kept over time">
    {[30, 56, 82].map((y, i) => (
      <g key={y}>
        <rect x="30" y={y - 10} width="84" height="20" rx="6" className={CARD} strokeWidth={1.3} />
        <rect x="40" y={y - 2} width={i === 1 ? 40 : 56} height="4" rx="2" className={LINE} />
      </g>
    ))}
    <path
      d="M122 56 H152"
      className={STROKE_SOFT}
      strokeWidth={2}
      strokeDasharray="3 5"
      strokeLinecap="round"
    />
    <g className={FLOAT} style={FLOAT_STYLE}>
      <circle cx="186" cy="56" r="26" className={SOFT} />
      <Sparkle cx={186} cy={56} r={15} />
    </g>
    <path
      d="M226 92 a40 40 0 1 0 -6 -60"
      className={STROKE_SOFT}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <path
      d="M214 30 l7 2 -1 7"
      className={STROKE_SOFT}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Art>
);

const LIMIT_ART: Record<LimitKey, ReactNode> = {
  automationRunsPerMonth: runsArt,
  automationRules: rulesArt,
  emailToBoardPerMonth: emailToBoardArt,
  formResponsesPerMonth: formResponsesArt,
  publicRoadmaps: publicRoadmapsArt,
  publicKnowledgebases: publicKnowledgebasesArt,
  aiCreditsPerMonth: aiCreditsArt,
  ownAiKey: ownAiKeyArt,
  imageStorageBytes: imageStorageArt,
  imageMaxBytes: imageMaxArt,
  historyDays: historyArt,
  trashDays: trashArt,
  walkthroughMaxMs: walkthroughsArt,
  walkthroughsStored: walkthroughsStoredArt,
  callMinutesPerMonth: callMinutesArt,
  aiKnowledgeHistoryDays: aiKnowledgeHistoryArt,
};

/** The drawing for a limit's info card. */
export function limitArt(key: LimitKey): ReactNode {
  return LIMIT_ART[key];
}
