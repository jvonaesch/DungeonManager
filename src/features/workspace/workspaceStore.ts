import { exampleIdOf } from '../campaign/example';
import { create } from 'zustand';
import type { DockviewApi, IDockviewPanel, SerializedDockview } from 'dockview-react';
import { useCampaign, findNode } from '../campaign/campaignStore';
import { onPathEvent } from '../campaign/events';
import { displayName, isInside, rebasePath } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { useSheetUi } from '../stat-sheet/sheetUi';
import type { SheetMode } from '../settings/settingsStore';
import { useUi } from '../../app/uiStore';
import {
  EXTENSION_VIEW_COMPONENT,
  recallPhoneView,
  rememberPhoneView,
  type ExtensionViewParams,
} from '../extensions/phoneView';
import { BLANK_COMPONENT, resetHistory, trackHistory } from './tabHistory';
import { noteClosed, noteOpened } from '../commands/recents';

export { BLANK_COMPONENT };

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
  /**
   * Opens a file in the active tile, or focuses its tab if it is already open. A file that is not open yet takes
   * the place of the tile's active tab; only `newTab` (the + button, Ctrl+Shift, menus) adds a tab next to it.
   * See docs/ui/Canvas and Tiles.md#Opening files
   */
  openFile: (
    path: string,
    options?: { direction?: 'right' | 'below'; referenceGroup?: string; mode?: SheetMode; newTab?: TabOpen },
  ) => void;
  /** Adds an empty tab to the tile (the active one by default); the next file that is opened fills it. */
  addBlankTab: (groupId?: string) => void;
  /** Restores the saved layout of the current campaign (or clears the canvas). */
  restoreLayout: () => Promise<void>;
  saveLayout: () => Promise<void>;
  /** Phone layout: closes every tab but the active one. See docs/ui/Phone Layout.md#One tab */
  keepActiveTab: () => void;
  /**
   * Switching between the phone and desktop layouts keeps the file on screen: the focused desktop tab
   * becomes the phone's one tab, and the desktop layout is stored and restored on the way back (with the
   * phone's file focused).
   * See docs/ui/Phone Layout.md#Switching layouts
   */
  switchLayout: () => Promise<void>;
}

let restoring = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
let stopHistory: (() => void) | undefined;

/** Whether a click or key press asks for a new tab: Ctrl+Shift (Cmd+Shift on a Mac), always. */
/**
 * How a file opens relative to the tile's tabs: `false` replaces the active tab, `true` adds a tab and focuses it,
 * `'background'` adds a tab without switching to it (Ctrl/Cmd+click).
 */
export type TabOpen = boolean | 'background';

/** Whether a click asks for a new tab in the background: Ctrl or Cmd without Shift. */
export function wantsBackgroundTab(e: { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean }): boolean {
  return (e.ctrlKey || !!e.metaKey) && !e.shiftKey;
}

export function wantsNewTab(e: { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean }): boolean {
  return (e.ctrlKey || !!e.metaKey) && e.shiftKey;
}

export function documentPanels(api: DockviewApi | null): IDockviewPanel[] {
  return api?.panels.filter((p) => typeof (p.params as Partial<DocumentParams>)?.path === 'string') ?? [];
}

/**
 * Opens a file from a view (initiative, party) without creating a tile: in another tile when there is one (the
 * most recently added), otherwise in the view's own tile (`groupId`). Whether it replaces the tile's active tab
 * or adds a tab is up to `newTab`, like for files from the sidebar.
 * See docs/ui/Canvas and Tiles.md#Opening files
 */
export function openInOtherTile(path: string, groupId: string | undefined, newTab: TabOpen): void {
  const { api, openFile } = useWorkspace.getState();
  const other = api?.groups.filter((g) => g.id !== groupId).at(-1);
  openFile(path, { referenceGroup: other?.id ?? groupId, newTab });
}

/** Where a new tab goes in a tile: directly right of its active tab (at the end when none is active). */
export function indexAfterActive(group: { panels: readonly unknown[]; activePanel?: unknown }): number {
  const i = group.activePanel ? group.panels.indexOf(group.activePanel) : -1;
  return i >= 0 ? i + 1 : group.panels.length;
}

/** The last tab opened in the background, so several of them line up in the order they were opened. */
let lastBackground: { panelId: string; activeId: string | undefined } | undefined;

