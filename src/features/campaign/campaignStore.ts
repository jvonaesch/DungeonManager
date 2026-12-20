import { create } from 'zustand';
import { directoryOpen, supported as fsAccessSupported } from 'browser-fs-access';
import type { CampaignFs, TreeNode } from './fs/types';
import { HandleFs } from './fs/handleFs';
import { MemoryFs } from './fs/memoryFs';
import { NativeFs, type NativeFolder } from './fs/nativeFs';
import { CampaignFolder, isCancelled } from './fs/nativeFolder';
import { forgetNativeRecent, listNativeRecent, rememberNativeRecent, type NativeRecent } from './nativeRecent';
import { isNativeApp } from '../../app/pwa/native';
import { basename, dirname, isInside, joinPath, rebasePath, validateName } from './fs/paths';
import { emitPathEvent } from './events';
import { toggled, topLevel } from './selection';
import {
  ensurePermission,
  forgetRecent,
  hasPermission,
  listRecent,
  loadOpenCampaign,
  rememberOpenCampaign,
  rememberRecent,
  type OpenCampaign,
  type RecentCampaign,
} from './recent';
import { DND5E_EXAMPLE, exampleFolder, type ExampleId } from './example';
import {
  CAMPAIGN_CONFIG_FILE,
  LEGACY_SYSTEM,
  newCampaignConfig,
  serializeCampaignConfig,
} from '../../systems/campaignConfig';
import { fallbackHint, folderLimitReason, folderSupport } from './browserSupport';
import {
  browserCopy,
  copyCampaign,
  copyFiles,
  createBrowserCampaign,
  importCampaignZip,
  createBrowserCopy,
  deleteBrowserCopy,
  exportCampaign,
  listBrowserCopies,
  readPickedFolder,
  saveCampaignTo,
  saveFolderName,
} from './browserCopies';
import {
  newDataFile,
  serializeDataFile,
  type DataFile,
  type DataFileType,
  type NewFileKind,
} from '../../types/dataFile';

/**
 * The open campaign: storage backend, file tree, selection and file operations.
 * See docs/concepts/Campaign Vault.md
 */
/** folder: on disk; browser: a copy in this browser's storage; example; snapshot: read-only. */
export type CampaignKind = 'folder' | 'browser' | 'example' | 'snapshot';

interface CampaignState {
  fs: CampaignFs | null;
  kind: CampaignKind | null;
  tree: TreeNode[];
  /** Selected file or folder; new files and folders are created next to / inside it. */
  selected: string | null;
  /**
   * All selected rows (Ctrl/Cmd+click, Shift+click), `selected` included; just `[selected]` normally.
   * See docs/ui/Window Layout.md#Sidebar
   */
  selection: string[];
  /** Where a Shift+click range starts: the row last clicked without Shift. */
  anchor: string | null;
  expanded: Record<string, true>;
  recent: RecentCampaign[];
  /** Recent campaign folders in the Android app (see nativeRecent.ts). */
  nativeRecent: NativeRecent[];
  /** Campaigns copied into this browser's storage (see browserCopies.ts). */
  browserCopies: string[];
  /**
   * The folder that was open last time, when the browser wants a click before giving access again
   * (see `restoreLast`). Shown as "Continue with …" in the picker.
   */
  resume: FileSystemDirectoryHandle | null;
  error: string | null;

