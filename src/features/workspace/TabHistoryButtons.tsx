import type { IDockviewHeaderActionsProps } from 'dockview-react';
import { Icon } from '../../icons/Icon';
import { useUi } from '../../app/uiStore';
import { useWorkspace } from './workspaceStore';
import { goInHistory, useCanGo } from './tabHistory';

/**
 * Back and forward arrows at the top left of every tile: undo and redo the tile's tab actions (opening, replacing
 * and closing tabs), like the history of a browser. Not shown on the phone, which has one tab only.
 * See docs/ui/Canvas and Tiles.md#Tab history
 */
export function TabHistoryButtons({ group }: IDockviewHeaderActionsProps) {
  const phone = useUi((s) => s.phone);
  const canBack = useCanGo(group.id, 'back');
  const canForward = useCanGo(group.id, 'forward');
  if (phone) return null;
  const go = (direction: 'back' | 'forward') => goInHistory(useWorkspace.getState().api, group.id, direction);
  return (
    <div className="tab-history">
      <button
        type="button"
        className="icon-button icon-button--small"
        title="Back: undo the last tab change in this tile"
        aria-label="Back"
        disabled={!canBack}
        onClick={() => go('back')}
      >
        <Icon name="arrow-left" size={14} />
      </button>
      <button
        type="button"
        className="icon-button icon-button--small"
        title="Forward: redo the tab change"
        aria-label="Forward"
        disabled={!canForward}
        onClick={() => go('forward')}
      >
        <Icon name="arrow-right" size={14} />
      </button>
    </div>
  );
}
