'use client';

// Model AI's button (docs/specs/032-model/model-ai.md "The button"): a strip of its own right after Undo and Redo in
// a model tab's bottom-right cluster, for everyone who sees the cluster (a guest's panel asks them to sign in). The
// sparkle, and "Ask AI" beside it while the dock shows names off a phone. Its panel's code loads on the first press.
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { HoverCard, SparkleIcon } from '@liveworkspace/ui';
import { ClusterStrip } from '@liveworkspace/workbench/components/canvas/ClusterPopoverButton';
import { CLUSTER_CONTROL_REST } from '@liveworkspace/workbench/components/canvas/cluster-strip';
import { useDockNames } from '@liveworkspace/workbench/hooks/ui/useDockNames';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { loadModelAiPanel } from '@/lib/editor-deferred-code';
import { track } from '@/lib/telemetry';

const ModelAiPanel = dynamic(loadModelAiPanel, { ssr: false });

export function ModelAiButton({
  model,
  onUndo,
}: {
  model?: ModelEditorView | null;
  onUndo: () => void;
}) {
  const phone = useIsMobileViewport();
  const named = useDockNames() && !phone;
  const [open, setOpen] = useState(false);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const close = (focus: boolean) => {
    setOpen(false);
    if (focus) button?.focus();
  };
  return (
    <ClusterStrip>
      <HoverCard
        title="Ask AI"
        description="Ask about this model, or tell AI what to build or change."
        disabled={open}
      >
        <button
          ref={setButton}
          type="button"
          data-model-ai=""
          aria-label="Ask AI"
          aria-haspopup="dialog"
          aria-expanded={open}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            if (!open) track('UI', 'Opened', 'ModelAi');
            setOpen((o) => !o);
          }}
          className={`flex h-11 cursor-pointer items-center justify-center transition ${
            named ? 'gap-2 px-3.5 text-sm font-medium' : 'w-11'
          } ${
            open
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-100'
              : CLUSTER_CONTROL_REST
          }`}
        >
          <SparkleIcon size={18} />
          {named ? <span aria-hidden>Ask AI</span> : null}
        </button>
      </HoverCard>
      {open && model ? (
        <ModelAiPanel anchor={button} view={model} onUndo={onUndo} onClose={close} />
      ) : null}
    </ClusterStrip>
  );
}