  loadRecent: () => Promise<void>;
  openFolder: () => Promise<void>;
  openRecent: (item: RecentCampaign) => Promise<void>;
  forget: (id: string) => Promise<void>;
  /** Android app: opens a recent folder again (access is kept, no prompt). */
  openNativeRecent: (item: NativeRecent) => Promise<void>;
  /** Android app: removes a folder from Recent and gives up the kept access to it. */
  forgetNative: (id: string) => Promise<void>;
  openBrowserCopy: (name: string) => Promise<void>;
  deleteBrowserCopy: (name: string) => Promise<void>;
  /**
   * Creates a new, empty campaign in this browser's storage and opens it. Returns false if the name is invalid.
   * A game system other than D&D 5e is written to `.dungeon-manager/campaign.json` (see Game Systems).
   */
  createCampaign: (name: string, system?: string) => Promise<boolean>;
  /** Creates a browser campaign from a .zip archive (what *Export as .zip* writes) and opens it. */
  importZip: (file: File) => Promise<boolean>;
  /** The open browser copy or example can be saved to a real folder (the browser has a folder picker). */
  canSaveAs: () => boolean;
  /**
   * Asks for a folder, writes the open browser copy or example campaign there and opens that folder instead.
   * Returns the campaign that was open before, or null if nothing was saved.
   */
  saveAs: () => Promise<{ name: string; kind: CampaignKind } | null>;
  /** Downloads the open campaign as a .zip. */
  exportZip: () => Promise<void>;
  /** Opens a bundled example (the D&D 5e one unless `id` says otherwise); `reset` writes its files again first. */
  openExample: (reset?: boolean, id?: ExampleId) => Promise<void>;
  /** Shows a campaign; `reopen` says how to open it again on the next start (nothing: it isn't reopened). */
  openFs: (fs: CampaignFs, kind: CampaignKind, reopen?: OpenCampaign) => Promise<void>;
  /** On start: opens the campaign that was open last time, if it can be opened without asking. */
  restoreLast: () => Promise<void>;
  /** Opens the folder in `resume` (asks for access; needs a click). */
  resumeLast: () => Promise<void>;
  close: () => void;
  refresh: () => Promise<boolean>;
  /**
   * Refreshes the tree for the campaign watcher and returns the files that disappeared since the last read: deleted
   * (or renamed) outside the app. Empty when a file operation of the app ran meanwhile, so the app's own moves and
   * deletions are never mistaken for outside ones.
   */
  refreshOutside: () => Promise<string[]>;
  /** Selects just this row (or nothing). */
  select: (path: string | null) => void;
  /** Ctrl/Cmd+click: adds the row to the selection or takes it out. */
  toggleSelect: (path: string) => void;
  /** Shift+click: selects `paths` (the range from the anchor) with `target` as the current row. */
  selectRange: (paths: string[], target: string) => void;
  toggleExpanded: (path: string, open?: boolean) => void;
  /** Folder that "new file / new folder" act on. */
  currentFolder: () => string;
  createFolder: (parent: string, name: string) => Promise<string | null>;
  /** Creates a data file; `content` replaces the empty file of that type (its `name` is set to the file name). */
  createFile: (parent: string, name: string, type: NewFileKind, content?: DataFile) => Promise<string | null>;
  /**
   * Writes a new data file with the given content (e.g. an SRD import). The name gets a number if taken:
   * "Goblin.json", "Goblin 2.json", …
   */
  createFileWith: (parent: string, name: string, data: DataFile) => Promise<string | null>;
  rename: (path: string, newName: string) => Promise<string | null>;
  move: (path: string, targetFolder: string) => Promise<string | null>;
  /** Moves several files and folders into a folder and selects them there. Returns the new paths. */
  moveMany: (paths: string[], targetFolder: string) => Promise<string[]>;
  remove: (path: string) => Promise<boolean>;
  setError: (error: string | null) => void;
  /** Writes deleted folders and files back (undo of a deletion, see deleteHistory.ts). Returns false if it failed. */
  restore: (dirs: string[], files: { path: string; data: Blob }[]) => Promise<boolean>;
}

function findNode(nodes: TreeNode[], path: string): TreeNode | undefined {
  for (const n of nodes) {
    if (n.path === path) return n;
    if (n.kind === 'directory' && isInside(path, n.path)) return findNode(n.children, path);
  }
}

function filePaths(nodes: TreeNode[]): string[] {
  return nodes.flatMap((n) => (n.kind === 'directory' ? filePaths(n.children) : [n.path]));
}

