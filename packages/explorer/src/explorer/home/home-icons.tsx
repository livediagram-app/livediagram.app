// Home's dashboard's glyphs (lucide's, on their 24-unit grid): pin and unpin, the drag grip, the moves of Edit Layout
// and Reorder, Edit Layout itself, Add Widget and an added widget's Remove, Continue's arrow and Live Now's Join.

import { Glyph, lucide } from '../../ui/icons';

const PIN_PATH =
  'M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z';

export const PinIcon = lucide(<path d={PIN_PATH} />, 15);

/** A pin, filled: the item is pinned. */
export function PinnedIcon({ size = 15, className }: { size?: number; className?: string }) {
  return (
    <Glyph size={size} units={24} fill="currentColor" className={className}>
      <path d={PIN_PATH} />
    </Glyph>
  );
}

export const UnpinIcon = lucide(
  <path d="M12 17v5M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89M2 2l20 20M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11" />,
  15,
);

export const GripIcon = lucide(
  <>
    <circle cx="9" cy="5" r="1" />
    <circle cx="9" cy="12" r="1" />
    <circle cx="9" cy="19" r="1" />
    <circle cx="15" cy="5" r="1" />
    <circle cx="15" cy="12" r="1" />
    <circle cx="15" cy="19" r="1" />
  </>,
  16,
);

export const MoveUpIcon = lucide(<path d="m5 12 7-7 7 7M12 19V5" />, 14);
export const MoveDownIcon = lucide(<path d="M12 5v14M19 12l-7 7-7-7" />, 14);
export const MoveLeftIcon = lucide(<path d="m12 19-7-7 7-7M19 12H5" />, 14);
export const MoveRightIcon = lucide(<path d="M5 12h14M12 5l7 7-7 7" />, 14);

/** Move to Side (a panel opening on the right) and Move to Main (on the left). */
export const ToSideIcon = lucide(
  <>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M15 3v18M8 9l3 3-3 3" />
  </>,
  14,
);
export const ToMainIcon = lucide(
  <>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M9 3v18M16 15l-3-3 3-3" />
  </>,
  14,
);

export const LayoutIcon = lucide(
  <>
    <rect width="7" height="9" x="3" y="3" rx="1" />
    <rect width="7" height="5" x="14" y="3" rx="1" />
    <rect width="7" height="9" x="14" y="12" rx="1" />
    <rect width="7" height="5" x="3" y="16" rx="1" />
  </>,
  15,
);

export const ResetIcon = lucide(
  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5" />,
  14,
);

export const ArrowRightIcon = lucide(<path d="M5 12h14M12 5l7 7-7 7" />, 15);

export const JoinIcon = lucide(
  <>
    <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
    <rect x="2" y="6" width="14" height="12" rx="2" />
  </>,
  14,
);

export const CloseSmallIcon = lucide(<path d="M18 6 6 18M6 6l12 12" />, 12);

/** An added widget's Remove (lucide's trash-2). */
export const RemoveIcon = lucide(
  <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" />,
  14,
);

/** Add Widget (lucide's square-plus). */
export const AddWidgetIcon = lucide(
  <path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 12h8M12 8v8" />,
  14,
);
