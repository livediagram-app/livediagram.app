'use client';

// Home's first run (livediagram's HomeWelcome): for a person with nothing yet, three sections in place of Jump Back
// In. Start Blank (the app's blanks), Popular Templates (its Popular list's first eight, with
// Browse All Templates), and Already Have Work? (the way back for a guest who may have been signed out). Each start
// makes its item at once in its app. The pictures are the manifest's static SVGs, drawn as images.
//
// Its layout follows its own width (a size container), as Home's lists do (one-explorer.md "Home's first run"): one
// column of sections below 72rem, the blanks in a grid; from 72rem (a 1920 px window) two columns, the blanks a rail
// of rows on the left (22rem, 26rem from 120rem) with Already Have Work? under them, and Popular Templates' four
// across beside them, their pictures growing with the cards so nothing is stretched across an empty band.

import { useEffect, useState, type ReactNode } from 'react';
import { FOCUS_RING, MUTED, SECTION_LINK } from '../ui/classes';
import { PlusIcon, SearchIcon } from '../ui/icons';
import { useExplorer } from '../explorer/context';
import { useFirstRun } from './context';
import { NewItemButton } from '../explorer/NewChoices';
import { signInLine, WELCOME_COPY, type WelcomeStart } from './types';

const SECTION_HEADING =
  'text-2xl font-extrabold tracking-[-0.03em] text-[#17153a] dark:text-slate-100';
const CARD_SURFACE =
  'border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-brand-300 hover:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-brand-300)_25%,transparent),0_18px_36px_-16px_color-mix(in_oklab,var(--color-brand-600)_45%,transparent)] motion-safe:hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-brand-400/60';

