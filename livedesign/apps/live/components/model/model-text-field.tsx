'use client';

// A text part's words in the Part panel (docs/specs/032-model/model-pages.md "The Part panel"): the model follows as
// they are typed, a moment after each pause, and the whole run is one step to undo, closed on Enter or leaving the
// field. While it has the caret, what is typed stays; out of it, it shows the words as they are (an undo, a peer).
import { useEffect, useRef, type Ref } from 'react';
import { isComposingKey } from '@liveworkspace/ui';

// How long after the last key the model follows, ms.
const FOLLOW_MS = 220;

export function ModelTextField({
  text,
  max,
  disabled,
  inputRef,
  onType,
  onDone,
}: {
  text: string;
  max: number;
  disabled: boolean;
  inputRef: Ref<HTMLInputElement>;
  // The words so far, drawn live; resolves once they are on the model.
  onType: (text: string) => Promise<void>;
  // The run is over: one step to undo.
  onDone: () => void;
}) {
  const field = useRef<HTMLInputElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sent = useRef(text);
  useEffect(() => {
    sent.current = text;
    const el = field.current;
    if (el && document.activeElement !== el && el.value !== text) el.value = text;
  }, [text]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const send = (value: string) => {
    const words = value.trim();
    if (!words || words === sent.current) return Promise.resolve();
    sent.current = words;
    return onType(words);
  };

  return (
    <input
      type="text"
      aria-label="Text"
      maxLength={max}
      disabled={disabled}
      defaultValue={text}
      ref={(el) => {
        field.current = el;
        if (typeof inputRef === 'function') inputRef(el);
        else if (inputRef) inputRef.current = el;
      }}
      onChange={(e) => {
        const value = e.target.value;
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void send(value), FOLLOW_MS);
      }}
      onKeyDown={(e) => {
        if (isComposingKey(e)) return;
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        e.stopPropagation();
      }}
      onBlur={(e) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        const el = e.target;
        void send(el.value).then(() => {
          onDone();
          // Emptied: the words stay as they were.
          if (!el.value.trim()) el.value = sent.current;
        });
      }}
      className="h-8 rounded-md border border-slate-200 bg-white px-2 text-sm outline-none focus:border-brand-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
    />
  );
}
