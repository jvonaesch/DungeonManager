import { useEffect, useState } from 'react';
import type { IDockviewPanelHeaderProps } from 'dockview-react';
import { Icon } from '../../icons/Icon';
import { useDocuments } from '../documents/documentStore';
import type { DocumentParams } from './workspaceStore';

/** Tab with rounded top corners, a close button and an unsaved-changes dot. See docs/ui/Canvas and Tiles.md#Tabs */
export function Tab({ api, params }: IDockviewPanelHeaderProps<Partial<DocumentParams>>) {
  const [title, setTitle] = useState(api.title ?? '');
  const dirty = useDocuments((s) => (params.path ? !!s.docs[params.path]?.dirty : false));

  useEffect(() => {
    const d = api.onDidTitleChange((e) => setTitle(e.title));
    return () => d.dispose();
  }, [api]);

  return (
    <div
      className="dm-tab"
      title={params.path ?? title}
      onAuxClick={(e) => {
        // Middle click closes, like in browsers and editors.
        if (e.button === 1) api.close();
      }}
    >
      <span className="dm-tab__title">{title}</span>
      <button
        type="button"
        className={`dm-tab__close${dirty ? ' is-dirty' : ''}`}
        title="Close tab"
        aria-label={`Close ${title}`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          api.close();
        }}
      >
        <span className="dm-tab__dot" aria-hidden />
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}
