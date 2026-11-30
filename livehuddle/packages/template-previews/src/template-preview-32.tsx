import type { ReactElement } from 'react';
import type { TemplateKind } from '@livehuddle/templates';
import { FURNITURE, Room, WALL } from './template-preview-23';
import {
  Arrival,
  GRASS,
  PATH,
  POD,
  RUG,
  STAGE_FRONT,
  STAGE_TOP,
  TARMAC,
  Tree,
  WOOD,
} from './template-preview-24';
import { CarPark, site, type Site } from './template-preview-25';

// Group 32: the seven Spaces the immersive pass added (docs/specs/012-collaboration/new-space-templates.md): the
// Sprint Studio, the Onboarding Centre, the Networking Mixer, the Celebration Hall, the Riverside Town, the Mountain
// Lodge and the Career Fair, and the Hospital after them. Each is its template's own plan, read off its builder once and kept here as plain
// numbers (no builder in the picker's bundle), in the template's canvas px scaled onto the 80 x 50 tile (`site`):
// the lawn, the water, roads and rails, the rooms with their doorways, then the pieces. Each hover story: a character
// walks onto the Avatar Pad.

// What each mark is: g grass, w water (a river, a pond, a fountain), r road, p garden path, t train line, b bridge,
// R a room (its door's side last), s stage, u rug, f a desk or table, k a counter, bar or shelf, o a sofa or nook,
// d a bed, q a pod or cabinet, m a games table, n a board or screen on a wall, x a bus stop or food truck, c a car
// park, h a fire, e a bench or hammock, z a seat, T a tree, B balloons, G a garden bed, A the Avatar Pad.
type Mark = readonly [code: string, x: number, y: number, w: number, h: number, door?: string];
type Plan = readonly [width: number, height: number, marks: readonly Mark[]];

/**
 * A plan from its compact form: `"width height;code x y w h[ door];..."`, read once per kind. Strings rather than
 * array literals keep the picker's bundle small (about 1 KB a plan).
 */
const parsed = new Map<string, Plan>();
export function planOf(text: string): Plan {
  const hit = parsed.get(text);
  if (hit) return hit;
  const [head = '', ...rest] = text.split(';');
  const [width = 1, height = 1] = head.split(' ').map(Number);
  const marks = rest.map((m): Mark => {
    const [code = '', x = '0', y = '0', w = '0', h = '0', door] = m.split(' ');
    return [code, +x, +y, +w, +h, door];
  });
  const plan: Plan = [width, height, marks];
  parsed.set(text, plan);
  return plan;
}

const WATER = 'rgb(125 211 252)';
const RAIL = 'rgb(120 113 108)';
const BOARD = 'rgb(241 245 249)';
const FIRE = 'rgb(249 115 22)';
const SOFA = 'rgb(129 140 248)';
const BED = 'rgb(254 205 211)';
const GAME = 'rgb(52 211 153)';
const TRUCK = 'rgb(251 191 36)';
const BALLOON = 'rgb(244 114 182)';
const BED_SOIL = 'rgb(146 98 60)';
const SIDE = { t: 'top', b: 'bottom', l: 'left', r: 'right' } as const;

const FILLS: Record<string, string> = {
  g: GRASS,
  w: WATER,
  r: TARMAC,
  p: PATH,
  b: WOOD,
  u: RUG,
  f: FURNITURE,
  k: WOOD,
  o: SOFA,
  d: BED,
  q: POD,
  m: GAME,
  n: BOARD,
  x: TRUCK,
  h: FIRE,
  e: WOOD,
  G: BED_SOIL,
};

