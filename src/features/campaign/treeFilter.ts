import { isImagePath } from './fs/paths';
import type { TreeNode } from './fs/types';

/**
 * Removes image files (portraits etc.) from the sidebar tree, plus folders that only held images,
 * such as `portraits/`. Folders that were empty to begin with stay visible.
 * See docs/ui/Window Layout.md#Sidebar
 */
export function hideImages(nodes: TreeNode[]): TreeNode[] {
  const visible: TreeNode[] = [];
  for (const node of nodes) {
    if (node.kind === 'file') {
      if (!isImagePath(node.path)) visible.push(node);
      continue;
    }
    const children = hideImages(node.children);
    if (children.length === 0 && node.children.length > 0) continue;
    visible.push(children.length === node.children.length ? node : { ...node, children });
  }
  return visible;
}