export const useCampaign = create<CampaignState>()((set, get) => {
  /** File operations of the app started so far, and how many still run (see `refreshOutside`). */
  let opsStarted = 0;
  let opsRunning = 0;

  /** Runs a file operation, reports errors in the sidebar and refreshes the tree. */
  async function run<T>(op: (fs: CampaignFs) => Promise<T>): Promise<T | null> {
    const fs = get().fs;
    if (!fs) return null;
    if (!fs.writable) {
      set({ error: `This campaign is read-only. ${folderLimitReason() ?? ''} ${fallbackHint()}`.trim() });
      return null;
    }
    opsStarted++;
    opsRunning++;
    try {
      const result = await op(fs);
      await get().refresh();
      return result;
    } catch (e) {
      set({ error: (e as Error).message });
      return null;
    } finally {
      opsRunning--;
    }
  }

  /** Opens a folder picked in the Android app and remembers it in Recent. */
  async function openNative(folder: NativeFolder) {
    const fs = new NativeFs(CampaignFolder, folder);
    set({ nativeRecent: await rememberNativeRecent(fs.folder) });
    await get().openFs(fs, 'folder', {
      kind: 'native',
      folder: { uri: folder.uri, name: folder.name, base: folder.base ?? '' },
    });
  }

  function expandTo(path: string) {
    const expanded = { ...get().expanded };
    for (let d = dirname(path); d; d = dirname(d)) expanded[d] = true;
    set({ expanded });
  }

  return {
    fs: null,
    kind: null,
    tree: [],
    selected: null,
    selection: [],
    anchor: null,
    expanded: {},
    recent: [],
    nativeRecent: [],
    browserCopies: [],
    resume: null,
    error: null,

    loadRecent: async () => {
      const [recent, browserCopies, nativeRecent] = await Promise.all([
        listRecent(),
        listBrowserCopies(),
        isNativeApp() ? listNativeRecent() : [],
      ]);
      set({ recent, browserCopies, nativeRecent });
    },

    openFolder: async () => {
      try {
        if (isNativeApp()) {
          // Android app: the system folder picker (Storage Access Framework), see nativeFolder.ts.
          await openNative(await CampaignFolder.pickFolder());
          return;
        }
        const support = folderSupport();
        if (fsAccessSupported && support === 'folder') {
          const picker = (
            window as unknown as { showDirectoryPicker: (o: object) => Promise<FileSystemDirectoryHandle> }
          ).showDirectoryPicker;
          const handle = await picker({ id: 'campaign', mode: 'readwrite' });
          set({ recent: await rememberRecent(handle) });
          await get().openFs(new HandleFs(handle), 'folder', { kind: 'folder', handle });
        } else {
          // Firefox / Safari: no folder write access. Read the folder once, then either copy it into
          // this browser's storage to edit it there, or open a read-only snapshot.
          const picked = await directoryOpen({ recursive: true });
          const { name, files } = await readPickedFolder(picked as File[]);
          if (support === 'browser-copy') {
            const target = new HandleFs(await createBrowserCopy(name));
            await copyFiles(target, files);
            set({ browserCopies: await listBrowserCopies() });
            await get().openFs(target, 'browser', { kind: 'browser', name: target.name });
          } else {
            await get().openFs(new MemoryFs(name, files, false), 'snapshot');
          }
        }
      } catch (e) {
        if ((e as Error).name !== 'AbortError' && !isCancelled(e)) set({ error: (e as Error).message });
      }
    },

    openRecent: async (item) => {
      try {
        if (!(await ensurePermission(item.handle))) {
          set({ error: `Access to "${item.name}" was not granted.` });
          return;
        }
        set({ recent: await rememberRecent(item.handle) });
        await get().openFs(new HandleFs(item.handle), 'folder', { kind: 'folder', handle: item.handle });
      } catch (e) {
        set({ error: `Could not open "${item.name}": ${(e as Error).message}` });
      }
    },

    forget: async (id) => set({ recent: await forgetRecent(id) }),

    openNativeRecent: async (item) => {
      try {
        if (!(await CampaignFolder.hasAccess({ uri: item.uri })).granted) {
          set({
            error: `"${item.name}" is no longer available (moved, deleted or access removed). Open the folder again.`,
          });
          return;
        }
        await openNative(item);
      } catch (e) {
        set({ error: `Could not open "${item.name}": ${(e as Error).message}` });
      }
    },

    forgetNative: async (id) => {
      const { list, uri, shared } = await forgetNativeRecent(id);
      const open = get().fs;
      const inUse = open instanceof NativeFs && open.folder.uri === uri;
      if (uri && !shared && !inUse) await CampaignFolder.release({ uri }).catch(() => undefined);
      set({ nativeRecent: list });
    },

    openBrowserCopy: async (name) => {
      try {
        await get().openFs(new HandleFs(await browserCopy(name)), 'browser', { kind: 'browser', name });
      } catch (e) {
        set({ error: `Could not open "${name}": ${(e as Error).message}` });
      }
    },

    deleteBrowserCopy: async (name) => {
      try {
        if (get().kind === 'browser' && get().fs?.name === name) get().close();
        await deleteBrowserCopy(name);
      } catch (e) {
        set({ error: `Could not delete "${name}": ${(e as Error).message}` });
      }
      set({ browserCopies: await listBrowserCopies() });
    },

    createCampaign: async (name, system = LEGACY_SYSTEM) => {
      const problem = validateName(name);
      if (problem) return (set({ error: problem }), false);
      try {
        const fs = new HandleFs(await createBrowserCampaign(name.trim()));
        if (system !== LEGACY_SYSTEM)
          await fs.writeText(CAMPAIGN_CONFIG_FILE, serializeCampaignConfig(newCampaignConfig(system)));
        set({ browserCopies: await listBrowserCopies() });
        await get().openFs(fs, 'browser', { kind: 'browser', name: fs.name });
        return true;
      } catch (e) {
        set({ error: `Could not create the campaign: ${(e as Error).message}` });
        return false;
      }
    },

    importZip: async (file) => {
      try {
        const fs = new HandleFs(await importCampaignZip(file));
        set({ browserCopies: await listBrowserCopies() });
        await get().openFs(fs, 'browser', { kind: 'browser', name: fs.name });
        return true;
      } catch (e) {
        set({ error: `Could not import the .zip: ${(e as Error).message}` });
        return false;
      }
    },

    canSaveAs: () => {
      const kind = get().kind;
      return (kind === 'browser' || kind === 'example') && folderSupport() === 'folder';
    },

    saveAs: async () => {
      const { fs, kind } = get();
      if (!fs || !kind || !get().canSaveAs()) return null;
      try {
        if (isNativeApp()) {
          const picked = await CampaignFolder.pickFolder();
          const { entries } = await CampaignFolder.readTree({ uri: picked.uri, path: '' });
          const base =
            saveFolderName(
              fs.name,
              entries.map((e) => e.name),
            ) ?? '';
          const target = new NativeFs(CampaignFolder, { ...picked, base });
          await copyCampaign(fs, target);
          await openNative(target.folder);
          return { name: fs.name, kind };
        }
        const picker = (window as unknown as { showDirectoryPicker: (o: object) => Promise<FileSystemDirectoryHandle> })
          .showDirectoryPicker;
        const picked = await picker({ id: 'campaign-save', mode: 'readwrite', startIn: 'documents' });
        const handle = await saveCampaignTo(fs, picked);
        set({ recent: await rememberRecent(handle) });
        await get().openFs(new HandleFs(handle), 'folder', { kind: 'folder', handle });
        return { name: fs.name, kind };
      } catch (e) {
        if ((e as Error).name !== 'AbortError' && !isCancelled(e))
          set({ error: `Save as failed: ${(e as Error).message}` });
        return null;
      }
    },

    exportZip: async () => {
      const fs = get().fs;
      if (!fs) return;
      try {
        await exportCampaign(fs);
      } catch (e) {
        if ((e as Error).name !== 'AbortError' && !isCancelled(e))
          set({ error: `Export failed: ${(e as Error).message}` });
      }
    },

    openExample: async (reset = false, id = DND5E_EXAMPLE) => {
      try {
        await get().openFs(new HandleFs(await exampleFolder(reset, id)), 'example', {
          kind: 'example',
          ...(id === DND5E_EXAMPLE ? {} : { example: id }),
        });
      } catch (e) {
        set({ error: `Could not open the example campaign: ${(e as Error).message}` });
      }
    },

    openFs: async (fs, kind, reopen) => {
      set({ fs, kind, tree: await fs.readTree(), ...only(null), expanded: {}, resume: null, error: null });
      await rememberOpenCampaign(reopen ?? null);
    },

    restoreLast: async () => {
      const last = await loadOpenCampaign();
      if (!last || get().fs) return;
      try {
        let fs: CampaignFs;
        if (last.kind === 'folder') {
          if (!(await hasPermission(last.handle))) return set({ resume: last.handle });
          fs = new HandleFs(last.handle);
        } else if (last.kind === 'native') {
          if (!isNativeApp() || !(await CampaignFolder.hasAccess({ uri: last.folder.uri })).granted) {
            await rememberOpenCampaign(null);
            return;
          }
          fs = new NativeFs(CampaignFolder, last.folder);
        } else if (last.kind === 'browser') fs = new HandleFs(await browserCopy(last.name));
        else fs = new HandleFs(await exampleFolder(false, last.example));
        const tree = await fs.readTree();
        // Something else was opened meanwhile (e.g. a click while this was loading): leave it.
        if (get().fs) return;
        set({
          fs,
          kind: last.kind === 'native' ? 'folder' : last.kind,
          tree,
          ...only(null),
          expanded: {},
          resume: null,
          error: null,
        });
      } catch {
        // Moved, deleted or no longer accessible: start with the picker as usual.
        await rememberOpenCampaign(null);
      }
    },

    resumeLast: async () => {
      const handle = get().resume;
      if (!handle) return;
      await get().openRecent({ id: '', name: handle.name, handle, openedAt: 0 });
    },

    close: () => {
      set({ fs: null, kind: null, tree: [], ...only(null), expanded: {} });
      void rememberOpenCampaign(null);
    },

    refresh: async () => {
      const fs = get().fs;
      if (!fs) return false;
      try {
        const tree = await fs.readTree();
        if (JSON.stringify(tree) === JSON.stringify(get().tree)) return false;
        const { selected, selection, anchor } = get();
        const exists = (p: string | null) => !!p && !!findNode(tree, p);
        set({
          tree,
          selected: exists(selected) ? selected : null,
          selection: selection.filter(exists),
          anchor: exists(anchor) ? anchor : null,
        });
        return true;
      } catch (e) {
        set({ error: `Could not read the campaign folder: ${(e as Error).message}` });
        return false;
      }
    },

    refreshOutside: async () => {
      const { fs, tree } = get();
      const started = opsStarted;
      if (!fs || opsRunning || !(await get().refresh())) return [];
      // Another campaign was opened, or the app moved or deleted files meanwhile.
      if (get().fs !== fs || opsRunning || opsStarted !== started) return [];
      const now = new Set(filePaths(get().tree));
      return filePaths(tree).filter((p) => !now.has(p));
    },

    select: (selected) => set(only(selected)),

    toggleSelect: (path) => {
      const selection = toggled(get().selection, path);
      const selected = selection.includes(path) ? path : (selection[selection.length - 1] ?? null);
      set({ selection, selected, anchor: path });
    },

    selectRange: (paths, target) => set({ selection: paths, selected: target, anchor: get().anchor ?? target }),

    toggleExpanded: (path, open) => {
      const expanded = { ...get().expanded };
      if (open ?? !expanded[path]) expanded[path] = true;
      else delete expanded[path];
      set({ expanded });
    },

    currentFolder: () => {
      const { selected, tree } = get();
      if (!selected) return '';
      const node = findNode(tree, selected);
      return node?.kind === 'directory' ? node.path : dirname(selected);
    },

    createFolder: async (parent, name) => {
      const problem = validateName(name);
      if (problem) return (set({ error: problem }), null);
      const path = joinPath(parent, name.trim());
      return run(async (fs) => {
        if (await fs.exists(path)) throw new Error(`"${name.trim()}" already exists.`);
        await fs.createDirectory(path);
        expandTo(path + '/x');
        set(only(path));
        return path;
      });
    },

    createFile: async (parent, name, type, content) => {
      const problem = validateName(name);
      if (problem) return (set({ error: problem }), null);
      // Texts are markdown files (`.md`, empty to start with); everything else is a JSON data file.
      const ext = type === 'text' ? '.md' : '.json';
      const own = type === 'text' ? /\.(md|markdown)$/i : /\.json$/i;
      const fileName = own.test(name.trim()) ? name.trim() : `${name.trim()}${ext}`;
      const path = joinPath(parent, fileName);
      return run(async (fs) => {
        if (await fs.exists(path)) throw new Error(`"${fileName}" already exists.`);
        const title = name.trim().replace(own, '');
        await fs.writeText(
          path,
          type === 'text'
            ? ''
            : serializeDataFile(content ? { ...content, name: title } : newDataFile(type as DataFileType, title)),
        );
        expandTo(path);
        set(only(path));
        return path;
      });
    },

    createFileWith: async (parent, name, data) => {
      const base =
        name
          .trim()
          .replace(/\.json$/i, '')
          .replace(/[\\/:*?"<>|]/g, '-') || 'Untitled';
      const problem = validateName(base);
      if (problem) return (set({ error: problem }), null);
      return run(async (fs) => {
        let path = joinPath(parent, `${base}.json`);
        for (let n = 2; await fs.exists(path); n++) path = joinPath(parent, `${base} ${n}.json`);
        await fs.writeText(path, serializeDataFile(data));
        expandTo(path);
        set(only(path));
        return path;
      });
    },

    rename: async (path, newName) => {
      const problem = validateName(newName);
      if (problem) return (set({ error: problem }), null);
      const node = findNode(get().tree, path);
      let name = newName.trim();
      if (node?.kind === 'file' && !/\.[^.]+$/.test(name)) name += basename(path).match(/\.[^.]+$/)?.[0] ?? '';
      const to = joinPath(dirname(path), name);
      if (to === path) return path;
      return run(async (fs) => {
        await fs.move(path, to);
        emitPathEvent({ type: 'moved', from: path, to });
        set({ ...only(to), expanded: rekey(get().expanded, path, to) });
        return to;
      });
    },

    move: async (path, targetFolder) => {
      const to = joinPath(targetFolder, basename(path));
      if (to === path || dirname(path) === targetFolder) return path;
      if (isInside(targetFolder, path)) return (set({ error: 'A folder cannot be moved into itself.' }), null);
      return run(async (fs) => {
        await fs.move(path, to);
        emitPathEvent({ type: 'moved', from: path, to });
        expandTo(to);
        set({ ...only(to), expanded: rekey(get().expanded, path, to) });
        return to;
      });
    },

    moveMany: async (paths, targetFolder) => {
      const moved: string[] = [];
      for (const path of topLevel(paths)) {
        if (isInside(targetFolder, path)) continue;
        const to = await get().move(path, targetFolder);
        if (to) moved.push(to);
      }
      if (moved.length > 1) set({ selection: moved, selected: moved[moved.length - 1], anchor: moved[0] });
      return moved;
    },

    remove: async (path) =>
      (await run(async (fs) => {
        await fs.remove(path);
        emitPathEvent({ type: 'removed', path });
        return true;
      })) ?? false,

    setError: (error) => set({ error }),

    restore: async (dirs, files) =>
      (await run(async (fs) => {
        for (const dir of dirs) await fs.createDirectory(dir);
        for (const file of files) await fs.writeBlob(file.path, file.data);
        return true;
      })) ?? false,
  };
});

/** Selection state with just this row selected. */
function only(path: string | null) {
  return { selected: path, selection: path ? [path] : [], anchor: path };
}

function rekey(expanded: Record<string, true>, from: string, to: string): Record<string, true> {
  return Object.fromEntries(Object.keys(expanded).map((p) => [isInside(p, from) ? rebasePath(p, from, to) : p, true]));
}

export { findNode };