function MarkOf({ s, m: [c, x, y, w, h, door] }: { s: Site; m: Mark }): ReactElement | null {
  const key = `${c}-${x}-${y}`;
  if (c === 'R')
    return (
      <Room
        key={key}
        x={s.X(x)}
        y={s.Y(y)}
        w={s.L(w)}
        h={s.L(h)}
        door={SIDE[(door ?? 'b') as keyof typeof SIDE]}
      />
    );
  if (c === 'T')
    return <Tree key={key} x={s.X(x + w / 2)} y={s.Y(y + h / 2)} r={Math.max(1, s.L(w / 2))} />;
  if (c === 'z')
    return <rect key={key} x={s.X(x)} y={s.Y(y)} width="1.2" height="1.2" rx="0.3" fill={WALL} />;
  if (c === 'B')
    return <circle key={key} cx={s.X(x + w / 2)} cy={s.Y(y + h / 3)} r="0.8" fill={BALLOON} />;
  if (c === 'c') return <CarPark key={key} s={s} at={[x, y, w, h]} />;
  if (c === 't')
    return (
      <g key={key}>
        <rect x={s.X(x)} y={s.Y(y)} width={s.L(w)} height={s.L(h)} fill={RAIL} />
        <rect x={s.X(x)} y={s.Y(y + h / 2) - 0.2} width={s.L(w)} height="0.4" fill={BOARD} />
      </g>
    );
  if (c === 's')
    return (
      <g key={key}>
        <rect x={s.X(x)} y={s.Y(y)} width={s.L(w)} height={s.L(h)} rx="0.6" fill={STAGE_TOP} />
        <rect
          x={s.X(x)}
          y={s.Y(y + h) - 0.9}
          width={s.L(w)}
          height="0.9"
          rx="0.3"
          fill={STAGE_FRONT}
        />
      </g>
    );
  const fill = FILLS[c];
  if (!fill) return null;
  return (
    <rect
      key={key}
      x={s.X(x)}
      y={s.Y(y)}
      width={Math.max(0.6, s.L(w))}
      height={Math.max(0.6, s.L(h))}
      rx={c === 'g' ? 1.5 : c === 'w' && w < 600 && h < 600 ? s.L(Math.min(w, h) / 2) : 0.4}
      fill={fill}
    />
  );
}

/** A template's plan drawn on the 80 x 50 tile, its Avatar Pad's arrival the hover story. */
export function plan([width, height, marks]: Plan): ReactElement {
  const s = site(width, height);
  const pad = marks.find((m) => m[0] === 'A');
  return (
    <svg width="80" height="50" viewBox="0 0 80 50" aria-hidden>
      {marks.map((m) =>
        m[0] === 'A' ? null : <MarkOf key={`${m[0]}-${m[1]}-${m[2]}`} s={s} m={m} />,
      )}
      {pad && <Arrival x={s.X(pad[1] + pad[3] / 2)} y={s.Y(pad[2] + pad[4] / 2) - 2} />}
    </svg>
  );
}

