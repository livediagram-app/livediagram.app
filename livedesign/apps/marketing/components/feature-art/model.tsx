// Feature art for 3D model pages (docs/specs/019-marketing/marketing-site.md, docs/specs/032-model/model-pages.md and
// model-ai.md): the parts palette over a printer's plate, a hole grouped into a solid and cutting it, Ask AI changing
// the model, a model and a drawing imported, the print estimate with each colour's filament, and the 3MF export. Each
// is a small mock of the real surface on ./page-kit, so it reads in light and in dark. A model's parts keep their
// filament colours in both appearances, as the editor keeps a part's colour.

import { Frame } from '@liveworkspace/marketing-site/components/feature-art/shared';
import { at, Panel } from '@liveworkspace/marketing-site/components/feature-art/page-kit';
import {
  Box,
  Cylinder,
  GREEN,
  isoKit,
  Label,
  ORANGE,
  Plate,
  Primary,
  ROW,
  ROW_LIT,
  SKY,
  VIOLET,
} from './model-parts';

/** Parts: the 3D tools' categories, Objects open on its parts, and a lidded box landing on the plate. */
export function ModelPartsArt() {
  const kit = isoKit(76, 56, 0.42);
  const categories = ['Basic', 'Text', 'Symbols', 'Holes', 'Fixings', 'Objects'];
  const objects = ['Open Box', 'Lidded Box', 'Divided Tray', 'Parts Bin', 'Plant Pot', 'Soap Dish'];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Plate kit={kit} half={70} />
        <Box kit={kit} from={[-52, 8, 0]} to={[-12, 48, 26]} faces={SKY} />
        <Cylinder kit={kit} cx={36} cy={36} r={16} h={30} faces={GREEN} />
        {/* The lidded box from Objects, landing on the plate. */}
        <g className="fa-e-pop" style={at(0.9)}>
          <Box kit={kit} from={[0, -50, 0]} to={[44, -14, 18]} faces={ORANGE} />
          <Box kit={kit} from={[-2, -52, 18]} to={[46, -12, 24]} faces={VIOLET} />
        </g>
        <Panel x={160} y={8} w={122} h={80}>
          {categories.map((c, i) => {
            const lit = c === 'Objects';
            return (
              <g key={c}>
                <rect
                  className={lit ? ROW_LIT : ROW}
                  x="165"
                  y={13 + i * 12.2}
                  width="36"
                  height="10"
                  rx="2"
                  fill={lit ? '#fff1f2' : '#f8fafc'}
                  stroke={lit ? '#fda4af' : '#e2e8f0'}
                  strokeWidth="0.5"
                />
                <Label x={169} y={19.6 + i * 12.2} soft={!lit} weight={lit ? 700 : 600}>
                  {c}
                </Label>
              </g>
            );
          })}
          {objects.map((o, i) => {
            const tx = 206 + (i % 2) * 38;
            const ty = 13 + Math.floor(i / 2) * 25;
            const lit = o === 'Lidded Box';
            return (
              <g key={o} className="fa-e-in" style={at(0.1 + i * 0.08)}>
                <rect
                  className={lit ? ROW_LIT : ROW}
                  x={tx}
                  y={ty}
                  width="35"
                  height="22"
                  rx="2.4"
                  fill={lit ? '#fff1f2' : '#f8fafc'}
                  stroke={lit ? '#fda4af' : '#e2e8f0'}
                  strokeWidth="0.5"
                />
                <path
                  className="stroke-slate-500 dark:stroke-slate-400"
                  transform={`translate(${tx + 13} ${ty + 2.5}) scale(0.38)`}
                  d="M4 9 12 5l8 4v8l-8 4-8-4ZM4 9l8 4 8-4M12 13v8"
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <Label x={tx + 17.5} y={ty + 18.5} size={3.8} soft={!lit} anchor="middle">
                  {o}
                </Label>
              </g>
            );
          })}
        </Panel>
      </svg>
    </Frame>
  );
}

