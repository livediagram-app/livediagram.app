'use client';

// Model AI's panel (docs/specs/032-model/model-ai.md "The panel"): a popover over the Ask AI button (a bottom sheet on
// a phone) with the shared Ask box and its AI pill at its foot, on the model in focus. Each turn shows what was asked,
// the answer, what its change did, and an Undo that takes it back. A guest is asked to sign in; a Participant or a
// Viewer asks and is answered, and nothing changes.
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import {
  AnswerWith,
  AskComposer,
  answeredBy,
  askAiChoiceStore,
  askAiView,
  useAskAiChoice,
} from '@liveworkspace/ask/composer';
import { AiSignedOut, AiTryList, AiTurn } from '@liveworkspace/ask/ai-turn-views';
import { useAiSource, type AiSourceEvent } from '@liveworkspace/settings-ui/ai-source';
import { Callout } from '@liveworkspace/ui/callout';
import {
  accountDoor,
  useEditorAiScope,
} from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { requestOpenSettings } from '@liveworkspace/workbench/lib/open-settings';
import { MODEL_AI_WORDS, type ModelAiRole } from '@livedesign/api-schema';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import type { ModelEditorView } from '@/hooks/editor/useModelEditor';
import { textPartOutline } from '@/lib/model-editor/text-outline';
import { track } from '@/lib/telemetry';
import { ModelClusterPopover } from '../ModelClusterPopover';
import { modelAiHeroArt } from '../model-hero-art';
import type { DrawLetters } from './model-ai-apply';
import { modelAiThread, subscribeModelAi } from './model-ai-thread';
import { useModelAiRun } from './useModelAiRun';

type Provider = Parameters<typeof answeredBy>[0];

// The thread follows a new turn while its foot is within this of the bottom.
const FOLLOW_WITHIN_PX = 80;

export const MODEL_AI_EDIT_SUGGESTIONS = [
  'Add a hook to the back',
  'Make it 20% bigger',
  'Put my initials on the front',
] as const;
export const MODEL_AI_ASK_SUGGESTIONS = ['How big is this model?'] as const;

const openAiSettings = () => requestOpenSettings('ai');
const trackSource = (event: AiSourceEvent) =>
  event === 'opened'
    ? track('UI', 'Opened', 'AiSourceSettings')
    : track('UI', 'Added', 'AiSourceKey');
const draw: DrawLetters = async (text, font) =>
  (await textPartOutline(text, font))?.outline ?? null;

export type ModelAiPanelProps = {
  anchor: HTMLElement | null;
  view: ModelEditorView;
  onUndo: () => void;
  onClose: (restoreFocus: boolean) => void;
};

/** The popover every state of the panel stands in. */
function Frame({
  anchor,
  onClose,
  footer,
  children,
}: Pick<ModelAiPanelProps, 'anchor' | 'onClose'> & { footer?: ReactNode; children: ReactNode }) {
  return (
    <ModelClusterPopover
      anchor={anchor}
      anchorSelector="[data-model-ai]"
      art={modelAiHeroArt}
      title="Ask AI"
      subtitle="Build or change this model"
      width={400}
      footer={footer}
      onClose={onClose}
    >
      {children}
    </ModelClusterPopover>
  );
}

export function ModelAiPanel(props: ModelAiPanelProps) {
  const ctx = useEditorContext();
  if (!ctx.accountUserId)
    return (
      <Frame anchor={props.anchor} onClose={props.onClose}>
        <AiSignedOut
          marker="model-ai"
          description="Ask about this model, or tell AI what to build or change, once you are signed in."
        />
      </Frame>
    );
  const level = ctx.can.level;
  const role: ModelAiRole =
    level === 'edit' ? 'edit' : level === 'participate' ? 'participate' : 'view';
  return (
    <ModelAiSession
      {...props}
      role={role}
      ownerId={ctx.selfParticipant.id}
      designId={ctx.designId ?? ''}
    />
  );
}

function ModelAiSession({
  anchor,
  view,
  onUndo,
  onClose,
  role,
  ownerId,
  designId,
}: ModelAiPanelProps & { role: ModelAiRole; ownerId: string; designId: string }) {
  const tabId = view.tabId;
  const turns = useSyncExternalStore(
    subscribeModelAi,
    () => modelAiThread(tabId),
    () => modelAiThread(tabId),
  );
  const scope = useEditorAiScope();
  const choice = useAskAiChoice();
  const newest = turns[turns.length - 1];
  const { line, act } = useAiSource({
    request: accountDoor(),
    teamId: scope.teamId,
    failure: newest?.failure?.aiKey ?? null,
    openSettings: openAiSettings,
    track: trackSource,
  });
  const aiView = askAiView(line, choice);
  const { ask, stop, undo, clear } = useModelAiRun({
    view,
    role,
    ownerId,
    designId,
    teamId: scope.teamId,
    builtIn: aiView.using === 'built-in' && !!aiView.key,
    onUndo,
    draw,
  });
  const asking = newest?.status === 'asking';
  const editor = role === 'edit';

  const thread = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useLayoutEffect(() => {
    const el = thread.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [turns]);

  const send = (text: string) => {
    following.current = true;
    return ask(text);
  };
  const box = (
    <>
      <AskComposer
        label={editor ? 'Ask or tell AI about this model' : 'Ask about this model'}
        followUpLabel={editor ? 'Ask or tell AI more' : 'Ask more'}
        followUp={turns.length > 0}
        streaming={asking}
        onAsk={send}
        onStop={stop}
        onNewChat={turns.length > 0 ? clear : null}
        pill={
          <AnswerWith
            app="livedesign"
            view={aiView}
            manage={act}
            onPick={(next) => {
              track('UI', 'Changed', next === 'built-in' ? 'AskAiBuiltIn' : 'AskAiKey');
              askAiChoiceStore.set(next);
            }}
          />
        }
      />
      <p className="sr-only" role="status">
        {asking ? 'Working on it' : newest?.status === 'failed' ? MODEL_AI_WORDS.failed : ''}
      </p>
    </>
  );
  return (
    <Frame anchor={anchor} onClose={onClose} footer={box}>
      <div
        ref={thread}
        data-model-ai-panel=""
        data-model-ai-role={role}
        onScroll={(event) => {
          const el = event.currentTarget;
          following.current = el.scrollHeight - el.scrollTop - el.clientHeight <= FOLLOW_WITHIN_PX;
        }}
        className="-m-3 flex max-h-[min(30rem,calc(100dvh-22rem))] min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-3"
      >
        {editor ? null : (
          <Callout tone="info" size="sm" title="Only an Editor Can Change the Model">
            AI answers your questions, and changes nothing.
          </Callout>
        )}
        {turns.length === 0 ? (
          <AiTryList
            marker="model-ai"
            description={
              editor
                ? 'Ask about the model, or tell AI to add, change or remove its parts.'
                : 'Ask about this model.'
            }
            suggestions={editor ? MODEL_AI_EDIT_SUGGESTIONS : MODEL_AI_ASK_SUGGESTIONS}
            onPick={send}
          />
        ) : (
          turns.map((turn) => (
            <AiTurn
              key={turn.id}
              marker="model-ai"
              turn={turn}
              answered={answeredBy(turn.provider as Provider, undefined, line)}
              canUndo={turn === newest && turn.steps > 0 && !turn.undone}
              onUndo={() => undo(turn.id)}
              onAskAgain={() => send(turn.instruction)}
            />
          ))
        )}
      </div>
    </Frame>
  );
}
