// Feature illustrations for running a Space's floors and its meetings: the Directory and a tab's Attendance, each the
// editor's own panel with its labels and layout. The Meetings page's call cards that show the Space itself are real
// captures (./captures). The motion is the shared card keyframes (app/feature-art/canvas.css), which settle under
// reduced motion.

import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at } from './card-delay';

/** Floors, lifts and a directory: the Directory listing every room on every floor, with who is in each. */
export function DirectoryArt() {
  const rooms = [
    { floor: 'Ground', room: 'Reception', who: ['#0ea5e9'] },
    { floor: 'Ground', room: 'Meeting Room', who: ['#ec4899', '#10b981', '#f59e0b'] },
    { floor: 'First', room: 'Focus Room', who: [] as string[] },
    { floor: 'First', room: 'Kitchen', who: ['#8b5cf6'] },
  ];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect
          x={14}
          y={6}
          width={272}
          height={84}
          rx={6}
          className="fill-white stroke-slate-200 dark:fill-slate-800 dark:stroke-slate-700"
        />
        <text
          x={24}
          y={19}
          fontSize={7}
          fontWeight={700}
          className="fill-slate-700 dark:fill-slate-200"
        >
          Directory
        </text>
        <text
          x={276}
          y={19}
          fontSize={5.6}
          textAnchor="end"
          className="fill-slate-400 dark:fill-slate-500"
        >
          4 rooms on 2 floors
        </text>
        {rooms.map((r, i) => {
          const y = 27 + i * 15;
          return (
            <g key={r.room} className="fa-a-pop" style={at(0.2 + i * 0.15)}>
              <text x={24} y={y + 8} fontSize={5.6} className="fill-slate-400 dark:fill-slate-500">
                {r.floor}
              </text>
              <text
                x={64}
                y={y + 8}
                fontSize={6.4}
                fontWeight={600}
                className="fill-slate-700 dark:fill-slate-200"
              >
                {r.room}
              </text>
              {r.who.map((c, j) => (
                <circle
                  key={c}
                  cx={160 + j * 9}
                  cy={y + 6}
                  r={4}
                  fill={c}
                  className="stroke-white dark:stroke-slate-800"
                  strokeWidth={1.2}
                />
              ))}
              {r.who.length === 0 ? (
                <text
                  x={156}
                  y={y + 8}
                  fontSize={5.6}
                  className="fill-slate-400 dark:fill-slate-500"
                >
                  Empty
                </text>
              ) : null}
              <rect
                x={222}
                y={y}
                width={54}
                height={11}
                rx={5.5}
                className={i === 1 ? 'fill-emerald-600' : 'fill-slate-100 dark:fill-slate-700'}
              />
              <text
                x={249}
                y={y + 7.6}
                fontSize={5.8}
                fontWeight={600}
                textAnchor="middle"
                className={i === 1 ? 'fill-white' : 'fill-slate-600 dark:fill-slate-200'}
              >
                Walk There
              </text>
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

/** Who came, and for how long: a tab's Attendance, today's visits with who joined, who left and how long they stayed. */
export function AttendanceArt() {
  const rows = [
    { name: 'Priya', colour: '#ec4899', when: 'Joined 09:58 · Here Now', stay: '32 min' },
    { name: 'Sam', colour: '#0ea5e9', when: 'Joined 10:00 · Left 10:15', stay: '15 min' },
    { name: 'Guest', colour: '#94a3b8', when: 'Joined 10:02 · Left 10:14', stay: '12 min' },
    { name: 'Leo', colour: '#f59e0b', when: 'Joined 10:01 · Left 10:13', stay: '12 min' },
  ];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <rect
          x={14}
          y={6}
          width={272}
          height={84}
          rx={6}
          className="fill-white stroke-slate-200 dark:fill-slate-800 dark:stroke-slate-700"
        />
        <text
          x={24}
          y={19}
          fontSize={7}
          fontWeight={700}
          className="fill-slate-700 dark:fill-slate-200"
        >
          Attendance · Stand-up
        </text>
        <text
          x={276}
          y={19}
          fontSize={5.6}
          textAnchor="end"
          className="fill-slate-400 dark:fill-slate-500"
        >
          Today
        </text>
        {rows.map((r, i) => {
          const y = 27 + i * 15;
          return (
            <g key={r.name} className="fa-a-pop" style={at(0.2 + i * 0.15)}>
              <circle cx={29} cy={y + 5.5} r={5} fill={r.colour} />
              <text
                x={29}
                y={y + 7.6}
                fontSize={5}
                fontWeight={700}
                textAnchor="middle"
                fill="#fff"
              >
                {r.name[0]}
              </text>
              <text
                x={40}
                y={y + 7.8}
                fontSize={6.4}
                fontWeight={600}
                className="fill-slate-700 dark:fill-slate-200"
              >
                {r.name}
              </text>
              <text
                x={80}
                y={y + 7.8}
                fontSize={5.8}
                className="fill-slate-400 dark:fill-slate-500"
              >
                {r.when}
              </text>
              <text
                x={276}
                y={y + 7.8}
                fontSize={6}
                fontWeight={600}
                textAnchor="end"
                className="fill-slate-600 dark:fill-slate-300"
              >
                {r.stay}
              </text>
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}
