import { isInside } from './fs/paths';
import type { TreeNode } from './fs/types';

/**
 * Pure helpers for selecting several files in the sidebar (Ctrl/Cmd+click, Shift+click).
 * See docs/ui/Window Layout.md#Sidebar
 */

/** Paths of the rows the tree shows, top to bottom: children of collapsed folders are left out. */
export function visiblePaths(tree: TreeNode[], expanded: Record<string, true>): string[] {
  const out: string[] = [];
  const walk = (nodes: TreeNode[]) => {
    for (const node of nodes) {
      out.push(node.path);
      if (node.kind === 'directory' && expanded[node.path]) walk(node.children);
    }
  };
  walk(tree);
  return out;
}

/** The rows from `anchor` to `target`, both included, in tree order. Just `target` if the anchor is not shown. */
export function rangeBetween(visible: string[], anchor: string | null, target: string): string[] {
  const from = anchor === null ? -1 : visible.indexOf(anchor);
  const to = visible.indexOf(target);
  if (from === -1 || to === -1) return [target];
  return visible.slice(Math.min(from, to), Math.max(from, to) + 1);
}

/** Adds `path` to the selection, or takes it out if it is already in it. */
export function toggled(selection: string[], path: string): string[] {
  return selection.includes(path) ? selection.filter((p) => p !== path) : [...selection, path];
}

/** Leaves out paths that lie inside another selected folder (moving or deleting the folder covers them). */
export function topLevel(paths: string[]): string[] {
  return paths.filter((p) => !paths.some((other) => other !== p && isInside(p, other)));
}