// An SVG drawn as an image needs its namespace, which markup rendered by React leaves out.
const SVG_NS = 'xmlns="http://www.w3.org/2000/svg"';
const svgDataUri = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    svg.includes('xmlns=') ? svg : svg.replace(/^<svg\b/, `<svg ${SVG_NS}`),
  )}`;

/** A start's picture: the host's, or the manifest's SVG as an image (an image runs no script). */
function StartPicture({ start }: { start: WelcomeStart }) {
  const { welcome } = useFirstRun();
  const own = welcome?.renderPicture?.(start);
  if (own) return <>{own}</>;
  return (
    <span className="flex h-full w-full items-center justify-center rounded-lg bg-slate-50 p-2 dark:bg-slate-900/60">
      {start.svg ? (
        <img
          alt=""
          src={svgDataUri(start.svg)}
          className="h-full w-auto max-w-full object-contain"
          draggable={false}
        />
      ) : null}
    </span>
  );
}

function Section({
  id,
  title,
  link,
  className,
  children,
}: {
  id: string;
  title: string;
  link?: { href: string; label: string; onFollow?: () => void };
  /** Where the section sits in the wide layout's grid. */
  className?: string;
  children: ReactNode;
}) {
  const headingId = `home-${id}`;
  return (
    <section
      aria-labelledby={headingId}
      data-home-section={id}
      className={`min-w-0 ${className ?? ''}`}
    >
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id={headingId} className={SECTION_HEADING}>
          {title}
        </h2>
        {link ? (
          <a href={link.href} onClick={link.onFollow} className={`${SECTION_LINK} ${FOCUS_RING}`}>
            {link.label}
          </a>
        ) : null}
      </div>
      {children}
    </section>
  );
}

/** One start: a blank (a smaller card) or a template (a large one). */
function StartCard({ start, size }: { start: WelcomeStart; size: 'blank' | 'template' }) {
  const { welcome } = useFirstRun();
  const blank = size === 'blank';
  return (
    <a
      href={start.href}
      data-welcome-start={start.id}
      onClick={() => welcome?.onSelected?.(blank ? 'Welcome.Blank' : 'Welcome.Template')}
      className={`flex h-full min-w-0 flex-col gap-2.5 rounded-[18px] p-2 pb-3 ${
        blank ? '@6xl:flex-row @6xl:items-center @6xl:gap-3 @6xl:rounded-2xl @6xl:pb-2' : ''
      } ${CARD_SURFACE} ${FOCUS_RING}`}
    >
      {/* In the wide rail a blank is a row, its picture a thumbnail at its left; a template's picture keeps the
          card's proportions as the card widens, rather than a fixed band with the drawing lost in its middle. */}
      <span
        aria-hidden
        className={`block ${
          blank
            ? 'h-24 w-full @6xl:h-14 @6xl:w-20 @6xl:shrink-0'
            : 'h-32 w-full @6xl:aspect-[2/1] @6xl:h-auto'
        }`}
      >
        <StartPicture start={start} />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 px-1">
        {/* The whole name and description, wrapped rather than cut short: a template is chosen by what it says
            it is. The grid's rows stretch every card in a row to the tallest one's height. */}
        <span
          data-welcome-start-name=""
          className={`break-words font-semibold text-[#17153a] dark:text-slate-100 ${
            blank ? 'text-sm' : 'text-[15px]'
          }`}
        >
          {start.name}
        </span>
        {start.description ? (
          <span
            data-welcome-start-description=""
            className={`break-words text-xs leading-[18px] ${MUTED}`}
          >
            {start.description}
          </span>
        ) : null}
      </span>
    </a>
  );
}

function StartSkeleton({ count, tall }: { count: number; tall: boolean }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} aria-hidden className="min-w-0">
          <span
            className={`block rounded-[18px] bg-slate-200/70 motion-safe:animate-pulse dark:bg-slate-800 ${
              tall ? 'h-[13.5rem] @6xl:h-[16rem]' : 'h-[11.5rem] @6xl:h-[4.5rem] @6xl:rounded-2xl'
            }`}
          />
        </li>
      ))}
    </>
  );
}

export function HomeWelcome({ withSearch = false }: { withSearch?: boolean }) {
  const { welcome } = useFirstRun();
  const { words } = useExplorer();
  const onOpened = welcome?.onOpened;
  useEffect(() => {
    onOpened?.();
  }, [onOpened]);
  if (!welcome) return null;
  const m = welcome.manifest;
  return (
    <div className="@container flex flex-col gap-10" data-home-welcome="" aria-busy={!m}>
      {withSearch ? (
        <div className="max-w-2xl">
          <WelcomeSearch />
        </div>
      ) : null}
      {/* Written in reading order (Start Blank, Popular Templates, Already Have Work?), so a keyboard and a screen
          reader meet them so at every width; from 72rem the grid places Popular Templates in the right column, beside
          both of the others. */}
      <div
        data-welcome-layout=""
        className="grid grid-cols-1 items-start gap-10 @6xl:grid-cols-[22rem_minmax(0,1fr)] @6xl:grid-rows-[auto_1fr] @6xl:gap-x-10 @[120rem]:grid-cols-[26rem_minmax(0,1fr)] @[120rem]:gap-x-12"
      >
        <Section
          id="start-blank"
          title={WELCOME_COPY.blanksTitle}
          className="@6xl:col-start-1 @6xl:row-start-1"
        >
          <ul className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @6xl:grid-cols-1 @6xl:gap-2">
            {m ? (
              m.blanks.map((s) => (
                <li key={s.id} className="min-w-0">
                  <StartCard start={s} size="blank" />
                </li>
              ))
            ) : (
              <StartSkeleton count={3} tall={false} />
            )}
          </ul>
        </Section>
        <Section
          id="popular-templates"
          title={WELCOME_COPY.popularTitle}
          className="@6xl:col-start-2 @6xl:row-span-2 @6xl:row-start-1"
          link={
            m
              ? {
                  href: m.allTemplatesHref,
                  label: WELCOME_COPY.allTemplates,
                  onFollow: () => welcome.onSelected?.('Welcome.AllTemplates'),
                }
              : undefined
          }
        >
          <ul className="grid grid-cols-2 gap-4 @4xl:grid-cols-4 @[120rem]:gap-5">
            {m ? (
              m.popular.map((s) => (
                <li key={s.id} className="min-w-0">
                  <StartCard start={s} size="template" />
                </li>
              ))
            ) : (
              <StartSkeleton count={4} tall />
            )}
          </ul>
        </Section>
        {!welcome.signedIn && welcome.signInHref ? (
          <Section
            id="have-work"
            title={WELCOME_COPY.haveWorkTitle}
            className="@6xl:col-start-1 @6xl:row-start-2"
          >
            <div className="grid gap-4 @xl:grid-cols-2 @6xl:grid-cols-1">
              <div className="relative flex flex-col gap-3 overflow-hidden rounded-[20px] bg-[#0b1230] p-5 dark:ring-1 dark:ring-brand-400/30">
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-10 size-[180px] rounded-full bg-[radial-gradient(circle,color-mix(in_oklab,var(--color-brand-400)_45%,transparent),transparent_70%)]"
                />
                <h3 className="relative text-base font-bold text-white">
                  {WELCOME_COPY.signInTitle}
                </h3>
                <p className="relative text-sm leading-relaxed text-[#a9b8d0]">
                  {signInLine(m?.name ?? 'liveworkspace', words.lowerMany)}
                </p>
                <a
                  href={welcome.signInHref}
                  onClick={() => welcome.onSelected?.('Welcome.SignIn')}
                  className="relative mt-auto inline-flex h-10 items-center self-start rounded-xl bg-white px-4 text-sm font-semibold text-[#0b1230] transition hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400"
                >
                  {WELCOME_COPY.signIn}
                </a>
              </div>
            </div>
          </Section>
        ) : null}
      </div>
    </div>
  );
}

/** The first run's field: the hero's large field, searching the app's templates (there is nothing of the
 *  person's to search). Enter opens the app's New wizard on the words; Start Blank sits inside its end. */
const START_BLANK = `flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand-700 px-[18px] text-[15px] font-semibold text-white transition hover:bg-brand-800 dark:bg-brand-600 dark:hover:bg-brand-700 ${FOCUS_RING}`;

export function WelcomeSearch() {
  const { welcome } = useFirstRun();
  const { createChoices, onCreate } = useExplorer();
  const [words, setWords] = useState('');
  const m = welcome?.manifest ?? null;
  return (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        if (!m) return;
        welcome?.onSelected?.('Welcome.Search');
        const q = words.trim();
        window.location.assign(q ? m.searchHref(q) : m.allTemplatesHref);
      }}
    >
      <div className="flex h-[60px] items-center gap-3 rounded-[18px] border-2 border-brand-200 bg-white pl-[18px] pr-2 text-base shadow-[0_0_0_6px_color-mix(in_oklab,var(--color-brand-300)_22%,transparent),0_18px_40px_-20px_color-mix(in_oklab,var(--color-brand-600)_45%,transparent)] focus-within:border-brand-400 dark:border-brand-400/40 dark:bg-slate-800 dark:shadow-[0_0_0_6px_color-mix(in_oklab,var(--color-brand-400)_12%,transparent)] dark:focus-within:border-brand-400">
        <span aria-hidden className="shrink-0 text-slate-500 dark:text-slate-400">
          <SearchIcon size={18} />
        </span>
        <input
          type="search"
          aria-label={WELCOME_COPY.searchLabel}
          value={words}
          onChange={(e) => setWords(e.target.value)}
          placeholder={WELCOME_COPY.searchPlaceholder}
          autoComplete="off"
          className="h-full min-w-[8rem] flex-1 bg-transparent text-base text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        {createChoices ? (
          // Every app's on offer (liveworkspace.app in no app): which app's blank, first.
          <NewItemButton
            label={WELCOME_COPY.startBlank}
            onCreate={(app) =>
              app
                ? onCreate({ folderId: null, teamId: null }, app)
                : onCreate({ folderId: null, teamId: null })
            }
            onPressed={() => welcome?.onSelected?.('Welcome.StartBlank')}
            icon={<PlusIcon size={14} />}
            iconOnlyOnPhone
            className={START_BLANK}
          />
        ) : (
          <a
            href={m?.startBlankHref ?? '#'}
            aria-label={WELCOME_COPY.startBlank}
            aria-disabled={!m || undefined}
            onClick={() => welcome?.onSelected?.('Welcome.StartBlank')}
            className={START_BLANK}
          >
            <PlusIcon size={14} />
            {/* The label folds to the plus on a phone; the link keeps its name. */}
            <span className="hidden sm:inline">{WELCOME_COPY.startBlank}</span>
          </a>
        )}
      </div>
    </form>
  );
}