/** Holes: a screw hole stands in a block, striped; grouped, it cuts the block through. */
export function ModelHolesArt() {
  const kit = isoKit(96, 58, 0.5);
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Plate kit={kit} half={62} />
        <Box kit={kit} from={[-40, -30, 0]} to={[40, 30, 24]} faces={ORANGE} />
        {/* Before: the hole part, dark and striped, standing up through the block. */}
        <g className="fa-c-before">
          <Cylinder
            kit={kit}
            cx={0}
            cy={0}
            r={12}
            h={44}
            faces={{ top: '#475569', left: '#334155', right: '#334155', line: '#0f172a' }}
          />
          <polygon
            points={kit.ring(0, 0, 44, 12)}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="0.5"
            strokeDasharray="1.6 1.2"
          />
        </g>
        {/* After: grouped, the hole is cut through the block. */}
        <g className="fa-c-after">
          <polygon
            points={kit.ring(0, 0, 24, 12)}
            fill="#7c2d12"
            stroke="#9a3412"
            strokeWidth="0.5"
          />
          <polygon points={kit.ring(2, -2, 24, 9)} fill="#431407" />
        </g>
        {/* Group, on the bar over the selection: the hole and the block become one. */}
        <g className="fa-c-before">
          <Primary x={74} y={6} w={44} label="Group ⌘G" />
        </g>
        <Panel x={176} y={8} w={106} h={80} title="Holes">
          {[
            { group: 'Shapes', items: ['Round Hole', 'Slot'] },
            { group: 'Screws and Nuts', items: ['M3 Countersunk', 'Nut Trap'] },
            { group: 'Pockets', items: ['Magnet Pocket', 'Keyhole'] },
          ].map(({ group, items }, g) => (
            <g key={group}>
              <Label x={182} y={24 + g * 21} soft size={3.8}>
                {group}
              </Label>
              {items.map((item, i) => {
                const lit = item === 'M3 Countersunk';
                return (
                  <g key={item}>
                    <rect
                      className={lit ? ROW_LIT : ROW}
                      x={182 + i * 48}
                      y={26.5 + g * 21}
                      width="45"
                      height="10"
                      rx="2"
                      fill={lit ? '#fff1f2' : '#f8fafc'}
                      stroke={lit ? '#fda4af' : '#e2e8f0'}
                      strokeWidth="0.5"
                    />
                    <circle
                      className="stroke-slate-500 dark:stroke-slate-400"
                      cx={187.5 + i * 48}
                      cy={31.5 + g * 21}
                      r="2.4"
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="0.6"
                      strokeDasharray="1.2 0.9"
                    />
                    <Label x={192 + i * 48} y={33 + g * 21} size={3.8} weight={600}>
                      {item}
                    </Label>
                  </g>
                );
              })}
            </g>
          ))}
        </Panel>
      </svg>
    </Frame>
  );
}

/** Ask AI: asked for a hook on the back, it adds one; Changes lists it, and Undo takes it back. */
export function ModelAskAiArt() {
  const kit = isoKit(74, 60, 0.46);
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Plate kit={kit} half={64} />
        <Box kit={kit} from={[-30, -20, 0]} to={[30, 20, 8]} faces={SKY} />
        {/* The hook Ask AI adds, on the back. */}
        <g className="fa-e-pop" style={at(1.4)}>
          <Box kit={kit} from={[-30, 20, 0]} to={[-24, 34, 40]} faces={GREEN} />
          <Box kit={kit} from={[-24, 20, 0]} to={[2, 34, 6]} faces={GREEN} />
          <Box kit={kit} from={[-4, 20, 6]} to={[2, 34, 16]} faces={GREEN} />
        </g>
        <Panel x={150} y={6} w={136} h={84} title="Ask AI">
          {/* Your request, in your bubble. */}
          <g className="fa-e-in" style={at(0.2)}>
            <rect
              className="fill-brand-50 dark:fill-brand-500/15"
              x="196"
              y="15"
              width="84"
              height="11"
              rx="3"
              fill="#fff1f2"
            />
            <Label x={200} y={22.2} size={4.2} weight={600}>
              Add a hook to the back
            </Label>
          </g>
          <g className="fa-e-in" style={at(0.9)}>
            <Label x={156} y={36} soft size={4.2}>
              Done: a Wall Hook on the back, 40 mm tall.
            </Label>
            <Label x={156} y={47} size={4}>
              Changes
            </Label>
            <rect
              className={ROW}
              x="156"
              y="50"
              width="124"
              height="11"
              rx="2.4"
              fill="#f8fafc"
              stroke="#e2e8f0"
              strokeWidth="0.5"
            />
            <text x="160" y="57.2" fontSize="4.6" fontWeight="700" fill="#059669">
              +
            </text>
            <Label x={166} y={57.2} size={4.2} weight={600}>
              Added Wall Hook
            </Label>
            <g>
              <rect
                className="fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-600"
                x="156"
                y="65"
                width="24"
                height="9"
                rx="2"
                fill="#ffffff"
                stroke="#e2e8f0"
                strokeWidth="0.5"
              />
              <Label x={168} y={71.1} anchor="middle" size={4.2}>
                Undo
              </Label>
            </g>
          </g>
          <rect
            className="fill-slate-50 stroke-slate-200 dark:fill-slate-800 dark:stroke-slate-700"
            x="156"
            y="78"
            width="124"
            height="8"
            rx="2"
            fill="#f8fafc"
            stroke="#e2e8f0"
            strokeWidth="0.5"
          />
          <Label x={160} y={83.4} soft size={3.8}>
            Make it 20% bigger
          </Label>
        </Panel>
      </svg>
    </Frame>
  );
}

