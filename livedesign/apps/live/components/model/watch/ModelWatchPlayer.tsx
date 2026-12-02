'use client';

// 3D Watch It Built's player (docs/specs/032-model/model-pages.md "Watch It Built"): runs a topic's chapters on a copy
// of the model (model-replay), Example's cursor gliding to each real control it presses, and the player bar low over
// the view: Example's line, pause, the chapters (each replays from its start) and Your Turn, which ends it and puts
// the model back as it was. A shield holds the page while it plays; Escape ends it too.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { identityVars, lucideGlyph } from '@livedesign/ui';
import { isComposingKey } from '@liveworkspace/ui';
import { lucidePause, lucidePlay, lucideRotateCcw } from '@liveworkspace/icons/lucide';
import { RemoteCursor } from '@liveworkspace/workbench/components/canvas/RemoteCursor';
import { TourShield } from '@liveworkspace/workbench/components/tour/TourShield';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import type { Model } from '@livedesign/model-engine';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { modelReplay } from '@/lib/model-editor/model-replay';
import { modelUi } from '@/lib/model-editor/model-ui';
import { findControl, middleOf, typeInto } from './replay-dom';
import type { ModelTopic, Replay } from './topics';

// Example's colour: a collaborator's rose, so the cursor reads as a person in the room.
const EXAMPLE = '#e11d48';
const GLIDE_MS = 550;
const PlayIcon = lucideGlyph(lucidePlay, 14);
const PauseIcon = lucideGlyph(lucidePause, 14);
const ReplayIcon = lucideGlyph(lucideRotateCcw, 14);

class Stopped extends Error {}

export type ReplayEnd = 'finished' | 'skipped' | 'more';

