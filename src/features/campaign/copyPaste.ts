import { findNode, useCampaign } from './campaignStore';
import { topLevel } from './selection';
import { basename, isInside, joinPath } from './fs/paths';
import type { CampaignFs, TreeNode } from './fs/types';

/**
 * Copy and paste of files and folders in the sidebar (Ctrl/Cmd+C, Ctrl/Cmd+V and the context menu).
 * The clipboard holds paths and lives in memory only. See docs/ui/Window Layout.md#Sidebar
 */
let clipboard: string[] = [];
/** Cut items are moved by the paste instead of copied. */
let cut = false;

/** Remembers the top-level items of `paths` for a later paste. */
export function copyItems(paths: string[]): void {
  clipboard = topLevel(paths);
  cut = false;
}

/** Like copy, but the paste moves the items. */
export function cutItems(paths: string[]): void {
  clipboard = topLevel(paths);
  cut = true;
}

export function hasCopied(): boolean {
  return clipboard.length > 0;
}

export function clearCopied(): void {
  clipboard = [];
  cut = false;
}

/**
 * A name that is not taken in the folder, compared ignoring case (Windows): the name itself, else
 * "name copy.ext", "name copy 2.ext", …
 */
export function uniqueName(name: string, taken: Iterable<string>, isFile: boolean): string {
  const used = new Set([...taken].map((n) => n.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  const dot = isFile ? name.lastIndexOf('.') : -1;
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let n = 1; ; n++) {
    const candidate = `${stem} copy${n > 1 ? ` ${n}` : ''}${ext}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

async function copyNode(fs: CampaignFs, node: TreeNode, to: string): Promise<void> {
  if (node.kind === 'file') {
    await fs.writeBlob(to, await fs.readBlob(node.path));
    return;
  }
  await fs.createDirectory(to);
  for (const child of node.children) await copyNode(fs, child, joinPath(to, child.name));
}

/** Copies files and folders into `targetFolder` under unique names. Returns the new paths. */
export async function copyInto(paths: string[], targetFolder: string): Promise<string[]> {
  const campaign = useCampaign.getState();
  const fs = campaign.fs;
  if (!fs) return [];
  if (!fs.writable) {
    campaign.setError('This campaign is read-only.');
    return [];
  }
  const created: string[] = [];
  try {
    // With hidden entries, so copied folders are complete.
    const tree = await fs.readTree(true);
    const parent = targetFolder ? findNode(tree, targetFolder) : undefined;
    const taken = new Set(
      (targetFolder ? (parent?.kind === 'directory' ? parent.children : []) : tree).map((n) => n.name),
    );
    for (const path of topLevel(paths)) {
      const node = findNode(tree, path);
      if (!node || isInside(targetFolder, path)) continue; // gone, or a folder into itself
      const name = uniqueName(basename(path), taken, node.kind === 'file');
      taken.add(name);
      const to = joinPath(targetFolder, name);
      await copyNode(fs, node, to);
      created.push(to);
    }
  } catch (e) {
    campaign.setError((e as Error).message);
  }
  await campaign.refresh();
  if (created.length) {
    const c = useCampaign.getState();
    if (targetFolder) c.toggleExpanded(targetFolder, true);
    c.selectRange(created, created[created.length - 1]);
  }
  return created;
}

/** Folder a paste goes to: the selected folder, or the parent of the selected file. */
export function pasteFolder(): string {
  return useCampaign.getState().currentFolder();
}

/** Pastes the copied items into the selected folder (or next to the selected file). */
export async function pasteItems(targetFolder = pasteFolder()): Promise<string[]> {
  if (!clipboard.length) return [];
  if (!cut) return copyInto(clipboard, targetFolder);
  const moved = await useCampaign.getState().moveMany(clipboard, targetFolder);
  clearCopied();
  return moved;
}
