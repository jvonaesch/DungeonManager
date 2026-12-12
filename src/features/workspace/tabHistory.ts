import { create } from 'zustand';
import type { DockviewApi } from 'dockview-react';
import { findNode, useCampaign } from '../campaign/campaignStore';
import { displayName } from '../campaign/fs/paths';

/**
 * Back/forward history of the tabs of every tile, like the history of a browser tab: each time tabs are opened,
 * replaced (a file taking the place of the active tab) or closed, the tile's list of tabs is stored as a step.
 * Back and forward walk through those steps. Reordering tabs and switching the active tab are not steps of their
 * own; they are folded into the next one. See docs/ui/Canvas and Tiles.md#Tab history
 */

/** Id of the component of tabs that hold no file yet (the + button). */
export const BLANK_COMPONENT = 'blank';

/** A tile's tabs at one point in time: a file path per tab, or null for an empty tab. */
export interface TabSnapshot {
  tabs: (string | null)[];
  /** Index of the active tab, -1 when the tile is empty. */
  active: number;
}

interface History {
  steps: TabSnapshot[];
  index: number;
}

const histories = new Map<string, History>();
const pending = new Set<string>();
let applying = false;
let scheduled = false;

/** Bumped on every change so the arrows re-render. */
const useRevision = create<{ rev: number }>()(() => ({ rev: 0 }));
const bump = () => useRevision.setState((s) => ({ rev: s.rev + 1 }));

export function snapshotOf(api: DockviewApi, groupId: string): TabSnapshot | null {
  const group = api.getGroup(groupId);
  if (!group) return null;
  const tabs = group.panels.map((p) => {
    const path = (p.params as { path?: unknown } | undefined)?.path;
    return typeof path === 'string' ? path : null;
  });
  return { tabs, active: group.activePanel ? group.panels.indexOf(group.activePanel) : -1 };
}

function sameTabs(a: TabSnapshot, b: TabSnapshot): boolean {
  return a.tabs.length === b.tabs.length && a.tabs.every((t, i) => t === b.tabs[i]);
}

function record(api: DockviewApi, groupId: string): void {
  const snap = snapshotOf(api, groupId);
  if (!snap) return;
  const h = histories.get(groupId);
  if (!h) {
    histories.set(groupId, { steps: [snap], index: 0 });
    return bump();
  }
  const current = h.steps[h.index]!;
  if (sameTabs(current, snap)) {
    // Only the active tab or the order changed: update the step in place.
    h.steps[h.index] = snap;
    return;
  }
  h.steps.splice(h.index + 1, h.steps.length, snap);
  h.index = h.steps.length - 1;
  bump();
}

function flush(api: DockviewApi): void {
  scheduled = false;
  for (const id of pending) record(api, id);
  pending.clear();
}

/** Marks a tile as changed; steps are recorded after the current call finishes, so a replace is one step. */
function touch(api: DockviewApi, groupId: string | undefined): void {
  if (applying || !groupId) return;
  pending.add(groupId);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => flush(api));
}

/** Starts recording for a dockview instance; call `resetHistory` after loading a layout. Returns a disposer. */
export function trackHistory(api: DockviewApi): () => void {
  const subs = [
    api.onDidAddPanel((p) => touch(api, p.group?.id)),
    api.onDidRemovePanel((p) => touch(api, p.group?.id)),
    // Remember which tab is selected in the current step, so going back to it selects that tab again.
    api.onDidActivePanelChange((e) => {
      const id = e.panel?.group?.id;
      if (applying || !id) return;
      const h = histories.get(id);
      const snap = snapshotOf(api, id);
      if (h && snap && sameTabs(h.steps[h.index]!, snap)) h.steps[h.index] = snap;
    }),
    api.onDidRemoveGroup((g) => {
      histories.delete(g.id);
      pending.delete(g.id);
      bump();
    }),
  ];
  return () => subs.forEach((s) => s.dispose());
}

/** Forgets all history and takes the current tabs of every tile as the starting point. */
export function resetHistory(api: DockviewApi | null): void {
  histories.clear();
  pending.clear();
  if (api)
    for (const group of api.groups) {
      const snap = snapshotOf(api, group.id);
      if (snap) histories.set(group.id, { steps: [snap], index: 0 });
    }
  bump();
}

export function canGo(groupId: string, direction: 'back' | 'forward'): boolean {
  const h = histories.get(groupId);
  if (!h) return false;
  return direction === 'back' ? h.index > 0 : h.index < h.steps.length - 1;
}

/** Re-renders when history changes; true when the tile can go back/forward. */
export function useCanGo(groupId: string, direction: 'back' | 'forward'): boolean {
  useRevision((s) => s.rev);
  return canGo(groupId, direction);
}

/** Moves one step through the tile's history and rebuilds its tabs. Files that no longer exist are skipped. */
export function goInHistory(api: DockviewApi | null, groupId: string, direction: 'back' | 'forward'): void {
  const h = histories.get(groupId);
  const group = api?.getGroup(groupId);
  if (!api || !h || !group || !canGo(groupId, direction)) return;
  // Pick up tab changes that are not recorded yet (reordering, the active tab) before leaving this step.
  const now = snapshotOf(api, groupId);
  if (now && sameTabs(now, h.steps[h.index]!)) h.steps[h.index] = now;
  const { tree } = useCampaign.getState();
  h.index += direction === 'back' ? -1 : 1;
  const target = h.steps[h.index]!;
  applying = true;
  try {
    const free = [...group.panels];
    const keep: (typeof free)[number][] = [];
    let activePanel: (typeof free)[number] | undefined;
    target.tabs.forEach((path, i) => {
      if (path !== null && !findNode(tree, path)) return;
      const match = free.find((p) => ((p.params as { path?: unknown } | undefined)?.path ?? null) === path);
      let panel = match;
      if (match) free.splice(free.indexOf(match), 1);
      else {
        const id = `${path === null ? 'blank' : 'doc'}-${Date.now().toString(36)}-h${i}-${Math.random().toString(36).slice(2, 6)}`;
        panel = api.addPanel(
          path === null
            ? {
                id,
                component: BLANK_COMPONENT,
                title: 'New tab',
                position: { referenceGroup: group.id, direction: 'within', index: keep.length },
              }
            : {
                id,
                component: 'document',
                title: displayName(path),
                params: { path },
                position: { referenceGroup: group.id, direction: 'within', index: keep.length },
              },
        );
      }
      keep.push(panel!);
      if (i === target.active) activePanel = panel;
    });
    for (const p of free) p.api.close();
    (activePanel ?? keep.at(-1))?.api.setActive();
  } finally {
    applying = false;
  }
  pending.delete(groupId);
  bump();
}