export function ModelWatchPlayer({
  topic,
  view,
  hasMore,
  onEnded,
}: {
  topic: ModelTopic;
  view: ModelEditorView;
  hasMore: boolean;
  onEnded: (how: ReplayEnd) => void;
}) {
  const viewRef = useLatest(view);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number; pressing: boolean } | null>(null);
  const pausedRef = useLatest(paused);
  // Each run's token: a newer run (a chapter picked, the end) stops the one before at its next wait.
  const runId = useRef(0);
  const at = useRef({ x: 0, y: 0 });
  // The copy as each chapter started, so a chapter replays from where it began.
  const starts = useRef<Model[]>([]);

  const replay = useCallback(
    (token: number): Replay => {
      // Under reduced motion Example jumps and the waits are short; read as the replay starts.
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      const live = () => {
        if (token !== runId.current) throw new Stopped();
      };
      const wait = async (ms: number) => {
        let left = reduced ? Math.min(ms, 250) : ms;
        while (left > 0 || pausedRef.current) {
          live();
          await new Promise((r) => setTimeout(r, 50));
          if (!pausedRef.current) left -= 50;
        }
        live();
      };
      const glide = async (to: { x: number; y: number }) => {
        const from = { ...at.current };
        at.current = to;
        if (reduced) return setCursor({ ...to, pressing: false });
        const t0 = performance.now();
        await new Promise<void>((done) => {
          const step = (now: number) => {
            const k = Math.min(1, (now - t0) / GLIDE_MS);
            const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
            setCursor({
              x: from.x + (to.x - from.x) * e,
              y: from.y + (to.y - from.y) * e,
              pressing: false,
            });
            if (k < 1 && token === runId.current) requestAnimationFrame(step);
            else done();
          };
          requestAnimationFrame(step);
        });
        live();
      };
      const target = (name: RegExp, within?: string) =>
        findControl(name, within) ?? (within ? document.querySelector(within) : null);
      return {
        view: () => viewRef.current,
        wait,
        middle: () => {
          const el = document.querySelector(`[data-model-page="${viewRef.current.focusId}"]`);
          return el ? middleOf(el) : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        },
        point: async (name, within) => {
          const to = name instanceof RegExp ? target(name, within) : null;
          await glide(to ? middleOf(to) : name instanceof RegExp ? at.current : name);
        },
        press: async (name, within) => {
          const el = findControl(name, within);
          if (!el) return false;
          await glide(middleOf(el));
          setCursor({ ...at.current, pressing: true });
          await wait(160);
          el.click();
          setCursor({ ...at.current, pressing: false });
          return true;
        },
        type: async (label, text) => {
          const input = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
          if (!input) return;
          await glide(middleOf(input));
          for (let i = 1; i <= text.length; i++) {
            typeInto(input, text.slice(0, i));
            await wait(110);
          }
        },
      };
    },
    [pausedRef, viewRef],
  );

  const play = useCallback(
    async (from: number) => {
      const token = ++runId.current;
      const r = replay(token);
      setFinished(false);
      try {
        for (let i = from; i < topic.chapters.length; i++) {
          setIndex(i);
          const started = starts.current[i];
          if (started) modelReplay.set(started);
          else starts.current[i] = modelReplay.get()?.model ?? { parts: [] };
          await topic.chapters[i]!.run(r);
          await r.wait(500);
        }
        setFinished(true);
      } catch (e) {
        if (!(e instanceof Stopped)) setFinished(true);
      }
    },
    [replay, topic],
  );

  useEffect(() => {
    const pageId = viewRef.current.focusId;
    const whole = viewRef.current.whole;
    if (!pageId || !whole) return;
    // Put back afterwards: the plate in view and the selection the person had.
    const plate = viewRef.current.plate;
    const selected = modelUi.get().selection;
    const { plates: _plates, ...rest } = whole;
    modelReplay.start(pageId, { ...rest, parts: [] });
    modelUi.select(pageId, []);
    modelUi.showPlate(pageId, 1);
    const box = document.querySelector(`[data-model-page="${pageId}"]`);
    at.current = box ? middleOf(box) : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    void play(0);
    return () => {
      runId.current += 1;
      modelUi.openDialog(null);
      modelReplay.end();
      modelUi.showPlate(pageId, plate);
      modelUi.select(pageId, selected);
    };
  }, [play, viewRef]);

  const end = useLatest(onEnded);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isComposingKey(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      end.current('skipped');
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [end]);

  const playRef = useRef<HTMLButtonElement>(null);
  useEffect(() => playRef.current?.focus({ preventScroll: true }), []);

  if (typeof document === 'undefined') return null;
  const chapter = topic.chapters[index]!;
  return createPortal(
    <>
      <TourShield />
      <div className="pointer-events-none fixed inset-0 z-[var(--z-toast)]" data-replay-overlay="">
        <div
          role="group"
          aria-label={`Watch It Built: ${topic.title}`}
          className="pointer-events-auto absolute bottom-[7.5rem] left-1/2 flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 pb-2 pt-2.5 shadow-xl motion-safe:animate-dialog-in dark:border-slate-700 dark:bg-slate-900"
        >
          <p
            role="status"
            className="flex min-w-0 max-w-[34rem] items-start gap-2 px-1 text-sm text-slate-800 dark:text-slate-100"
          >
            <span
              aria-hidden
              className="mt-1.5 size-2 shrink-0 rounded-full"
              style={{ background: EXAMPLE }}
            />
            <span className="min-w-0">
              <span className="font-semibold">Example</span>{' '}
              <span className="text-slate-600 dark:text-slate-300">
                {finished
                  ? 'is done. Now it is your turn: your model is back as you left it.'
                  : chapter.say}
              </span>
            </span>
          </p>
          <div className="flex items-center gap-3">
            <button
              ref={playRef}
              type="button"
              aria-label={finished ? 'Replay' : paused ? 'Play' : 'Pause'}
              onClick={() => (finished ? void play(0) : setPaused((p) => !p))}
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-brand-700 text-white hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              {finished ? <ReplayIcon /> : paused ? <PlayIcon /> : <PauseIcon />}
            </button>
            <ol className="flex items-end gap-1.5">
              {topic.chapters.map((c, i) => (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={i === index ? 'step' : undefined}
                    aria-label={`Replay ${c.name}`}
                    onClick={() => {
                      setPaused(false);
                      void play(i);
                    }}
                    className={`flex w-20 cursor-pointer flex-col gap-1 rounded-md px-1 py-0.5 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${i === index && !finished ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'}`}
                  >
                    {c.name}
                    <span className="block h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <span
                        className="block h-full rounded-full bg-brand-600"
                        style={{
                          width: i < index || finished ? '100%' : i === index ? '50%' : '0%',
                        }}
                      />
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {hasMore && finished ? (
              <button
                type="button"
                onClick={() => onEnded('more')}
                className="shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                More Topics
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onEnded('finished')}
              className="shrink-0 cursor-pointer rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
            >
              Your Turn
            </button>
          </div>
        </div>
        {cursor ? (
          <>
            {cursor.pressing ? (
              <span
                aria-hidden
                className="absolute size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                style={{ left: cursor.x, top: cursor.y, borderColor: EXAMPLE }}
              />
            ) : null}
            <RemoteCursor
              cursor={{ id: 'example', name: 'Example', color: EXAMPLE, x: cursor.x, y: cursor.y }}
              zoom={1}
              paint={identityVars}
            />
          </>
        ) : null}
      </div>
    </>,
    document.body,
  );
}
