import { useSyncExternalStore } from 'react';
import type { DockviewApi } from 'dockview-react';

/** A tile's place on screen. */
export interface TileBox {
  id: string;
  top: number;
  right: number;
}

/**
 * The tile in the top right corner of the canvas: of the tiles reaching furthest right, the topmost. Its header holds
 * the button that shows the right sidebar (docs/ui/Backlinks.md). A pixel of rounding counts as the same edge.
 */
export function topRightTile(tiles: TileBox[]): string | null {
  const right = Math.max(...tiles.map((t) => t.right));
  const edge = tiles.filter((t) => t.right >= right - 1);
  edge.sort((a, b) => a.top - b.top);
  return edge[0]?.id ?? null;
}

/** Whether the tile `groupId` is the top right one; follows the layout as tiles are added, moved and resized. */
export function useIsTopRightTile(api: DockviewApi, groupId: string): boolean {
  return useSyncExternalStore(
    (changed) => {
      // Optional calls: the phone's floating tile menu and tests pass a partial API.
      const subs = [api.onDidLayoutChange?.(changed), api.onDidAddGroup?.(changed), api.onDidRemoveGroup?.(changed)];
      return () => subs.forEach((s) => s?.dispose());
    },
    () =>
      topRightTile(
        (api.groups ?? []).map((g) => {
          const box = g.element.getBoundingClientRect();
          return { id: g.id, top: box.top, right: box.right };
        }),
      ) === groupId,
  );
}