/** Index for a new tab: right of the active tab, or after earlier background tabs of the same active tab. */
function indexAfterBackground(
  group: { panels: readonly { id: string }[]; activePanel?: { id: string } },
  background: boolean,
): number {
  if (background && lastBackground && lastBackground.activeId === group.activePanel?.id) {
    const i = group.panels.findIndex((p) => p.id === lastBackground!.panelId);
    if (i >= 0) return i + 1;
  }
  return indexAfterActive(group);
}

function panelPath(panel: IDockviewPanel): string {
  return (panel.params as unknown as DocumentParams).path;
}

/** The phone layout remembers its one open file per campaign here, apart from the desktop layout. */
function phoneFileKey(): string | null {
  const { fs, kind } = useCampaign.getState();
  return fs ? `dm-phone-file:${kind}:${fs.name}` : null;
}

function isPhone(): boolean {
  return useUi.getState().phone;
}

function layoutKey(): string | null {
  const { fs, kind } = useCampaign.getState();
  if (!fs || kind === 'snapshot') return null;
  if (kind !== 'example') return `dm-layout:${fs.name}`;
  // The D&D example keeps the key it always had; the examples of extensions get their own.
  return exampleIdOf(fs.name) === 'dnd5e' ? 'dm-layout:example' : `dm-layout:example:${exampleIdOf(fs.name)}`;
}

