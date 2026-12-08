import { create } from 'zustand';
import { directoryOpen, supported as fsAccessSupported } from 'browser-fs-access';
import type { CampaignFs, TreeNode } from './fs/types';
import { HandleFs } from './fs/handleFs';
import { MemoryFs } from './fs/memoryFs';
import { basename, dirname, isImagePath, isInside, joinPath, rebasePath, validateName } from './fs/paths';
import { emitPathEvent } from './events';
import { ensurePermission, forgetRecent, listRecent, rememberRecent, type RecentCampaign } from './recent';
import { exampleFolder } from './example';
import { newDataFile, serializeDataFile, type DataFileType } from '../../types/dataFile';

/**
 * The open campaign: storage backend, file tree, selection and file operations.
 * See docs/concepts/Campaign Vault.md
 */
export type CampaignKind = 'folder' | 'example' | 'snapshot';

interface CampaignState {
  fs: CampaignFs | null;
  kind: CampaignKind | null;
  tree: TreeNode[];
  /** Selected file or folder; new files and folders are created next to / inside it. */
  selected: string | null;
  expanded: Record<string, true>;
  recent: RecentCampaign[];
  error: string | null;

  loadRecent: () => Promise<void>;
  openFolder: () => Promise<void>;
  openRecent: (item: RecentCampaign) => Promise<void>;
  forget: (id: string) => Promise<void>;
  openExample: (reset?: boolean) => Promise<void>;
  openFs: (fs: CampaignFs, kind: CampaignKind) => Promise<void>;
  close: () => void;
  refresh: () => Promise<boolean>;
  select: (path: string | null) => void;
  toggleExpanded: (path: string, open?: boolean) => void;
  /** Folder that "new file / new folder" act on. */
  currentFolder: () => string;
  createFolder: (parent: string, name: string) => Promise<string | null>;
  createFile: (parent: string, name: string, type: DataFileType) => Promise<string | null>;
  rename: (path: string, newName: string) => Promise<string | null>;
  move: (path: string, targetFolder: string) => Promise<string | null>;
  remove: (path: string) => Promise<boolean>;
  setError: (error: string | null) => void;
}

function findNode(nodes: TreeNode[], path: string): TreeNode | undefined {
  for (const n of nodes) {
    if (n.path === path) return n;
    if (n.kind === 'directory' && isInside(path, n.path)) return findNode(n.children, path);
  }
}

export const useCampaign = create<CampaignState>()((set, get) => {
  /** Runs a file operation, reports errors in the sidebar and refreshes the tree. */
  async function run<T>(op: (fs: CampaignFs) => Promise<T>): Promise<T | null> {
    const fs = get().fs;
    if (!fs) return null;
    if (!fs.writable) {
      set({ error: 'This campaign is read-only in this browser. Use Chrome or Edge to edit folders.' });
      return null;
    }
    try {
      const result = await op(fs);
      await get().refresh();
      return result;
    } catch (e) {
      set({ error: (e as Error).message });
      return null;
    }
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
    expanded: {},
    recent: [],
    error: null,

    loadRecent: async () => set({ recent: await listRecent() }),

    openFolder: async () => {
      try {
        if (fsAccessSupported && 'showDirectoryPicker' in window) {
          const picker = (
            window as unknown as { showDirectoryPicker: (o: object) => Promise<FileSystemDirectoryHandle> }
          ).showDirectoryPicker;
          const handle = await picker({ id: 'campaign', mode: 'readwrite' });
          set({ recent: await rememberRecent(handle) });
          await get().openFs(new HandleFs(handle), 'folder');
        } else {
          // Firefox / Safari: no folder write access. Load a read-only snapshot of the folder.
          const files = await directoryOpen({ recursive: true });
          const contents: Record<string, string | Blob> = {};
          let root = 'Campaign';
          for (const file of files) {
            const rel = (file as File & { webkitRelativePath: string }).webkitRelativePath || file.name;
            const [top, ...rest] = rel.split('/');
            root = top;
            if (!rest.length) continue;
            if (rel.endsWith('.json')) contents[rest.join('/')] = await file.text();
            else if (isImagePath(rel)) contents[rest.join('/')] = file;
          }
          await get().openFs(new MemoryFs(root, contents, false), 'snapshot');
        }
      } catch (e) {
        if ((e as Error).name !== 'AbortError') set({ error: (e as Error).message });
      }
    },

    openRecent: async (item) => {
      try {
        if (!(await ensurePermission(item.handle))) {
          set({ error: `Access to "${item.name}" was not granted.` });
          return;
        }
        set({ recent: await rememberRecent(item.handle) });
        await get().openFs(new HandleFs(item.handle), 'folder');
      } catch (e) {
        set({ error: `Could not open "${item.name}": ${(e as Error).message}` });
      }
    },

    forget: async (id) => set({ recent: await forgetRecent(id) }),

    openExample: async (reset = false) => {
      try {
        await get().openFs(new HandleFs(await exampleFolder(reset)), 'example');
      } catch (e) {
        set({ error: `Could not open the example campaign: ${(e as Error).message}` });
      }
    },

    openFs: async (fs, kind) => {
      set({ fs, kind, tree: await fs.readTree(), selected: null, expanded: {}, error: null });
    },

    close: () => set({ fs: null, kind: null, tree: [], selected: null, expanded: {} }),

    refresh: async () => {
      const fs = get().fs;
      if (!fs) return false;
      try {
        const tree = await fs.readTree();
        if (JSON.stringify(tree) === JSON.stringify(get().tree)) return false;
        const selected = get().selected;
        set({ tree, selected: selected && findNode(tree, selected) ? selected : null });
        return true;
      } catch (e) {
        set({ error: `Could not read the campaign folder: ${(e as Error).message}` });
        return false;
      }
    },

    select: (selected) => set({ selected }),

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
        set({ selected: path });
        return path;
      });
    },

    createFile: async (parent, name, type) => {
      const problem = validateName(name);
      if (problem) return (set({ error: problem }), null);
      const fileName = name.trim().toLowerCase().endsWith('.json') ? name.trim() : `${name.trim()}.json`;
      const path = joinPath(parent, fileName);
      return run(async (fs) => {
        if (await fs.exists(path)) throw new Error(`"${fileName}" already exists.`);
        await fs.writeText(path, serializeDataFile(newDataFile(type, name.trim().replace(/\.json$/i, ''))));
        expandTo(path);
        set({ selected: path });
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
        set({ selected: to, expanded: rekey(get().expanded, path, to) });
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
        set({ selected: to, expanded: rekey(get().expanded, path, to) });
        return to;
      });
    },

    remove: async (path) =>
      (await run(async (fs) => {
        await fs.remove(path);
        emitPathEvent({ type: 'removed', path });
        return true;
      })) ?? false,

    setError: (error) => set({ error }),
  };
});

function rekey(expanded: Record<string, true>, from: string, to: string): Record<string, true> {
  return Object.fromEntries(Object.keys(expanded).map((p) => [isInside(p, from) ? rebasePath(p, from, to) : p, true]));
}

export { findNode };
