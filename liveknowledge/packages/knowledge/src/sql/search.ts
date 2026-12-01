// Search over a knowledgebase's passages (docs/specs/030-knowledgebase/search-and-ask.md "Search"): the person's
// words made into a safe FTS5 expression, and the query that ranks page titles first, verified pages before the
// rest, then by bm25.
import { reviewDays, verificationOn, type ReviewEvery, type ShownTrust } from '../trust';
import type { SqlStatement, SqlValue } from './statement';

export const SEARCH_MAX_QUERY_CHARS = 200;
export const SEARCH_MAX_RESULTS = 20;
/** No more words than this reach the index from one query. */
export const SEARCH_MAX_TERMS = 12;
/** The marks around a matched word in a result's `snippet` and `titleMarked`: control characters, so no writing
 *  can hold them and the client marks the words without parsing HTML. */
export const MATCH_START = '\u0002';
export const MATCH_END = '\u0003';

const DAY_MS = 86_400_000;
// A title match outweighs a match in the text.
const TITLE_WEIGHT = 10;
// 3 is a knowledgebase that does not verify pages (a Review Period of Never): no result is marked, none ranked first.
const TRUST_OF_RANK: readonly ShownTrust[] = ['never-verified', 'review-due', 'verified', 'off'];

/** The words of a query, as the index is asked for them: letters and digits only, lowercased, at most
 *  SEARCH_MAX_TERMS from the first SEARCH_MAX_QUERY_CHARS characters. */
export function searchTerms(query: string): string[] {
  const words =
    query
      .slice(0, SEARCH_MAX_QUERY_CHARS)
      .normalize('NFKC')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.slice(0, SEARCH_MAX_TERMS);
}

/** A safe FTS5 expression for `terms`: each a quoted string, so nothing a person types is read as an operator, a
 *  column filter or a NEAR group. `all` needs every word (the last as a prefix, for search as you type); `any`
 *  needs one, for a question's words. Undefined when there are no words. */
