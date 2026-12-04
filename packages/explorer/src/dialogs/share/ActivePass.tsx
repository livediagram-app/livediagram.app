'use client';

// One live share link, drawn as a pass. Its body: the link with Copy inside the field; what the pass is printed with
// (the tabs it opens, how long it is valid, ticking down, and the password tag); and the other ways to hand it over
// (Embed, Live image, where the host serves them) with Revoke at the far edge, which asks first in a popover beside
// the bin. livediagram's ActiveSharePass from before the Explorer split, with hover cards on its controls.

import { useState } from 'react';
import type { App, ShareLink } from '@liveworkspace/index-client';
import { BrandMark } from '@liveworkspace/brand';
import { timeLeftCompact } from '../../time';
import { scopeWords } from '../../words';
import { Button, Chip, ConfirmPopover, HoverCard, Select, Tooltip } from '@liveworkspace/ui';
import { CheckIcon, CopyIcon, LinkIcon, LockIcon, TrashIcon } from '../../ui/icons';
import { CopyMenu } from './CopyMenu';
import { CodeGlyph, ImageGlyph, MarkdownGlyph, SmallClockGlyph } from './glyphs';
import { embedSnippet, liveImageHtml, liveImageMarkdown, type ShareHandOver } from './handover';
import { COMMUNITY_PASS, PassTicket, usePassExit } from './PassTicket';
import { LIFETIMES, LEVEL_PASS, PASS_BIN, ScopeOptions, type ShareTab } from './parts';
import type { ShareNotify, ShareTelemetry } from './types';

const META =
  'text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400';

