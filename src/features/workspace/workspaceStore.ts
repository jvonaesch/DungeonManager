import { create } from 'zustand';
import type { DockviewApi, IDockviewPanel, SerializedDockview } from 'dockview-react';
import { useCampaign, findNode } from '../campaign/campaignStore';
import { onPathEvent } from '../campaign/events';
import { displayName, isInside, rebasePath } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { useSheetUi } from '../stat-sheet/sheetUi';
import type { SheetMode } from '../settings/settingsStore';

/**
 * Tiles and tabs (dockview). Opens files as tabs and saves the layout per campaign.
 * See docs/ui/Canvas and Tiles.md
 */
export interface DocumentParams {
  path: string;
}

export const LAYOUT_FILE = '.dungeon-manager/workspace.json';
const LAYOUT_VERSION = 1;

interface WorkspaceState {
  api: DockviewApi | null;
  setApi: (api: DockviewApi | null) => void;
  /** Opens a file in the active tile, or focuses its tab if it is already open there. */
  openFile: (
    path: string,
    options?: { direction?: 'right' | 'below'; referenceGroup?: string; mode?: SheetMode },
  ) => void;
  /** Restores the saved layout of the current campaign (or clears the canvas). */
  restoreLayout: () => Promise<void>;
  saveLayout: () => Promise<void>;
}

let restoring = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;

export function documentPanels(api: DockviewApi | null): IDockviewPanel[] {
  return api?.panels.filter((p) => typeof (p.params as Partial<DocumentParams>)?.path === 'string') ?? [];
}

function panelPath(panel: IDockviewPanel): string {
  return (panel.params as unknown as DocumentParams).path;
}

function layoutKey(): string | null {
  const { fs, kind } = useCampaign.getState();
  if (!fs || kind === 'snapshot') return null;
  return kind === 'example' ? 'dm-layout:example' : `dm-layout:${fs.name}`;
}

export const useWorkspace = create<WorkspaceState>()((set, get) => ({
  api: null,

  setApi: (api) => {
    set({ api });
    if (!api) return;
    api.onDidLayoutChange(() => {
      if (restoring) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => void get().saveLayout(), 800);
    });
    api.onDidRemovePanel((panel) => {
      const path = (panel.params as Partial<DocumentParams> | undefined)?.path;
      if (path && !documentPanels(api).some((p) => panelPath(p) === path)) void useDocuments.getState().unload(path);
    });
  },

  openFile: (path, options = {}) => {
    const api = get().api;
    if (!api) return;
    const group = options.referenceGroup ? api.getGroup(options.referenceGroup) : api.activeGroup;
    if (!options.direction) {
      const existing = documentPanels(api).find((p) => panelPath(p) === path && (!group || p.group.id === group.id));
      const anywhere = existing ?? documentPanels(api).find((p) => panelPath(p) === path);
      if (anywhere) return anywhere.api.setActive();
    }
    const id = `doc-${Date.now().toString(36)}-${nextId++}`;
    // A mode for the new tab, e.g. edit mode for a stat sheet that was just created.
    if (options.mode) useSheetUi.getState().setMode(id, options.mode);
    api.addPanel<DocumentParams>({
      id,
      component: 'document',
      title: displayName(path),
      params: { path },
      ...(group ? { position: { referenceGroup: group.id, direction: options.direction ?? 'within' } } : {}),
    });
  },

  restoreLayout: async () => {
    const api = get().api;
    if (!api) return;
    restoring = true;
    try {
      api.clear();
      const { fs, kind, tree } = useCampaign.getState();
      if (!fs) return;
      let json: string | null = null;
      if (kind === 'folder' || kind === 'browser')
        json = await fs.readText(LAYOUT_FILE).then(
          (r) => r.text,
          () => null,
        );
      const key = layoutKey();
      if (!json && key) json = localStorage.getItem(key);
      if (!json) return;
      const saved = JSON.parse(json) as { version: number; layout: SerializedDockview };
      if (saved.version !== LAYOUT_VERSION) return;
      api.fromJSON(saved.layout);
      // Drop tabs of files that were deleted or moved outside the app.
      for (const panel of documentPanels(api)) if (!findNode(tree, panelPath(panel))) panel.api.close();
    } catch {
      api.clear();
    } finally {
      restoring = false;
    }
  },

  saveLayout: async () => {
    const api = get().api;
    const { fs, kind } = useCampaign.getState();
    const key = layoutKey();
    if (!api || !fs || !key) return;
    const json = JSON.stringify({ version: LAYOUT_VERSION, layout: api.toJSON() }, null, 2);
    try {
      if ((kind === 'folder' || kind === 'browser') && fs.writable) await fs.writeText(LAYOUT_FILE, json + '\n');
      else localStorage.setItem(key, json);
    } catch {
      localStorage.setItem(key, json);
    }
  },
}));

// Retitle or close tabs when files are renamed, moved or deleted in the sidebar.
onPathEvent((event) => {
  const api = useWorkspace.getState().api;
  for (const panel of documentPanels(api)) {
    const path = panelPath(panel);
    if (event.type === 'removed' && isInside(path, event.path)) panel.api.close();
    if (event.type === 'moved' && isInside(path, event.from)) {
      const to = rebasePath(path, event.from, event.to);
      panel.api.updateParameters({ path: to });
      panel.api.setTitle(displayName(to));
    }
  }
});