export function ftsExpression(terms: readonly string[], mode: 'all' | 'any'): string | undefined {
  // A term holds letters and digits only (searchTerms), but a caller's own list is quoted safely too.
  const quoted = terms
    .slice(0, SEARCH_MAX_TERMS)
    .map((t) => t.replace(/"/g, '').trim())
    .filter(Boolean)
    .map((t) => `"${t}"`);
  if (!quoted.length) return undefined;
  if (mode === 'any') return quoted.join(' OR ');
  return `${quoted.join(' ')}*`;
}

// Scripts written without spaces between words. FTS5's unicode61 reads a whole run of them as one word, so a word
// inside a Chinese or Japanese sentence is never a word of the index; search finds it by its characters instead.
const UNSPACED =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

/** Whether a search for these words must look for them inside the text rather than ask the index: one of them is
 *  written in a script without spaces (search-and-ask.md "Search"). */
export const needsTextScan = (terms: readonly string[]): boolean =>
  terms.some((t) => UNSPACED.test(t));

const escapeRe = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** `text` with each of `terms` marked (MATCH_START, MATCH_END), ignoring case: a word written with spaces where it
 *  starts a word, running to the word's end as the index marks it; one written without spaces wherever it is. */
export function markTerms(text: string, terms: readonly string[]): string {
  const words = terms.filter(Boolean);
  if (words.length === 0 || !text) return text;
  const pattern = new RegExp(
    words
      .map((t) =>
        UNSPACED.test(t) ? escapeRe(t) : `(?<![\\p{L}\\p{N}])${escapeRe(t)}[\\p{L}\\p{N}]*`,
      )
      .join('|'),
    'giu',
  );
  return text.replace(pattern, (word) => `${MATCH_START}${word}${MATCH_END}`);
}

/** How much of a passage a found-by-characters result shows round its first match. */
const SNIPPET_CHARS = 160;

/** The lines of `text` round the first of `terms`, cut with an ellipsis, the words marked. */
export function snippetAround(text: string, terms: readonly string[]): string {
  const lower = text.toLowerCase();
  const first = Math.min(...terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0));
  const from = Number.isFinite(first) ? Math.max(0, first - 40) : 0;
  const cut = text.slice(from, from + SNIPPET_CHARS);
  return markTerms(
    `${from > 0 ? '…' : ''}${cut}${from + SNIPPET_CHARS < text.length ? '…' : ''}`,
    terms,
  );
}

export type SearchOptions = {
  /** Now (epoch ms): a page is verified until its review is due. */
  now: number;
  /** The knowledgebase's Review Period: when a verified page's review comes due. */
  reviewEvery: ReviewEvery;
  /** At most SEARCH_MAX_RESULTS, which is also the default. */
  limit?: number;
  /** `all` (the default) for the search field, `any` for a question's words. */
  mode?: 'all' | 'any';
  /** Leave title rows out: Ask and the conflict check read passages only. */
  passagesOnly?: boolean;
  /** Leave one page out: the conflict check looks on other pages. */
  exceptTab?: string;
  /** Only these pages (a label scope, search-and-ask.md "By label"): one bound parameter whatever their number, so
   *  the index answers its results from them alone. */
  onlyTabs?: readonly string[];
};

/** A row of `searchPassages`, as SQLite answers it. */
export type SearchRow = {
  id: string;
  tab: string;
  ordinal: number;
  headings: string;
  text: string;
  textHash: string;
  firstBlock: string;
  lastBlock: string;
  title: string;
  titleMarked: string;
  snippet: string;
  verifiedAt: number | null;
  trust: number;
  rank: number;
  /** The words a found-by-characters row was found by (JSON), so `foundPassage` marks them; null from the index,
   *  which marks its own. */
  marks?: string | null;
};

export type FoundPassage = {
  id: string;
  tab: string;
  /** Whether this is the page's title row rather than a passage of its writing. */
  isTitle: boolean;
  /** The page's title. */
  title: string;
  /** The title with the matched words marked (MATCH_START, MATCH_END). */
  titleMarked: string;
  headings: string[];
  text: string;
  textHash: string;
  /** The matching lines with the words marked. */
  snippet: string;
  firstBlock: string;
  lastBlock: string;
  trust: ShownTrust;
  verifiedAt?: number;
  /** bm25: lower is a better match. */
  rank: number;
  /** A chunk of another app's item, not a page (search-and-ask.md "Sources"): `tab` is then the item's id, `title`
   *  its name and `headings` the place's name (a tab's or a card's). Never verified. */
  source?: PassageSource;
};

/** Where a source chunk is from: the item, its app, the place it opens at (the door's, as JSON) and when it was read. */
export type PassageSource = {
  app: string;
  itemId: string;
  itemName: string;
  place: string;
  readAt: number;
};

/** The search statement for words already made safe, or undefined when there are none to look for. */
export function searchByTerms(
  terms: readonly string[],
  options: SearchOptions,
): SqlStatement | undefined {
  const mode = options.mode ?? 'all';
  const match = ftsExpression(terms, mode);
  if (!match) return undefined;
  const limit = Math.min(
    SEARCH_MAX_RESULTS,
    Math.max(1, Math.floor(options.limit ?? SEARCH_MAX_RESULTS)),
  );
  // A page verified at or before this is due; null (Never) is before every page, so none is.
  const days = reviewDays(options.reviewEvery);
  const dueBefore = days === undefined ? null : options.now - days * DAY_MS;
  const trustSql = verificationOn(options.reviewEvery)
    ? `CASE
          WHEN t.verified_at IS NULL THEN 0
          WHEN t.verified_at <= ? THEN 1
          ELSE 2
        END`
    : '3';
  const trustParams: SqlValue[] = verificationOn(options.reviewEvery) ? [dueBefore] : [];
  // The search field's words in a script without spaces: each looked for inside the title or the text, as the
  // Offline search does in the browser. Ask and the conflict check keep the index: they look for any word.
  if (mode === 'all' && needsTextScan(terms)) {
    const words = terms
      .slice(0, SEARCH_MAX_TERMS)
      .map((t) => t.replace(/"/g, '').trim().toLowerCase())
      .filter(Boolean);
    // Each column on its own: lowering one long concatenation instead costs about three times as much.
    const scanWhere = words.map(
      () => `(instr(lower(p.text), ?) > 0 OR instr(lower(p.title), ?) > 0)`,
    );
    const scanParams: SqlValue[] = [
      ...trustParams,
      JSON.stringify(words),
      ...words.flatMap((w) => [w, w]),
    ];
    if (options.passagesOnly) scanWhere.push('p.ordinal >= 0');
    if (options.exceptTab !== undefined) {
      scanWhere.push('p.tab <> ?');
      scanParams.push(options.exceptTab);
    }
    if (options.onlyTabs !== undefined) {
      scanWhere.push('p.tab IN (SELECT value FROM json_each(?))');
      scanParams.push(JSON.stringify(options.onlyTabs));
    }
    scanParams.push(limit);
    return {
      sql: `SELECT p.id AS id, p.tab AS tab, p.ordinal AS ordinal, p.headings AS headings, p.text AS text,
        p.text_hash AS textHash, p.first_block AS firstBlock, p.last_block AS lastBlock,
        COALESCE(t.title, '') AS title, t.verified_at AS verifiedAt, ${trustSql} AS trust,
        p.title AS titleMarked, '' AS snippet, 0 AS rank, ? AS marks
      FROM passages p
      LEFT JOIN page_trust t ON t.tab = p.tab
      WHERE ${scanWhere.join(' AND ')}
      ORDER BY (p.ordinal < 0) DESC, (trust = 2) DESC, p.tab, p.ordinal
      LIMIT ?`,
      params: scanParams,
    };
  }
  const where = ['passages_fts MATCH ?'];
  const params: SqlValue[] = [...trustParams, match];
  if (options.passagesOnly) where.push('p.ordinal >= 0');
  if (options.exceptTab !== undefined) {
    where.push('p.tab <> ?');
    params.push(options.exceptTab);
  }
  if (options.onlyTabs !== undefined) {
    where.push('p.tab IN (SELECT value FROM json_each(?))');
    params.push(JSON.stringify(options.onlyTabs));
  }
  params.push(limit);
  return {
    sql: `SELECT p.id AS id, p.tab AS tab, p.ordinal AS ordinal, p.headings AS headings, p.text AS text,
        p.text_hash AS textHash, p.first_block AS firstBlock, p.last_block AS lastBlock,
        COALESCE(t.title, '') AS title, t.verified_at AS verifiedAt, ${trustSql} AS trust,
        highlight(passages_fts, 0, char(2), char(3)) AS titleMarked,
        snippet(passages_fts, 1, char(2), char(3), '…', 24) AS snippet,
        bm25(passages_fts, ${TITLE_WEIGHT}.0, 1.0) AS rank
      FROM passages_fts
      JOIN passages p ON p.rowid = passages_fts.rowid
      LEFT JOIN page_trust t ON t.tab = p.tab
      WHERE ${where.join(' AND ')}
      ORDER BY (p.ordinal < 0) DESC, (trust = 2) DESC, rank, p.tab, p.ordinal
      LIMIT ?`,
    params,
  };
}

/** The search statement for what a person typed, or undefined when it holds no word to look for. */
export const searchPassages = (query: string, options: SearchOptions): SqlStatement | undefined =>
  searchByTerms(searchTerms(query), options);

const parseStringList = (json: string): string[] => {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value.filter((h): h is string => typeof h === 'string') : [];
  } catch {
    return [];
  }
};

/** A search row as the rest of the package reads it. */
export function foundPassage(row: SearchRow): FoundPassage {
  const isTitle = row.ordinal < 0;
  // Verification off: no date rides with it either.
  const trust = TRUST_OF_RANK[row.trust] ?? 'never-verified';
  // Found by its characters: the row carries its words, and the marks and snippet are made here.
  const marks = row.marks ? parseStringList(row.marks) : undefined;
  if (marks) {
    row = {
      ...row,
      titleMarked: markTerms(row.titleMarked, marks),
      snippet: isTitle ? '' : snippetAround(row.text, marks),
    };
  }
  return {
    id: row.id,
    tab: row.tab,
    isTitle,
    title: row.title,
    titleMarked: isTitle ? row.titleMarked : row.title,
    headings: parseStringList(row.headings),
    text: row.text,
    textHash: row.textHash,
    snippet: row.snippet,
    firstBlock: row.firstBlock,
    lastBlock: row.lastBlock,
    trust,
    ...(row.verifiedAt === null || trust === 'off' ? {} : { verifiedAt: row.verifiedAt }),
    rank: row.rank,
  };
}
