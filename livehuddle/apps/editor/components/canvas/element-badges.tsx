// On-element adornments for BoxedElementView: the remote-selector avatar
// strip (who else has this element selected). The link / note / action /
// comment indicators are ElementIndicators (docs/specs/008-canvas/element-indicators.md).
//
// Adornments scale WITH the canvas zoom (they render in canvas units, no
// counter-scaling): they used to hold their on-screen size, which at low
// zoom left a full-size pill squatting over a thumbnail-sized element.
// Below ADORNMENT_MIN_ZOOM they hide entirely — too small to read or hit,
// and an overview zoom is for shape, not affordances. Resize handles are
// deliberately NOT treated this way (element-parts.tsx): interaction
// grips need a constant hit size.
import { initialsOf } from '@/lib/identity';
import { HoverCard, GlyphDisc, IDENTITY_FILL, LockIcon, identityVars } from '@livehuddle/ui';
import { useCanvasZoom } from '@liveworkspace/workbench/components/canvas/CanvasZoomContext';
import type { RemoteSelector } from '@/lib/presence-rows';
import {
  SENT_CARD_GLYPHS,
  useSentCardIndicator,
} from '@liveworkspace/workbench/components/send-to-plan/sent-card-indicator';

// Below this canvas zoom the on-element adornments (badge pill,
// badge, remote-selector avatars) disappear entirely.
export const ADORNMENT_MIN_ZOOM = 0.4;

// What a remote selector's disc says (docs/specs/007-editor/editor-app.md "Concurrent-selection lock"): an Editor or
// Participant holds the element, a Viewer only looks at it, so their disc never claims a lock.
export function remoteSelectorCopy(s: Pick<RemoteSelector, 'name' | 'holds'>): {
  title: string;
  description: string;
} {
  return s.holds
    ? {
        title: `Locked to ${s.name}`,
        description: "Selected by them; you can't edit it right now.",
      }
    : {
        title: `Selected by ${s.name}`,
        description: "They're only viewing, so you can still edit it.",
      };
}

export function RemoteSelectorsStrip({ selectors }: { selectors: RemoteSelector[] }) {
  const zoom = useCanvasZoom();
  if (zoom < ADORNMENT_MIN_ZOOM) return null;
  // The strip lets presses through to the element, but each disc takes the pointer so its hover card can
  // open (pointer-events is inherited, so a none on the strip alone left the card unreachable). A press on a
  // disc still bubbles to the element, as a press on its corner always did.
  return (
    <div className="pointer-events-none absolute -left-1 -top-1 flex">
      {selectors.map((p, i) => (
        // Margin / z-index live on the outer wrapper so the HoverCard's
        // inline-flex span doesn't disturb the overlap stack.
        <div
          key={p.id}
          className="pointer-events-auto"
          style={{
            marginLeft: i === 0 ? 0 : -6,
            zIndex: selectors.length - i,
          }}
        >
          <HoverCard {...remoteSelectorCopy(p)}>
            <GlyphDisc
              size={20}
              as="div"
              aria-label={remoteSelectorCopy(p).title}
              style={identityVars(p.color)}
              className={`border border-white text-[9px] font-semibold text-white shadow-sm ${IDENTITY_FILL}`}
            >
              {initialsOf(p.name)}
            </GlyphDisc>
          </HoverCard>
        </div>
      ))}
    </div>
  );
}

// A sticky's sent card (liveworkspace/docs/specs/004-index/send-to-plan.md "The chip"; docs/specs/013-workspace/
// send-to-plan.md): a disc at its top right corner, the plan glyph or a tick once the card is done, opening the card in
// liveplanner. Never takes the canvas's selection or drag.
export function SentCardBadge({ elementId }: { elementId: string }) {
  const zoom = useCanvasZoom();
  const card = useSentCardIndicator(elementId);
  if (!card || zoom < ADORNMENT_MIN_ZOOM) return null;
  const Glyph = SENT_CARD_GLYPHS[card.done ? 'card-done' : 'card'];
  return (
    <div className="absolute -right-2 -top-2" data-sent-card="">
      <HoverCard title={card.title} description={`${card.where}. Opens in liveplanner.`}>
        <button
          type="button"
          aria-label={`Open the card “${card.title}”${card.done ? ', done' : ''}, ${card.where}, in liveplanner`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            card.onOpen();
          }}
          className={`flex size-6 cursor-pointer items-center justify-center rounded-full border shadow-sm transition ${
            card.done
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-900 dark:text-emerald-200'
              : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          <Glyph size={13} />
        </button>
      </HoverCard>
    </div>
  );
}

// The padlock on a locked element (docs/specs/008-canvas/element-locking.md "Finding and unlocking it"): at its
// top-left corner, shown only while the pointer is over the element, never pressed (a press on a locked element is
// the canvas's). Held at its on-screen size whatever the zoom, unlike the adornments above: a locked lawn is most
// often met zoomed out, which is exactly when the reason a press passed through needs saying.
export function LockedMark() {
  const zoom = useCanvasZoom();
  return (
    <span
      data-locked-mark=""
      aria-hidden
      className="pointer-events-none absolute left-1 top-1 z-[1] flex h-5 w-5 origin-top-left items-center justify-center rounded-full bg-white/90 text-slate-600 opacity-0 shadow-sm ring-1 ring-slate-900/10 transition-opacity duration-150 group-hover/el:opacity-100 motion-reduce:transition-none dark:bg-slate-900/90 dark:text-slate-300 dark:ring-white/10"
      style={{ transform: `scale(${1 / Math.max(zoom, 0.05)})` }}
    >
      <LockIcon size={12} />
    </span>
  );
}
