import type { IDockviewHeaderActionsProps } from 'dockview-react';
import { Icon } from '../../icons/Icon';
import { useWorkspace } from './workspaceStore';

/**
 * The + after the last tab of a tile: an element of its own in the tab bar, not part of any tab.
 * It sits in dockview's left actions slot, which CSS moves behind the tabs (`.dm-tab-add` in global.css).
 * See docs/ui/Canvas and Tiles.md#Opening files
 */
export function NewTabButton({ group }: IDockviewHeaderActionsProps) {
  return (
    <button
      type="button"
      className="dm-tab__add"
      title="New tab"
      aria-label="New tab"
      onClick={() => useWorkspace.getState().addBlankTab(group.id)}
    >
      <Icon name="plus" size={14} />
    </button>
  );
}