export function ActivePass({
  link,
  url,
  now,
  copied,
  fresh,
  highlight,
  busy,
  passwordSet,
  tabs,
  handOver,
  imageTabId,
  setImageTabId,
  word,
  notify,
  onTelemetry,
  onCopy,
  onRevoke,
  onRescope,
  legacy = false,
  community = false,
  app,
}: {
  link: ShareLink;
  url: string;
  now: number;
  copied: boolean;
  fresh: boolean;
  highlight: boolean;
  busy: boolean;
  passwordSet: boolean;
  tabs: ShareTab[];
  handOver: ShareHandOver;
  // Which tab every pass's live image draws (null: the first, served from its cached snapshot).
  imageTabId: string | null;
  setImageTabId: (id: string | null) => void;
  word: string;
  notify: ShareNotify;
  onTelemetry?: ShareTelemetry;
  onCopy: () => void;
  onRevoke: () => void;
  // Null where the item has one tab, so there is nothing to choose between.
  onRescope: ((tabId: string | null) => void) | null;
  // A level the item's app no longer offers a new pass: it keeps working, and its band says Legacy.
  legacy?: boolean;
  // A Community post's public link: the post's own address, so it has no Revoke here (that would break the live post;
  // unpublishing in the Community ends it) and the caller gives it no rescope.
  community?: boolean;
  // The item's app, for what a pass opens: tabs, or a knowledgebase's pages (scopeWords).
  app?: App;
}) {
  // The bin the revoke confirmation points at while it is open.
  const [revokeAnchor, setRevokeAnchor] = useState<HTMLElement | null>(null);
  const exit = usePassExit(onRevoke);
  const scoped = scopeWords(app);
  // A link of one tab draws that tab: the server picks it, so the image's address names none.
  const imageTab = link.tabId !== null ? undefined : (imageTabId ?? undefined);
  const firstTabId = tabs[0]?.id;
  const embedUrl = handOver.embedUrl?.(link);
  const imageUrl = handOver.liveImageUrl?.(link, imageTab);
  const alt = handOver.liveImageAlt ?? `${word} tab`;
  // Each pass's buttons name their pass, so with two passes open a screen reader hears which one it copies or
  // revokes (Work Tracker 1060), as the field already does.
  const passName = community
    ? `${COMMUNITY_PASS} link`
    : `${LEVEL_PASS[link.level].title} pass link`;
  return (
    <PassTicket
      level={link.level}
      legacy={legacy}
      community={community}
      code={link.code}
      fresh={fresh}
      highlight={highlight}
      leaving={exit.leaving}
    >
      <div className="relative flex items-center">
        <input
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={passName}
          className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-2.5 pr-10 font-mono text-[11px] text-slate-700 outline-none focus:border-brand-400 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300"
        />
        <Tooltip label={copied ? 'Copied' : 'Copy link'}>
          <button
            type="button"
            onClick={onCopy}
            aria-label={copied ? 'Copied' : `Copy ${passName}`}
            className={`absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md transition duration-micro ${
              copied
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 hover:bg-slate-200/70 hover:text-brand-700 dark:hover:bg-slate-700 dark:hover:text-brand-300'
            }`}
          >
            {copied ? <CheckIcon size={14} /> : <CopyIcon />}
          </button>
        </Tooltip>
      </div>

      {link.connection ? <ConnectedFrom connection={link.connection} /> : null}
      {community ? (
        <p
          data-share-community-pass=""
          className="text-[11px] leading-snug text-slate-600 dark:text-slate-300"
        >
          Anyone can open this {word} look-only from its Community post. Unpublish the post to end
          the link.
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
          {onRescope ? (
            <span className="inline-flex items-center gap-1.5">
              <span className={META}>Opens</span>
              <HoverCard
                title={scoped.many}
                description={`Which ${scoped.lowerMany} this pass opens. Changing it takes effect at once: anyone using it reloads into the new choice.`}
              >
                <Select
                  size="sm"
                  variant="ghost"
                  value={link.tabId ?? ''}
                  onChange={(e) => onRescope(e.target.value || null)}
                  disabled={busy}
                  aria-label={`${scoped.many} this pass opens`}
                  className="max-w-36"
                  // Sized to the chosen tab, not the longest option, so the caret sits by the name.
                  selectClassName="[field-sizing:content]"
                >
                  <ScopeOptions tabs={tabs} all={scoped.all} />
                </Select>
              </HoverCard>
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1.5">
            <span className={META}>Valid</span>
            {link.expiresAt !== null ? (
              <HoverCard
                title="Expiring pass"
                description={`Issued for ${LIFETIMES[link.expiry]}. When it runs out the link stops working and moves to Expired, where you can extend it.`}
              >
                <Chip
                  data-share-countdown=""
                  icon={<SmallClockGlyph />}
                  className="bg-amber-50 px-1.5 py-0.5 font-medium text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30"
                >
                  {timeLeftCompact(link.expiresAt - now)}
                </Chip>
              </HoverCard>
            ) : (
              <span className="font-medium">{LIFETIMES.never}</span>
            )}
          </span>
          {passwordSet ? (
            <span
              data-share-password-tag=""
              className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300"
            >
              <LockIcon size={11} />
              Password
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 sm:flex-1 sm:justify-end">
          {embedUrl ? (
            <CopyMenu
              label="Embed"
              description={`Copy an embed of this ${word} as a URL or an <iframe> for wikis and docs. ${
                link.level === 'edit'
                  ? 'This Editor pass embeds it editable.'
                  : 'This pass embeds it look-only.'
              }`}
              telemetryType="EmbedCode"
              notify={notify}
              onTelemetry={onTelemetry}
              items={[
                { label: 'Copy embed URL', icon: <LinkIcon />, text: embedUrl, what: 'embed URL' },
                {
                  label: 'Copy iframe',
                  icon: <CodeGlyph />,
                  text: embedSnippet(embedUrl),
                  what: 'iframe',
                },
              ]}
            />
          ) : null}
          {imageUrl && !passwordSet ? (
            <CopyMenu
              label="Live image"
              description={`An <img>-able picture that redraws this ${word}, so it stays up to date in a README, wiki or doc.`}
              telemetryType="LiveImage"
              notify={notify}
              onTelemetry={onTelemetry}
              header={
                tabs.length > 1 && link.tabId === null ? (
                  <label className="flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Tab
                    <Select
                      size="sm"
                      className="min-w-0 flex-1"
                      value={imageTabId ?? firstTabId ?? ''}
                      onChange={(e) => {
                        const next = e.target.value === firstTabId ? null : e.target.value;
                        setImageTabId(next);
                        if (next) onTelemetry?.('Selected', 'LiveImageTab');
                      }}
                    >
                      {tabs.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </Select>
                  </label>
                ) : null
              }
              items={[
                {
                  label: 'Copy image URL',
                  icon: <ImageGlyph />,
                  text: imageUrl,
                  what: 'image URL',
                },
                {
                  label: 'Copy Markdown',
                  icon: <MarkdownGlyph />,
                  text: liveImageMarkdown(imageUrl, alt),
                  what: 'Markdown',
                },
                {
                  label: 'Copy HTML',
                  icon: <CodeGlyph />,
                  text: liveImageHtml(imageUrl, alt),
                  what: 'HTML',
                },
              ]}
            />
          ) : null}
          {community ? null : (
            <HoverCard
              title="Revoke link"
              description="The link stops working at once for everyone holding it."
            >
              <Button
                variant="none"
                onClick={(e) => setRevokeAnchor(e.currentTarget)}
                // Busy while the row works: Revoke's popover hands the keyboard back here (busy-buttons.md).
                disabled={exit.leaving}
                busy={busy}
                aria-label={`Revoke ${passName}`}
                aria-expanded={revokeAnchor !== null}
                className={PASS_BIN}
              >
                <TrashIcon />
              </Button>
            </HoverCard>
          )}
          {/* Revoking cuts off everyone holding the pass and can't be undone (a new pass is a new address), so it
              asks right beside the bin. */}
          {revokeAnchor ? (
            <ConfirmPopover
              anchor={revokeAnchor}
              message="Revoke this pass? The link stops working at once for everyone holding it."
              confirmLabel="Revoke"
              onConfirm={() => {
                setRevokeAnchor(null);
                exit.leave();
              }}
              onCancel={() => setRevokeAnchor(null)}
            />
          ) : null}
        </div>
      </div>
    </PassTicket>
  );
}

// A connected tab's pass (liveworkspace/docs/specs/004-index/connected-tabs.md "Removing"): which file's tab it was made
// for, with that file's app logo, so its owner knows what Revoke ends. Revoking it leaves that tab offering Connect Again.
function ConnectedFrom({ connection }: { connection: NonNullable<ShareLink['connection']> }) {
  return (
    <p
      data-share-connected-from=""
      className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300"
    >
      <span className={META}>Connected from</span>
      <BrandMark app={connection.hostApp} className="size-3.5 shrink-0" />
      <span className="truncate font-medium text-slate-800 dark:text-slate-100">
        {connection.hostTitle}
      </span>
    </p>
  );
}
