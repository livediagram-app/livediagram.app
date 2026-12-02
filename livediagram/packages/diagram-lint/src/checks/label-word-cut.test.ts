import { describe, expect, it } from 'vitest';
import type { BoxedElement } from '@livediagram/document';
import { box, lint, of, tabOf } from '../fixtures/build';

const boxed = (...args: Parameters<typeof box>) => box(...args) as BoxedElement;

// docs/specs/024-agents/diagram-lint.md `label-overflow`: a word or heading the render breaks though the lines fit.
describe('label-overflow: a word or heading wider than its box', () => {
  it('fires on a box narrower than its longest word beside an icon (run 13, "CloudFron" / "t")', () => {
    const cf = boxed('cf', 0, 0, {
      width: 160,
      height: 80,
      label: 'CloudFront',
      iconId: 'aws-cloudfront',
      textSize: 'md',
    });
    const [f] = of(lint(tabOf(cf)), 'label-overflow');
    expect(f).toMatchObject({
      refs: ['cf'],
      message: 'cf word "CloudFront" breaks: its box is narrower than the word',
    });
    expect(f!.fix).toMatch(/^set cf width=\d+$/);
    expect(of(lint(tabOf({ ...cf, width: 240 })), 'label-overflow')).toEqual([]);
  });

  it('fires on a boundary narrower than its tab heading, and a frame narrower than its heading', () => {
    const app = boxed('app', 0, 0, {
      shape: 'boundary',
      width: 240,
      height: 470,
      label: 'Private app subnets (AZ a, b)',
    });
    expect(of(lint(tabOf(app)), 'label-overflow')[0]).toMatchObject({
      message: 'app heading is wider than its box',
    });
    expect(of(lint(tabOf({ ...app, width: 360 })), 'label-overflow')).toEqual([]);
    const frame = box('f', 0, 0, {
      shape: 'frame',
      width: 150,
      height: 200,
      label: 'Private data subnets (AZ a, AZ b)',
      textAlignY: 'top',
      textAlignX: 'left',
      textSize: 'md',
      padding: 'lg',
    });
    expect(of(lint(tabOf(frame)), 'label-overflow')).toHaveLength(1);
  });

  it('is quiet on a word that fits, and on a label that scales', () => {
    expect(of(lint(tabOf(box('a', 0, 0, { label: 'Orders' }))), 'label-overflow')).toEqual([]);
    expect(
      of(
        lint(
          tabOf(box('a', 0, 0, { width: 40, label: 'Supercalifragilistic', textSize: 'scale' })),
        ),
        'label-overflow',
      ),
    ).toEqual([]);
  });
});

// Run 18: the API Application card's description cut at its foot.
describe('label-overflow: a card body past its foot', () => {
  const api = boxed('api', 0, 0, {
    shape: 'card',
    width: 280,
    height: 124,
    textSize: 'sm',
    cardMedia: 'badge',
    iconId: 'box',
    pageTitle: 'API Application',
    pageSubtitle: 'Java, Spring Boot',
    label: 'Provides banking functionality via a JSON/HTTPS API.',
    textAlignX: 'left',
    textAlignY: 'top',
  });

  it('fires with the height that holds it, and is quiet once grown', () => {
    const [f] = of(lint(tabOf(api)), 'label-overflow');
    expect(f).toMatchObject({ refs: ['api'], message: 'api body cut short' });
    const height = Number(/height=(\d+)/.exec(f!.fix ?? '')![1]);
    expect(height).toBeGreaterThan(124);
    expect(of(lint(tabOf({ ...api, height })), 'label-overflow')).toEqual([]);
  });
});

// Run 18's System Context: the name cut to "Mainframe Banking Syst…" at 322 wide, its badge grown with the card.
describe('label-overflow: a card title cut short', () => {
  const mainframe = boxed('mainframe', 0, 0, {
    shape: 'card',
    width: 322,
    height: 162,
    textSize: 'sm',
    cardMedia: 'badge',
    iconId: 'globe',
    pageTitle: 'Mainframe Banking System',
    pageSubtitle: 'External system',
    label: 'Stores all core banking information about customers, accounts and transactions.',
    textAlignX: 'left',
    textAlignY: 'top',
  });

  it('fires with the width that holds it', () => {
    const [f] = of(lint(tabOf(mainframe)), 'label-overflow');
    expect(f).toMatchObject({ refs: ['mainframe'], message: 'mainframe title cut short' });
    const width = Number(/width=(\d+)/.exec(f!.fix ?? '')![1]);
    expect(width).toBeGreaterThan(322);
  });
});
