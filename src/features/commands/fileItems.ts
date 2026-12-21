import { useCampaign } from '../campaign/campaignStore';
import { dirname, displayName } from '../campaign/fs/paths';
import type { TreeNode } from '../campaign/fs/types';
import { useWorkspace } from '../workspace/workspaceStore';
import { fuzzyScore } from './fuzzy';
import type { PaletteItem } from './modes';
import { recentFiles } from './recents';

/** Quick open: the campaign's files as palette rows. See docs/ui/Command Palette.md#Files */
export const MAX_FILE_RESULTS = 50;

/** Every file of the tree (hidden folders are not in it), depth first. */
export function allFiles(nodes: readonly TreeNode[]): string[] {
  return nodes.flatMap((n) => (n.kind === 'file' ? [n.path] : allFiles(n.children)));
}

function fileItem(path: string, shortcut?: string): PaletteItem {
  const folder = dirname(path);
  return {
    id: `file:${path}`,
    title: displayName(path),
    detail: folder || undefined,
    shortcut,
    icon: 'file',
    run: () => useWorkspace.getState().openFile(path),
  };
}

/** The recently opened files, for the empty palette. */
export function recentItems(): PaletteItem[] {
  return recentFiles().map((p) => fileItem(p, 'Recent'));
}

/** Files matching the text, best first; the match looks at the whole path, so a folder name narrows the list too. */
export function fileItems(text: string): PaletteItem[] {
  const paths = allFiles(useCampaign.getState().tree);
  const scored = paths
    .map((path, index) => ({ path, index, score: fuzzyScore(text, path.replace(/\.[^./]+$/, '')) }))
    .filter((r): r is { path: string; index: number; score: number } => r.score !== null);
  // A match in the file's own name beats one in its folders.
  const bonus = (path: string) => (fuzzyScore(text, displayName(path)) !== null ? 100 : 0);
  scored.sort((a, b) => b.score + bonus(b.path) - (a.score + bonus(a.path)) || a.index - b.index);
  return scored.slice(0, MAX_FILE_RESULTS).map((r) => fileItem(r.path));
}