export const useWorkspace = create<WorkspaceState>()((set, get) => ({
  api: null,

  setApi: (api) => {
    stopHistory?.();
    stopHistory = undefined;
    set({ api });
    resetHistory(api);
    if (!api) return;
    stopHistory = trackHistory(api);
    api.onDidLayoutChange(() => {
      if (restoring) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => void get().saveLayout(), 800);
    });
    api.onDidRemovePanel((panel) => {
      const path = (panel.params as Partial<DocumentParams> | undefined)?.path;
      if (path && !documentPanels(api).some((p) => panelPath(p) === path)) {
        void useDocuments.getState().unload(path);
        if (!restoring) noteClosed(path);
      }
    });
    api.onDidActivePanelChange(() => {
      const panel = api.activePanel;
      const path = (panel?.params as Partial<DocumentParams> | undefined)?.path;
      if (path && !restoring) noteOpened(path);
    });
  },

  openFile: (path, options = {}) => {
    const api = get().api;
    if (!api) return;
    if (isPhone()) {
      // One tab at a time: drop splits, close the file browser popup and remember the file for next time.
      options = { mode: options.mode };
      useUi.getState().setFilesOpen(false);
      const key = phoneFileKey();
      if (key) localStorage.setItem(key, path);
      rememberPhoneView(null);
    }
    const group = options.referenceGroup ? api.getGroup(options.referenceGroup) : api.activeGroup;
    if (!options.direction) {
      const existing = documentPanels(api).find((p) => panelPath(p) === path && (!group || p.group.id === group.id));
      const anywhere = existing ?? documentPanels(api).find((p) => panelPath(p) === path);
      if (anywhere) {
        // A background open leaves an already open tab alone.
        if (options.newTab !== 'background' || isPhone()) anywhere.api.setActive();
        if (isPhone()) get().keepActiveTab();
        return;
      }
    }
    // Without `newTab` the file takes the place of the tile's active tab (an empty tab is filled the same way).
    const active =
      !options.direction && !options.newTab && !isPhone()
        ? api.activePanel && (!group || api.activePanel.group.id === group.id)
          ? api.activePanel
          : group?.activePanel
        : undefined;
    // A replaced tab keeps its place; a new tab goes directly to the right of the tile's active tab.
    const background = options.newTab === 'background' && !isPhone();
    const index = active
      ? group?.panels?.indexOf(active)
      : !options.direction && group && !isPhone()
        ? indexAfterBackground(group, background)
        : undefined;
    const id = `doc-${Date.now().toString(36)}-${nextId++}`;
    // A mode for the new tab, e.g. edit mode for a stat sheet that was just created.
    if (options.mode) useSheetUi.getState().setMode(id, options.mode);
    api.addPanel<DocumentParams>({
      id,
      component: 'document',
      title: displayName(path),
      params: { path },
      ...(background ? { inactive: true } : {}),
      ...(group
        ? {
            position: {
              referenceGroup: group.id,
              direction: options.direction ?? 'within',
              ...(index !== undefined && index >= 0 ? { index } : {}),
            },
          }
        : {}),
    });
    if (background && group) lastBackground = { panelId: id, activeId: group.activePanel?.id };
    active?.api.close();
    if (isPhone()) get().keepActiveTab();
  },

  addBlankTab: (groupId) => {
    const api = get().api;
    if (!api || isPhone()) return;
    const group = (groupId ? api.getGroup(groupId) : undefined) ?? api.activeGroup;
    api.addPanel({
      id: `blank-${Date.now().toString(36)}-${nextId++}`,
      component: BLANK_COMPONENT,
      title: 'New tab',
      ...(group
        ? { position: { referenceGroup: group.id, direction: 'within' as const, index: indexAfterActive(group) } }
        : {}),
    });
  },

  keepActiveTab: () => {
    const api = get().api;
    if (!api) return;
    const keep = api.activePanel ?? api.panels[0];
    for (const panel of [...api.panels]) if (panel !== keep) panel.api.close();
  },

  switchLayout: async () => {
    const api = get().api;
    if (!api) return;
    if (isPhone()) {
      // Store the desktop layout first (pending changes included), so that it comes back after the phone.
      clearTimeout(saveTimer);
      await writeLayout(api);
      get().keepActiveTab();
      const kept = documentPanels(api)[0];
      const key = phoneFileKey();
      if (kept && key) localStorage.setItem(key, panelPath(kept));
      // An extension view as the one tab is remembered like a file.
      const params = api.activePanel?.params as Partial<ExtensionViewParams> | undefined;
      if (
        !kept &&
        api.activePanel?.view.contentComponent === EXTENSION_VIEW_COMPONENT &&
        params?.extensionId &&
        params.viewId
      )
        rememberPhoneView({
          extensionId: params.extensionId,
          viewId: params.viewId,
          title: api.activePanel.title ?? params.viewId,
        });
      else rememberPhoneView(null);
      return;
    }
    // Back on the desktop: the stored desktop tiles come back, with the phone's file focused (or added).
    const phoneFile = documentPanels(api).map(panelPath)[0];
    await get().restoreLayout();
    if (!phoneFile) return;
    const open = documentPanels(api).find((p) => panelPath(p) === phoneFile);
    if (open) open.api.setActive();
    else get().openFile(phoneFile, { newTab: true });
  },

  restoreLayout: async () => {
    const api = get().api;
    if (!api) return;
    restoring = true;
    try {
      api.clear();
      const { fs, kind, tree } = useCampaign.getState();
      if (!fs) return;
      if (isPhone()) {
        // The phone opens the extension view or file it showed last; otherwise the active tab of the desktop layout below.
        // A view is added even before its extension is registered: its tab says so until it is.
        const view = recallPhoneView();
        if (view) {
          api.addPanel<ExtensionViewParams>({
            id: `ext-${view.extensionId}-${view.viewId}`,
            component: EXTENSION_VIEW_COMPONENT,
            title: view.title,
            params: { extensionId: view.extensionId, viewId: view.viewId },
          });
          return;
        }
        const key = phoneFileKey();
        const last = key ? localStorage.getItem(key) : null;
        if (last && findNode(tree, last)) return get().openFile(last);
      }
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
      // Empty tabs are not kept, and neither are tabs of files that were deleted or moved outside the app.
      for (const panel of [...api.panels]) if (panel.view.contentComponent === BLANK_COMPONENT) panel.api.close();
      for (const panel of documentPanels(api)) if (!findNode(tree, panelPath(panel))) panel.api.close();
      if (isPhone()) get().keepActiveTab();
    } catch {
      api.clear();
    } finally {
      restoring = false;
      resetHistory(api);
    }
  },

  saveLayout: async () => {
    const api = get().api;
    const { fs } = useCampaign.getState();
    const key = layoutKey();
    // The phone layout never overwrites the saved desktop layout.
    if (!api || !fs || !key || isPhone()) return;
    await writeLayout(api);
  },
}));

async function writeLayout(api: DockviewApi): Promise<void> {
  const { fs, kind } = useCampaign.getState();
  const key = layoutKey();
  if (!fs || !key) return;
  const json = JSON.stringify({ version: LAYOUT_VERSION, layout: api.toJSON() }, null, 2);
  try {
    if ((kind === 'folder' || kind === 'browser') && fs.writable) await fs.writeText(LAYOUT_FILE, json + '\n');
    else localStorage.setItem(key, json);
  } catch {
    localStorage.setItem(key, json);
  }
}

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
