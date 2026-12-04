'use client';

// One widget a person added (one-explorer.md "Widgets you add"), by its layout id: My Cards, a Folder or Ask
// Knowledge. Its own chunk, so the three stay out of the Explorer's first load until one is on Home.

import type { ReactNode } from 'react';
import { addedWidgetOf, type HomeWidgetId } from '@liveworkspace/index-client';
import AskKnowledgeWidget from './AskKnowledgeWidget';
import FolderWidget from './FolderWidget';
import MyCardsWidget from './MyCardsWidget';
import type { Look } from './RecentWidget';

export default function AddedWidget({
  id,
  onChange,
  onRemove,
  ...shared
}: {
  id: HomeWidgetId;
  look: Look;
  editBar?: ReactNode;
  steady?: boolean;
  className?: string;
  /** Change Folder or Change Knowledgebase: the picker for this widget's kind, on its current choice. */
  onChange: (kind: 'folder' | 'knowledge', current: string) => void;
  onRemove: () => void;
}) {
  const added = addedWidgetOf(id);
  if (!added) return null;
  if (added.kind === 'cards') return <MyCardsWidget {...shared} />;
  const target = added.target!;
  return added.kind === 'folder' ? (
    <FolderWidget
      {...shared}
      folderId={target}
      onChange={() => onChange('folder', target)}
      onRemove={onRemove}
    />
  ) : (
    <AskKnowledgeWidget
      {...shared}
      kbId={target}
      onChange={() => onChange('knowledge', target)}
      onRemove={onRemove}
    />
  );
}
