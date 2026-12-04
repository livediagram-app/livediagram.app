'use client';

// Report a Bug (liveworkspace/docs/specs/007-community/bug-reports.md "The dialog"): Title, What Happened, an optional
// redacted Screenshot, the email (an account's shown read only, a guest's optional), a line on what else is sent,
// then Cancel and Send Report. Picking an element steps the dialog aside (it closes, its state kept here) and lays
// the picker over the page; Whole Screen does the same for the moment the screenshot is taken. Nothing closes it while
// a report is sending.
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Dialog, DialogFooter, TextArea, TextInput } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { bugReportHeroArt } from '@liveworkspace/ui/dialog-hero-art/bug-report';
import {
  BUG_REPORT_DESCRIPTION_MAX,
  BUG_REPORT_EMAIL_MAX,
  BUG_REPORT_TITLE_MAX,
  browserOf,
  isReportEmail,
  reportPageUrl,
  type BugReportApp,
  type BugReportInput,
} from '../index';
import { captureRedacted, type CaptureTarget } from './capture';
import { ElementPicker } from './ElementPicker';
import { ScreenshotField, type ScreenshotState } from './ScreenshotField';
import { sendBugReport, type SendOutcome } from './send';

/** Who is reporting: an account's address (shown, read only), or none (a guest or signed out, who may type one). */
export type BugReporter = { email: string | null; getToken: () => Promise<string | null> };

type Phase = 'editing' | 'picking' | 'capturing' | 'sending' | 'sent' | 'queued';

// What each refusal says (bug-reports.md "Sending", "Offline").
const REFUSED: Partial<Record<SendOutcome, string>> = {
  rate_limited: "You've sent a few reports in a short while. Please wait a minute and try again.",
  unavailable: "Bug reports aren't available right now. Please try again later.",
  not_saved: "We couldn't send your report. Please try again.",
  invalid: "We couldn't send your report. Please try again.",
  unsaved:
    "You're offline, and this report couldn't be saved. Please try again when you're back online.",
};

// Two frames: the dialog's close has painted, so a whole-screen drawing never holds it.
const afterPaint = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );

const LABEL = 'text-sm font-medium text-slate-700 dark:text-slate-200';
const OPTIONAL = 'font-normal text-slate-500 dark:text-slate-400';
const HINT = 'text-xs text-slate-500 dark:text-slate-400';

