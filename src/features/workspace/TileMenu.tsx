import type { IDockviewHeaderActionsProps } from 'dockview-react';
import { Icon } from '../../icons/Icon';
import { openMenu } from '../../app/menu/menuStore';
import { useWorkspace, type DocumentParams } from './workspaceStore';

/** Tile controls in the top-right corner of every tile. See docs/ui/Canvas and Tiles.md#Tile menu */
export function TileMenu({ group, activePanel, panels, containerApi }: IDockviewHeaderActionsProps) {
  const path = (activePanel?.params as Partial<DocumentParams> | undefined)?.path;
  const split = (direction: 'right' | 'below') =>
    path && useWorkspace.getState().openFile(path, { direction, referenceGroup: group.id });

  return (
    <div className="tile-actions">
      <button
        type="button"
        className="icon-button icon-button--small"
        title="Tile options"
        onClick={(e) =>
          openMenu(
            e.currentTarget,
            [
              { label: 'Split right', icon: 'split-right', disabled: !path, onSelect: () => split('right') },
              { label: 'Split down', icon: 'split-down', disabled: !path, onSelect: () => split('below') },
              'separator',
              {
                label: 'Close other tabs',
                disabled: panels.length < 2,
                onSelect: () => panels.filter((p) => p !== activePanel).forEach((p) => p.api.close()),
              },
              { label: 'Close tile', icon: 'close', onSelect: () => containerApi.removeGroup(group) },
            ],
            'Tile options',
          )
        }
      >
        <Icon name="more" size={16} label="Tile options" />
      </button>
    </div>
  );
}
