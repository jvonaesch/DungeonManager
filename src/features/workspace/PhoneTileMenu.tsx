import { useEffect, useReducer } from 'react';
import type { IDockviewHeaderActionsProps } from 'dockview-react';
import { TileMenu } from './TileMenu';
import { useWorkspace } from './workspaceStore';

/**
 * Phone layout: the tab bar is hidden, so the tile menu (⋯, with the Edit/View switch) floats in the
 * top-right corner instead, like the buttons at the bottom. See docs/ui/Phone Layout.md#One tab
 */
export function PhoneTileMenu() {
  const api = useWorkspace((s) => s.api);
  const [, refresh] = useReducer((n: number) => n + 1, 0);

  // Re-render when the open file changes (opened, closed, renamed or moved).
  useEffect(() => {
    if (!api) return;
    const subs = [api.onDidActivePanelChange(refresh), api.onDidLayoutChange(refresh)];
    return () => subs.forEach((d) => d.dispose());
  }, [api]);

  const panel = api?.activePanel;
  if (!api || !panel) return null;
  const props = { activePanel: panel, panels: panel.group.panels, group: panel.group, containerApi: api };
  return (
    <div className="phone-tile-menu">
      <TileMenu {...(props as unknown as IDockviewHeaderActionsProps)} />
    </div>
  );
}