export function BugReportDialog({
  app,
  base,
  reporter,
  appVersion,
  onClose,
}: {
  app: BugReportApp;
  /** The Community service's base (`…/api/community`). */
  base: string;
  reporter: BugReporter;
  appVersion?: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const fieldTitleId = useId();
  const descriptionId = useId();
  const emailId = useId();
  const shotLabelId = useId();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [shot, setShot] = useState<ScreenshotState>({ kind: 'none' });
  const [phase, setPhase] = useState<Phase>('editing');
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const phaseRef = useRef(phase);
  useLayoutEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const close = () => {
    if (phaseRef.current !== 'sending') onClose();
  };

  // The preview's URL is released once it is no longer shown.
  const keptUrl = shot.kind === 'kept' ? shot.capture.url : null;
  useEffect(
    () => () => {
      if (keptUrl) URL.revokeObjectURL(keptUrl);
    },
    [keptUrl],
  );

  useEffect(() => {
    if (error) bodyRef.current?.focus({ preventScroll: true });
  }, [error]);

  const take = async (target: CaptureTarget) => {
    setShot({ kind: 'taking' });
    setPhase('capturing');
    await afterPaint();
    const capture = await captureRedacted(target);
    setShot(capture ? { kind: 'kept', capture } : { kind: 'none', failed: true });
    setPhase('editing');
  };

  const guest = reporter.email === null;
  const typedEmail = email.trim();
  const emailInvalid = guest && typedEmail !== '' && !isReportEmail(typedEmail);
  const titleMissing = title.trim() === '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (titleMissing || emailInvalid || shot.kind === 'taking' || phase === 'sending') return;
    setError(null);
    setPhase('sending');
    const input: BugReportInput = {
      app,
      title: title.trim(),
      pageUrl: reportPageUrl(window.location.href),
      browser: browserOf(navigator.userAgent),
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(guest && typedEmail ? { email: typedEmail.toLowerCase() } : {}),
      ...(appVersion ? { appVersion } : {}),
      ...(shot.kind === 'kept' ? { screenshot: shot.capture.screenshot } : {}),
    };
    const token = guest ? null : await reporter.getToken().catch(() => null);
    const outcome = await sendBugReport(base, input, token);
    if (outcome === 'sent' || outcome === 'queued') {
      setPhase(outcome);
      return;
    }
    setError(REFUSED[outcome] ?? REFUSED.not_saved!);
    setPhase('editing');
  };

  if (phase === 'picking')
    return (
      <ElementPicker
        touch={
          typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true
        }
        onPick={(target) => void take(target)}
        onCancel={() => setPhase('editing')}
      />
    );

  const done = phase === 'sent' || phase === 'queued';
  const replyTo = guest ? typedEmail.toLowerCase() : reporter.email;

  return (
    // Closed (its state kept here) while a whole-screen drawing is taken, so the drawing never holds it.
    <Dialog open={phase !== 'capturing'} onClose={close} titleId={titleId} phoneSheet>
      <HeroDialogHeader
        art={bugReportHeroArt}
        titleId={titleId}
        title="Report a Bug"
        subtitle="Tell us what went wrong, and we'll look into it."
        onClose={close}
      />
      {done ? (
        <>
          <div className="flex flex-col gap-2 px-6 py-5" role="status">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {phase === 'sent' ? 'Thanks. Your report is in.' : "You're offline."}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {phase === 'queued'
                ? "Your report is saved in this browser and sends itself when you're back online."
                : replyTo
                  ? `We'll email ${replyTo} when it's fixed.`
                  : 'Thanks for helping make it better.'}
            </p>
          </div>
          <DialogFooter>
            <Button size="md" variant="primary" onClick={close} autoFocus>
              Done
            </Button>
          </DialogFooter>
        </>
      ) : (
        <form onSubmit={(e) => void submit(e)} noValidate>
          <div ref={bodyRef} tabIndex={-1} className="flex flex-col gap-4 px-6 py-5 outline-none">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={fieldTitleId} className={LABEL}>
                Title
              </label>
              <TextInput
                id={fieldTitleId}
                value={title}
                maxLength={BUG_REPORT_TITLE_MAX}
                placeholder="What went wrong?"
                required
                invalid={touched && titleMissing}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
              {touched && titleMissing ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">Give the bug a title.</p>
              ) : null}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={descriptionId} className={LABEL}>
                What Happened <span className={OPTIONAL}>(Optional)</span>
              </label>
              <TextArea
                id={descriptionId}
                value={description}
                maxLength={BUG_REPORT_DESCRIPTION_MAX}
                rows={4}
                placeholder="What were you doing, and what did you expect to happen?"
                className="min-h-24 resize-y"
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span id={shotLabelId} className={LABEL}>
                Screenshot <span className={OPTIONAL}>(Optional)</span>
              </span>
              <ScreenshotField
                state={shot}
                labelId={shotLabelId}
                onPick={() => setPhase('picking')}
                onWholeScreen={() => void take('screen')}
                onRemove={() => setShot({ kind: 'none' })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={emailId} className={LABEL}>
                Email {guest ? <span className={OPTIONAL}>(Optional)</span> : null}
              </label>
              {guest ? (
                <TextInput
                  id={emailId}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  maxLength={BUG_REPORT_EMAIL_MAX}
                  placeholder="you@example.com"
                  invalid={touched && emailInvalid}
                  hintId={`${emailId}-hint`}
                  onChange={(e) => setEmail(e.target.value)}
                />
              ) : (
                <TextInput
                  id={emailId}
                  type="email"
                  value={reporter.email ?? ''}
                  readOnly
                  hintId={`${emailId}-hint`}
                  // The field's own bg-white and text colour come first in the stylesheet, so these win only as important.
                  className="!bg-slate-50 !text-slate-600 dark:!bg-slate-800/60 dark:!text-slate-300"
                />
              )}
              <p id={`${emailId}-hint`} className={HINT}>
                {touched && emailInvalid ? (
                  <span className="text-rose-600 dark:text-rose-400">
                    That doesn't look like an email address.
                  </span>
                ) : guest ? (
                  "Only to tell you when it's fixed."
                ) : (
                  "We'll email you here when it's fixed."
                )}
              </p>
            </div>
            <p className={HINT}>
              With your report: the app, this page's address, your browser and the app's version.
            </p>
            {error ? (
              <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button size="md" variant="secondary" onClick={close} disabled={phase === 'sending'}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="md"
              variant="primary"
              busy={phase === 'sending' || shot.kind === 'taking'}
            >
              {phase === 'sending' ? 'Sending…' : 'Send Report'}
            </Button>
          </DialogFooter>
        </form>
      )}
    </Dialog>
  );
}