/** Import: an STL comes in at its own size, and an SVG drawing is raised into a part. */
export function ModelImportArt() {
  const kit = isoKit(150, 58, 0.5);
  // A star drawn flat, raised 5 mm.
  const star = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const r = i % 2 ? 9 : 20;
    return [Math.cos(a) * r - 26, -Math.sin(a) * r + 6] as const;
  });
  const starAt = (z: number) => kit.pts(star.map(([x, y]) => [x, y, z] as const));
  const file = (x: number, y: number, ext: string, name: string, tone: string, d: number) => (
    <g className="fa-e-in" style={at(d)}>
      <path
        className="fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600"
        d={`M${x} ${y}h16l6 6v22h-22z`}
        fill="#ffffff"
        stroke="#cbd5e1"
        strokeWidth="0.6"
      />
      <rect x={x + 2} y={y + 15} width="18" height="7" rx="1.4" fill={tone} />
      <text
        x={x + 11}
        y={y + 20.3}
        textAnchor="middle"
        fontSize="4.2"
        fontWeight="800"
        fill="#ffffff"
      >
        {ext}
      </text>
      <Label x={x + 11} y={y + 34} soft size={3.8} anchor="middle">
        {name}
      </Label>
    </g>
  );
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        {file(26, 14, 'STL', 'bracket.stl', '#0ea5e9', 0)}
        {file(26, 54, 'SVG', 'star.svg', '#f59e0b', 0.5)}
        <path
          className="stroke-slate-400 dark:stroke-slate-500"
          d="M58 34h24M76 30l6 4-6 4M58 66h24M76 62l6 4-6 4"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="0.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Plate kit={kit} half={66} />
        {/* The drawing, raised 5 mm into a part. */}
        <g className="fa-e-rise" style={at(1.2)}>
          <polygon points={starAt(0)} fill="#b45309" stroke="#92400e" strokeWidth="0.4" />
          {[1, 2, 3, 4].map((z) => (
            <polygon key={z} points={starAt(z)} fill="#d97706" />
          ))}
          <polygon points={starAt(5)} fill="#fcd34d" stroke="#b45309" strokeWidth="0.4" />
        </g>
        {/* The model, at its own size: an L bracket. */}
        <g className="fa-e-pop" style={at(0.6)}>
          <Box kit={kit} from={[10, -10, 0]} to={[46, 22, 6]} faces={SKY} />
          <Box kit={kit} from={[10, -10, 6]} to={[16, 22, 32]} faces={SKY} />
        </g>
        <g transform="translate(234 20)">
          {['STL', '3MF', 'OBJ', 'SVG', 'PNG', 'JPEG', 'WebP'].map((ext, i) => (
            <g key={ext}>
              <rect
                className={ROW}
                x={(i % 2) * 26}
                y={Math.floor(i / 2) * 14}
                width="23"
                height="10"
                rx="2"
                fill="#f8fafc"
                stroke="#e2e8f0"
                strokeWidth="0.5"
              />
              <Label
                x={(i % 2) * 26 + 11.5}
                y={Math.floor(i / 2) * 14 + 6.6}
                size={4}
                anchor="middle"
              >
                {ext}
              </Label>
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}

/** Estimate: the stopwatch's panel, the time, each colour's filament and cost, and Optimise Model at its foot. */
export function ModelEstimateArt() {
  const kit = isoKit(64, 56, 0.44);
  const colours = [
    { name: 'Orange', grams: 31, cost: '£0.62', tone: ORANGE.left },
    { name: 'Green', grams: 14, cost: '£0.28', tone: GREEN.left },
    { name: 'Blue', grams: 9, cost: '£0.18', tone: SKY.left },
  ];
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Plate kit={kit} half={66} />
        <Box kit={kit} from={[-46, 4, 0]} to={[-6, 44, 28]} faces={ORANGE} />
        <Cylinder kit={kit} cx={28} cy={30} r={14} h={22} faces={GREEN} />
        <Box kit={kit} from={[0, -50, 0]} to={[48, -20, 6]} faces={SKY} />
        <Panel x={140} y={6} w={146} h={84} title="Print estimate">
          <text
            x="146"
            y="27"
            fontSize="10"
            fontWeight="800"
            className="fill-slate-900 dark:fill-white"
            fill="#0f172a"
          >
            1h 9m
          </text>
          <Label x={280} y={26} soft size={4.2} anchor="end">
            54 g · £1.08
          </Label>
          {colours.map((c, i) => {
            const y = 34 + i * 11;
            return (
              <g key={c.name}>
                <rect x="146" y={y} width="7" height="7" rx="1.6" fill={c.tone} />
                <Label x={157} y={y + 5.3} size={4.2} weight={600}>
                  {c.name}
                </Label>
                <rect
                  className="fill-slate-100 dark:fill-slate-800"
                  x="184"
                  y={y + 1.5}
                  width="60"
                  height="4"
                  rx="2"
                  fill="#f1f5f9"
                />
                <rect
                  className="fa-e-in"
                  style={at(0.3 + i * 0.2)}
                  x="184"
                  y={y + 1.5}
                  width={(c.grams / 31) * 60}
                  height="4"
                  rx="2"
                  fill={c.tone}
                />
                <Label x={280} y={y + 5.3} size={4.2} anchor="end">
                  {c.cost}
                </Label>
              </g>
            );
          })}
          <Label x={146} y={74} soft size={3.8}>
            PLA Basic · 15% infill
          </Label>
          <Primary x={220} y={68} w={60} label="Optimise Model" />
        </Panel>
      </svg>
    </Frame>
  );
}

/** Export: 3D Print's Format, 3MF chosen, its objects in their colours, and the file it downloads. */
export function ModelExportArt() {
  const kit = isoKit(222, 48, 0.42);
  return (
    <Frame canvas>
      <svg viewBox="0 0 300 96" className="absolute inset-0 h-full w-full">
        <Panel x={18} y={8} w={128} h={80} title="3D Print">
          <Label x={24} y={25} soft size={4}>
            Format
          </Label>
          <rect
            className="fill-slate-100 dark:fill-slate-800"
            x="24"
            y="28"
            width="116"
            height="12"
            rx="2.6"
            fill="#f1f5f9"
          />
          <rect
            className="fill-white stroke-slate-200 dark:fill-slate-700 dark:stroke-slate-600"
            x="25"
            y="29"
            width="57"
            height="10"
            rx="2.2"
            fill="#ffffff"
            stroke="#e2e8f0"
            strokeWidth="0.5"
          />
          <Label x={53.5} y={35.6} anchor="middle" size={4.4}>
            3MF
          </Label>
          <Label x={111} y={35.6} soft anchor="middle" size={4.4}>
            STL
          </Label>
          <Label x={24} y={50} soft size={3.8}>
            Each group its own object, in its colours
          </Label>
          <g>
            {[ORANGE.left, GREEN.left, SKY.left, '#f8fafc'].map((tone, i) => (
              <circle
                key={tone}
                cx={28 + i * 9}
                cy={58}
                r="3.2"
                fill={tone}
                stroke="#cbd5e1"
                strokeWidth="0.5"
              />
            ))}
          </g>
          <Label x={24} y={72} soft size={3.8}>
            Bloom brand - Page 1.3mf
          </Label>
          <Primary x={98} y={75} w={42} label="Export" />
        </Panel>
        {/* What the slicer opens: the objects on its plate, each colour matched to a filament. */}
        <g className="fa-e-in" style={at(0.6)}>
          <Plate kit={kit} half={70} />
          <Box kit={kit} from={[-50, 10, 0]} to={[-10, 50, 24]} faces={ORANGE} />
          <Cylinder kit={kit} cx={32} cy={30} r={14} h={20} faces={GREEN} />
          <Box kit={kit} from={[0, -52, 0]} to={[50, -22, 6]} faces={SKY} />
        </g>
        <g className="fa-e-in" style={at(1.2)}>
          {[ORANGE.left, GREEN.left, SKY.left].map((tone, i) => (
            <g key={tone} transform={`translate(${190 + i * 22} 84)`}>
              <rect width="18" height="8" rx="2" fill={tone} />
              <text
                x="9"
                y="5.8"
                textAnchor="middle"
                fontSize="4.4"
                fontWeight="800"
                fill="#ffffff"
              >
                {i + 1}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </Frame>
  );
}
