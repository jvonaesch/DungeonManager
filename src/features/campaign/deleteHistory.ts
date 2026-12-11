import { findNode, useCampaign } from './campaignStore';
import { topLevel } from './selection';
import type { CampaignFs, TreeNode } from './fs/types';
import { dirname } from './fs/paths';
import { restoreLinks, snapshotLinks, type LinkSnapshot } from '../documents/references';
import { useDocuments } from '../documents/documentStore';

/**
 * Undo and redo for deleting files and folders in the sidebar: Ctrl+Z / Ctrl+Y while the sidebar has the focus.
 * Before a deletion the files are read into memory (with unsaved edits of open files) together with the links to
 * them in other files; undo writes them back. Kept in memory only, for the open campaign.
 * See docs/ui/Window Layout.md#Sidebar
 */

/** Deletions kept for undo; the oldest is forgotten first. */
export const MAX_DELETIONS = 20;

export interface DeletedItem {
  path: string;
  /** Folders to create (the item itself if it is a folder, and every folder inside), parents first. */
  dirs: string[];
  files: { path: string; data: Blob }[];
}

export interface Deletion {
  items: DeletedItem[];
  links: LinkSnapshot[];
}

let undoStack: Deletion[] = [];
let redoStack: Deletion[] = [];

export function canUndoDelete(): boolean {
  return undoStack.length > 0;
}

export function canRedoDelete(): boolean {
  return redoStack.length > 0;
}

/** Forgets every deletion (another campaign was opened). */
export function clearDeleteHistory(): void {
  undoStack = [];
  redoStack = [];
}

/** A copy of the data in memory: a Blob read from disk stops working once its file is deleted. */
async function inMemory(blob: Blob): Promise<Blob> {
  return new Blob([await blob.arrayBuffer()], { type: blob.type });
}

async function snapshotItem(fs: CampaignFs, node: TreeNode): Promise<DeletedItem> {
  const item: DeletedItem = { path: node.path, dirs: [], files: [] };
  const docs = useDocuments.getState().docs;
  const walk = async (n: TreeNode) => {
    if (n.kind === 'directory') {
      item.dirs.push(n.path);
      for (const child of n.children) await walk(child);
    } else {
      // An open file's text may hold edits that are not saved yet.
      const doc = docs[n.path];
      item.files.push({ path: n.path, data: doc ? new Blob([doc.text]) : await inMemory(await fs.readBlob(n.path)) });
    }
  };
  await walk(node);
  return item;
}

/** Reads `paths` into a deletion and deletes them. Returns null if nothing was deleted. */
async function run(paths: string[]): Promise<Deletion | null> {
  const fs = useCampaign.getState().fs;
  if (!fs?.writable) return null;
  // The whole tree, with hidden entries, so a restored folder is complete.
  const tree = await fs.readTree(true);
  const nodes = topLevel(paths).flatMap((p) => findNode(tree, p) ?? []);
  if (!nodes.length) return null;
  const removed = nodes.map((n) => n.path);
  const deletion: Deletion = {
    items: await Promise.all(nodes.map((n) => snapshotItem(fs, n))),
    links: await snapshotLinks(fs, removed),
  };
  const done: DeletedItem[] = [];
  for (const item of deletion.items) if (await useCampaign.getState().remove(item.path)) done.push(item);
  return done.length ? { ...deletion, items: done } : null;
}

/** Deletes files and folders (top-level paths only count once) so that Ctrl+Z in the sidebar brings them back. */
export async function deletePaths(paths: string[]): Promise<boolean> {
  const deletion = await run(paths);
  if (!deletion) return false;
  undoStack = [...undoStack, deletion].slice(-MAX_DELETIONS);
  redoStack = [];
  return true;
}

/** Brings back the files and folders of the last deletion and selects them. Returns whether anything changed. */
export async function undoDelete(): Promise<boolean> {
  const deletion = undoStack.at(-1);
  const fs = useCampaign.getState().fs;
  if (!deletion || !fs?.writable) return false;
  const dirs = deletion.items.flatMap((i) => i.dirs);
  const files = deletion.items.flatMap((i) => i.files);
  if (!(await useCampaign.getState().restore(dirs, files))) return false;
  undoStack = undoStack.slice(0, -1);
  redoStack = [...redoStack, deletion];
  const removed = deletion.items.map((i) => i.path);
  await restoreLinks(fs, deletion.links, removed);
  const campaign = useCampaign.getState();
  for (const path of removed) {
    const parent = dirname(path);
    if (parent) campaign.toggleExpanded(parent, true);
  }
  campaign.selectRange(removed, removed[removed.length - 1]);
  return true;
}

/** Deletes the files and folders of the last undone deletion again. */
export async function redoDelete(): Promise<boolean> {
  const last = redoStack.at(-1);
  if (!last) return false;
  const deletion = await run(last.items.map((i) => i.path));
  redoStack = redoStack.slice(0, -1);
  if (!deletion) return false;
  undoStack = [...undoStack, deletion].slice(-MAX_DELETIONS);
  return true;
}

// Deletions belong to the open campaign.
useCampaign.subscribe((state, prev) => {
  if (state.fs !== prev.fs) clearDeleteHistory();
});
