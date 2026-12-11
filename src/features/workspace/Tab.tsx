import { useEffect, useRef, useState } from 'react';
import type { IDockviewPanelHeaderProps } from 'dockview-react';
import { Icon } from '../../icons/Icon';
import { useDocuments } from '../documents/documentStore';
import { useCampaign } from '../campaign/campaignStore';
import { DRAG_TYPE } from '../campaign/actions';
import { carriesSheets, dropIntoFile, openFileType, readDropPayload, takesDrops } from './dropIntoFile';
import type { DocumentParams } from './workspaceStore';

/** Tab with rounded top corners, a close button and an unsaved-changes dot. See docs/ui/Canvas and Tiles.md#Tabs */
export function Tab({ api, params }: IDockviewPanelHeaderProps<Partial<DocumentParams>>) {
  const [title, setTitle] = useState(api.title ?? '');
  const dirty = useDocuments((s) => (params.path ? !!s.docs[params.path]?.dirty : false));
  const [dropTarget, setDropTarget] = useState(false);
  // Stat sheets, parties and member cards dropped on an initiative or party tab are added to it.
  const accepts = (types: readonly string[]) =>
    !!params.path &&
    !!useCampaign.getState().fs?.writable &&
    carriesSheets(types) &&
    takesDrops(openFileType(params.path));

  /**
   * Dragging the tab also carries its file like a sidebar row does, so it works as a handle: drop it on an
   * initiative or party row in the sidebar or on their tab header (or on a table card outside the tile layout).
   * The listener sits on the draggable element around this header, which is dockview's.
   */
  const root = useRef<HTMLDivElement>(null);
  const path = params.path;
  useEffect(() => {
    const el = root.current?.closest<HTMLElement>('.dv-tab') ?? root.current?.parentElement;
    if (!el || !path) return;
    const onDragStart = (e: DragEvent) => {
      if (!e.dataTransfer) return;
      e.dataTransfer.setData(DRAG_TYPE, path);
      e.dataTransfer.effectAllowed = 'copyMove';
    };
    el.addEventListener('dragstart', onDragStart);
    return () => el.removeEventListener('dragstart', onDragStart);
  }, [path]);

  useEffect(() => {
    const d = api.onDidTitleChange((e) => setTitle(e.title));
    return () => d.dispose();
  }, [api]);

  return (
    <div
      ref={root}
      className={`dm-tab${dropTarget ? ' dm-tab--drop' : ''}`}
      title={params.path ?? title}
      onDragOver={(e) => {
        if (!accepts(e.dataTransfer.types)) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        setDropTarget(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropTarget(false);
      }}
      onDrop={(e) => {
        setDropTarget(false);
        if (!params.path || !accepts(e.dataTransfer.types)) return;
        e.preventDefault();
        e.stopPropagation();
        void dropIntoFile(params.path, readDropPayload(e.dataTransfer));
      }}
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