const PLANS: Partial<Record<TemplateKind, string>> = {
  'sprint-studio':
    '2400 1995;R 55 653 2340 800 b;R 55 49 720 640 b;R 765 49 1000 640 b;R 1755 49 640 640 b;R 55 1417 780 480 t;R 825 1417 700 480 t;u 1375 933 160 160;A 691 1213 128 80;f 385 883 120 112;f 505 883 120 112;f 385 995 120 112;f 505 995 120 112;f 885 883 120 112;f 1005 883 120 112;f 885 995 120 112;f 1005 995 120 112;f 115 853 104 112;f 115 1073 104 112;k 70 1195 52 196;n 1295 657 320 200;n 215 53 200 132;f 199 289 232 168;z 219 197 76 84;z 335 197 76 84;z 219 465 76 84;z 335 465 76 84;z 107 331 76 84;z 447 331 76 84;f 985 349 560 168;z 1040 257 76 84;z 1227 257 76 84;z 1414 257 76 84;z 1040 525 76 84;z 1227 525 76 84;z 1414 525 76 84;n 1025 53 320 200;q 1767 85 176 144;q 1957 85 176 144;q 2241 291 144 176;f 1905 379 120 112;k 1770 371 52 196;k 155 1843 112 88;z 127 1635 76 84;z 227 1635 76 84;m 1113 1581 184 112;m 949 1745 152 104',
  'onboarding-centre':
    '2370 2175;g 0 1095 2370 1080;p 369 1131 112 836;p 1099 1655 112 200;p 481 1855 1419 112;R 75 611 2220 520 b;R 75 27 700 620 b;R 765 27 780 620 b;R 1535 27 760 620 b;R 1525 1095 770 560 t;R 775 1095 760 560 b;u 535 711 200 120;u 1175 861 320 88;u 1555 861 320 88;u 155 217 260 220;u 975 1295 360 200;A 431 921 128 80;G 1472 1742 176 80;e 1492 2045 136 64;T 1940 1671 120 160;T 190 1551 120 160;T 2090 1911 120 160;k 175 722 200 112;B 107 726 56 104;B 397 726 56 104;n 90 855 176 112;o 559 650 152 85;n 157 31 176 112;n 517 31 176 112;o 85 251 85 152;z 367 225 76 84;z 367 345 76 84;n 905 31 320 200;n 1330 211 200 132;f 1039 327 232 168;z 1059 235 76 84;z 1175 235 76 84;z 947 369 76 84;z 1287 369 76 84;f 1595 99 120 112;n 1607 31 96 60;f 1765 99 120 112;n 1777 31 96 60;f 1975 99 120 112;n 1987 31 96 60;f 2145 99 120 112;n 2157 31 96 60;k 2228 289 52 196;f 1754 1335 232 168;z 1774 1243 76 84;z 1890 1243 76 84;z 1774 1511 76 84;z 1890 1511 76 84;z 1662 1377 76 84;z 2002 1377 76 84;o 923 1319 85 152;o 1303 1319 85 152;m 1079 1483 152 104',
  'networking-mixer':
    '2227 1478;R 5 27 1500 1000 r;R 1495 27 700 520 l;R 1495 511 700 516 l;R 5 991 600 480 b;R 595 991 420 480 l;R 1005 991 1190 480 t;s 575 167 360 140;u 95 347 340 260;u 425 347 340 260;u 755 347 340 260;u 1085 347 340 260;u 95 657 340 260;u 425 657 340 260;u 755 657 340 260;u 1085 657 340 260;u 1725 741 240 200;A 701 597 128 80;n 659 31 192 120;B 507 192 56 104;B 947 192 56 104;f 149 393 232 168;f 479 393 232 168;f 809 393 232 168;f 1139 393 232 168;f 149 703 232 168;f 479 703 232 168;f 809 703 232 168;f 1139 703 232 168;k 1795 63 240 120;z 1803 185 44 64;z 1863 185 44 64;z 1923 185 44 64;z 1983 185 44 64;q 2171 271 56 112;o 2073 731 112 160;o 1769 909 152 85;k 1735 552 120 132;k 205 1112 200 112;m 1199 1219 152 104;m 1364 1219 152 104;m 1529 1219 152 104;m 1694 1219 152 104;m 1859 1219 152 104;m 2024 1219 152 104',
  'celebration-hall':
    '2500 1896;g 0 1236 2500 656;p 1269 1272 112 332;p 1889 1272 112 220;p 1381 1492 620 112;R 75 72 1500 1200 b;R 1565 72 860 700 l;R 1565 736 860 536 l;R 75 1236 560 460 t;R 625 1236 520 460 t;s 315 120 420 150;u 475 492 220 150;u 695 492 220 150;u 475 642 220 150;u 695 642 220 150;u 305 1505 200 120;A 731 862 128 80;h 1600 1701 80 72;e 1482 1672 56 164;e 1742 1672 56 164;e 1572 1832 136 64;T 2220 1608 120 160;T 1120 1638 120 160;q 489 24 72 112;n 975 76 320 200;B 107 197 56 104;B 107 977 56 104;B 737 217 56 104;B 1487 197 56 104;B 1487 597 56 104;B 1347 1097 56 104;B 407 797 56 104;B 947 797 56 104;k 1809 64 112 88;f 1715 312 560 168;f 1715 542 560 168;m 1739 1024 152 104;m 2061 965 168 104;q 2383 830 60 112;q 2383 1010 60 112;n 97 1240 176 112;n 444 1400 176 112;n 90 1440 176 112;o 329 1601 152 85;B 997 1521 56 104',
  'riverside-town':
    '3400 2906;g 0 0 3400 2906;t 0 0 3400 160;p 1064 160 112 800;p 2244 160 112 800;p 200 960 3100 112;p 1064 1072 112 168;p 2244 1072 112 168;p 1064 1440 112 60;p 2244 1440 112 60;p 1064 1636 112 468;p 2244 1636 112 468;p 664 2104 900 112;p 1836 2104 940 112;p 1644 2296 112 264;p 2700 640 112 320;p 1500 1960 400 400;w 0 1260 3400 160;b 1064 1240 112 200;b 2244 1240 112 200;r 200 1500 3000 136;r 200 2560 3000 136;r 200 1636 136 924;r 3064 1636 136 924;R 100 160 960 800 b;R 1300 360 560 600 b;R 400 1650 640 454 b;R 2420 1650 600 454 b;s 240 208 360 140;u 470 1980 500 120;A 1636 1850 128 80;T 340 1096 120 160;T 1640 1096 120 160;T 2840 1096 120 160;T 30 1436 120 160;w 2480 300 240 152;e 2532 488 136 64;f 2900 344 200 152;e 3104 620 152 80;T 3200 156 120 160;T 2800 116 120 160;T 3220 716 120 160;T 2890 706 120 160;T 2500 706 120 160;w 1632 2068 136 120;x 1354 1760 192 112;x 1854 1760 192 112;e 1492 1938 136 64;e 1772 1938 136 64;e 1492 2328 136 64;e 1772 2328 136 64;m 1220 2308 152 104;m 2028 2308 152 104;B 1262 1925 56 104;B 2082 1925 56 104;T 2150 2306 120 160;G 462 2317 176 80;G 752 2317 176 80;G 462 2437 176 80;G 752 2437 176 80;e 1012 2298 56 164;x 1172 2458 160 96;x 2372 2458 160 96;c 2600 2727 240 128;n 660 164 320 200;z 192 498 76 84;z 272 498 76 84;z 352 498 76 84;z 432 498 76 84;z 672 498 76 84;z 752 498 76 84;z 832 498 76 84;z 912 498 76 84;z 192 702 76 84;z 272 702 76 84;z 352 702 76 84;z 432 702 76 84;z 672 702 76 84;z 752 702 76 84;z 832 702 76 84;z 912 702 76 84;k 1350 401 120 132;k 1490 401 120 132;k 1710 401 120 132;f 1370 610 120 112;f 1494 610 120 112;o 1738 580 112 160;k 540 1686 240 120;z 578 1808 44 64;z 638 1808 44 64;z 698 1808 44 64;f 516 1992 140 101;z 432 2000 76 84;f 780 1992 140 101;z 928 2000 76 84;k 2600 1686 240 120;z 2638 1808 44 64;z 2698 1808 44 64;z 2758 1808 44 64;h 2435 1890 48 120;q 2388 1734 56 112',
  'mountain-lodge':
    '3200 3012;g 0 0 3200 3012;p 928 2640 64 92;p 1628 2640 64 92;p 2328 2640 64 92;p 444 720 112 1160;p 556 894 134 112;p 444 2080 112 732;p 556 2700 2404 112;w 0 1900 3200 160;b 444 1880 112 200;R 690 300 1000 820 l;R 300 300 400 420 b;R 1680 300 1000 760 l;R 690 1084 1000 700 t;R 700 2160 520 480 b;R 1400 2160 520 480 b;R 2100 2160 520 480 b;u 960 610 240 150;u 1180 610 240 150;u 950 2390 160 140;u 1650 2390 160 140;u 2350 2390 160 140;A 1446 700 128 80;w 2720 1300 240 152;h 2860 2397 80 72;e 2742 2368 56 164;e 3002 2368 56 164;e 2832 2308 136 64;e 2772 1498 136 64;T 40 56 120 160;T 1440 56 120 160;T 2790 56 120 160;T 3040 256 120 160;T 40 556 120 160;e 68 850 64 200;T 40 1056 120 160;T 140 1406 120 160;T 40 1636 120 160;T 3040 756 120 160;e 3068 1020 64 200;T 3040 1156 120 160;T 3040 1616 120 160;T 240 2828 120 160;T 1040 2828 120 160;T 1740 2828 120 160;T 2440 2828 120 160;T 2340 1456 120 160;h 1126 341 128 120;o 1014 658 152 85;o 1214 658 152 85;k 750 341 120 132;k 920 341 120 132;k 1623 802 52 196;m 1374 888 152 104;n 1770 304 320 200;n 2220 304 200 132;f 1840 630 560 168;z 1895 538 76 84;z 1895 806 76 84;z 2082 538 76 84;z 2082 806 76 84;z 2269 538 76 84;z 2269 806 76 84;f 950 1284 560 168;z 862 1326 76 84;z 1522 1326 76 84;f 950 1504 560 168;z 862 1546 76 84;z 1522 1546 76 84;k 800 1730 112 88;d 786 2196 168 184;h 1157 2400 48 120;o 988 2384 85 152;o 710 2450 112 160;d 1486 2196 168 184;h 1857 2400 48 120;o 1688 2384 85 152;o 1410 2450 112 160;d 2186 2196 168 184;h 2557 2400 48 120;o 2388 2384 85 152;o 2110 2450 112 160',
  'career-fair':
    '2950 1572;R 43 88 2210 1000 l;R 2243 88 640 520 r;R 2243 572 640 516 l;R 43 1052 560 520 t;R 593 1052 560 520 t;R 1143 1052 560 520 t;R 1693 1052 560 520 t;u 2363 897 200 120;u 2613 897 200 120;A 1929 568 128 80;q 105 124 176 144;B 285 223 56 104;q 435 124 176 144;B 615 223 56 104;q 765 124 176 144;B 945 223 56 104;q 1355 124 176 144;B 1535 223 56 104;q 1685 124 176 144;B 1865 223 56 104;q 75 934 176 144;B 255 873 56 104;q 510 934 176 144;B 450 873 56 104;q 1060 934 176 144;B 1000 873 56 104;q 1610 934 176 144;B 1550 873 56 104;q 2055 934 176 144;B 1995 873 56 104;n 988 92 320 200;k 2463 209 200 112;o 2387 993 152 85;o 2637 993 152 85;f 273 1252 232 168;z 293 1428 76 84;z 409 1428 76 84;n 58 1286 200 132;f 691 1252 232 168;z 711 1428 76 84;z 827 1428 76 84;n 938 1286 200 132;f 1373 1252 232 168;z 1393 1428 76 84;z 1509 1428 76 84;n 1158 1286 200 132;f 1791 1252 232 168;z 1811 1428 76 84;z 1927 1428 76 84;n 2038 1286 200 132',
  hospital:
    '2770 2123;g 0 1603 2770 520;p 1329 1603 112 520;R 75 1003 820 600 t;R 885 1003 1000 600 b;R 1875 1003 820 600 t;R 75 599 2620 440 b;R 75 75 560 560 b;R 625 75 560 560 b;R 1175 75 560 560 b;R 1725 75 560 560 b;R 2275 75 420 560 b;u 1946 1203 120 200;A 1321 1263 128 80;w 797 1751 136 120;e 657 1761 56 164;e 1017 1761 56 164;G 1777 1770 176 80;e 1797 1941 136 64;T 325 1659 120 160;T 2225 1659 120 160;T 2575 1759 120 160;T 75 1759 120 160;f 475 1243 120 112;n 487 1007 96 60;z 459 1355 76 84;z 539 1355 76 84;d 85 1207 184 112;k 828 1305 52 196;n 985 1007 192 120;z 967 1191 76 84;z 1043 1191 76 84;z 1119 1191 76 84;z 967 1395 76 84;z 1043 1395 76 84;z 1119 1395 76 84;q 1159 1495 112 104;k 1545 1344 200 112;k 1585 1039 240 120;z 1593 1161 44 64;z 1637 1161 44 64;z 1681 1161 44 64;z 1725 1161 44 64;q 1860 1459 60 128;k 2331 995 112 88;k 2443 995 112 88;k 2555 995 112 88;o 1885 1227 85 152;f 2255 1303 232 168;n 2504 1359 176 128;q 2457 1567 136 132;k 1155 720 200 112;n 1207 603 96 60;n 1337 603 176 128;d 159 111 112 184;z 279 225 76 84;d 709 111 112 184;z 829 225 76 84;d 1259 111 112 184;z 1379 225 76 84;d 1809 111 112 184;z 1929 225 76 84',
};

export function templatePreviewGroup32(kind: TemplateKind): ReactElement | null {
  const p = PLANS[kind];
  return p ? plan(planOf(p)) : null;
}
