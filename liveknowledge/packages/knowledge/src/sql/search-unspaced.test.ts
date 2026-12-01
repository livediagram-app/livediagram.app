import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import { knowledgeDb } from '../__fixtures__/db';
import { flowOf, para } from '../__fixtures__/writing';
import { pagePassages } from '../passages';
import { replacePageIndex } from './page-index';
import {
  MATCH_END,
  MATCH_START,
  foundPassage,
  markTerms,
  needsTextScan,
  searchPassages,
  snippetAround,
  type SearchRow,
} from './search';
import { MAX_BOUND_PARAMETERS } from './statement';

const NOW = Date.UTC(2026, 10, 20);

function seeded() {
  const db = knowledgeDb();
  const add = (tab: string, title: string, body: string[]) =>
    db.run(
      replacePageIndex({
        tab,
        title,
        passages: pagePassages(tab, flowOf(...body.map((text) => para(text)))),
        links: [],
        trust: {},
      }),
    );
  add('zh', '部署流程说明', ['我们每周二在审核之后部署接口。']);
  add('ja', '休暇の申請', ['休暇を申請するには上長の承認が必要です。']);
  const search = (query: string) => {
    const statement = searchPassages(query, { now: NOW, reviewEvery: 90 });
    return statement ? db.all<SearchRow>(statement).map(foundPassage) : undefined;
  };
  return { db, search };
}

describe('search in Chinese and Japanese', () => {
  it('finds a word inside a sentence', () => {
    const { search } = seeded();
    expect(search('审核')!.map((f) => f.tab)).toEqual(['zh']);
    expect(search('承認')!.map((f) => f.tab)).toEqual(['ja']);
    expect(search('流程')!.map((f) => [f.tab, f.isTitle])).toEqual([['zh', true]]);
  });

  it('marks the word in the title and the snippet, as the index marks its own', () => {
    const { search } = seeded();
    const [title, passage] = search('部署')!;
    expect(title).toMatchObject({ isTitle: true, snippet: '' });
    expect(title!.titleMarked).toBe(`${MATCH_START}部署${MATCH_END}流程说明`);
    expect(passage).toMatchObject({ isTitle: false, titleMarked: '部署流程说明' });
    expect(passage!.snippet).toBe(`我们每周二在审核之后${MATCH_START}部署${MATCH_END}接口。`);
  });

  it('needs every word, mixed with words written with spaces', () => {
    const { db, search } = seeded();
    db.run(
      replacePageIndex({
        tab: 'mixed',
        title: 'API 说明',
        passages: pagePassages('mixed', flowOf(para('Deploy the API 之后通知团队。'))),
        links: [],
        trust: {},
      }),
    );
    expect(search('deploy 通知')!.map((f) => f.tab)).toEqual(['mixed']);
    expect(search('DEPLOY 审核')).toEqual([]);
    expect(search('部署 审核')!.map((f) => f.tab)).toEqual(['zh']);
  });

  it('keeps a label scope and the bound parameter limit', () => {
    const { db } = seeded();
    const scoped = searchPassages('部署', { now: NOW, reviewEvery: 90, onlyTabs: ['ja'] })!;
    expect(db.all<SearchRow>(scoped)).toEqual([]);
    const most = searchPassages(Array(30).fill('部署').join(' '), { now: NOW, reviewEvery: 90 })!;
    expect(most.params.length).toBeLessThan(MAX_BOUND_PARAMETERS);
    expect(db.all<SearchRow>(most).length).toBeGreaterThan(0);
  });

  it('keeps the passages-only and except-page scopes', () => {
    const { db } = seeded();
    const found = (options: { passagesOnly?: boolean; exceptTab?: string }) =>
      db
        .all<SearchRow>(searchPassages('部署', { now: NOW, reviewEvery: 90, ...options })!)
        .map(foundPassage)
        .map((f) => [f.tab, f.isTitle]);
    expect(found({ passagesOnly: true })).toEqual([['zh', false]]);
    expect(found({ exceptTab: 'zh' })).toEqual([]);
  });

  it('leaves a search with spaces to the index, ranked by it', () => {
    expect(needsTextScan(['deploy', 'café'])).toBe(false);
    expect(needsTextScan(['deploy', '部署'])).toBe(true);
    expect(searchPassages('deploy', { now: NOW, reviewEvery: 90 })!.sql).toContain('MATCH');
    // Ask and the conflict check look for any word, through the index alone.
    expect(searchPassages('部署', { now: NOW, reviewEvery: 90, mode: 'any' })!.sql).toContain(
      'MATCH',
    );
  });

  it('marks words with spaces where they start a word, and unspaced ones anywhere', () => {
    expect(markTerms('Deploying redeploy 在部署后', ['deploy', '部署'])).toBe(
      `${MATCH_START}Deploying${MATCH_END} redeploy 在${MATCH_START}部署${MATCH_END}后`,
    );
    expect(markTerms('a.b', ['.'])).toBe('a.b');
  });

  it('cuts a long passage round its first match', () => {
    const text = `${'前'.repeat(100)}部署${'后'.repeat(300)}`;
    const snippet = snippetAround(text, ['部署']);
    expect(snippet.startsWith(`…${'前'.repeat(40)}${MATCH_START}部署${MATCH_END}`)).toBe(true);
    expect(snippet.endsWith('后…')).toBe(true);
    expect(snippetAround('短い文', ['部署'])).toBe('短い文');
  });

  // search-and-ask.md "Bounds": the scan reads every passage, so a large knowledgebase must still answer fast.
  it('scans a large knowledgebase within budget', () => {
    const db = knowledgeDb();
    const line = '我们每周二在审核之后部署接口并通知团队成员确认结果。'.repeat(40);
    for (let n = 0; n < 400; n++) {
      db.run(
        replacePageIndex({
          tab: `p${n}`,
          title: `页面 ${n}`,
          passages: pagePassages(`p${n}`, flowOf(...Array.from({ length: 5 }, () => para(line)))),
          links: [],
          trust: {},
        }),
      );
    }
    let rows: SearchRow[] = [];
    const took = cpuMsOf(() => {
      rows = db.all<SearchRow>(searchPassages('没有的词', { now: NOW, reviewEvery: 90 })!);
    });
    expect(rows).toEqual([]);
    expect(took).toBeLessThan(cpuBudgetMs(250));
  });
});
