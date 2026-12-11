import { displayName } from './fs/paths';
import type { TreeNode } from './fs/types';

/**
 * Title and text of the confirmation shown before deleting files and folders from the sidebar.
 * Names what is deleted and counts what is inside folders. See docs/ui/Window Layout.md#Sidebar
 */
export interface DeleteMessage {
  title: string;
  message: string;
}

/** How many names a multi-item confirmation lists before it says "and N more". */
export const MAX_LISTED = 5;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Files and folders inside a folder, at every depth. */
export function countContents(node: TreeNode): { files: number; folders: number } {
  if (node.kind === 'file') return { files: 0, folders: 0 };
  let files = 0;
  let folders = 0;
  for (const child of node.children) {
    if (child.kind === 'file') files++;
    else {
      const inner = countContents(child);
      folders += 1 + inner.folders;
      files += inner.files;
    }
  }
  return { files, folders };
}

/** "3 files and 1 folder", "2 files", "nothing" (for an empty folder). */
export function describeCount({ files, folders }: { files: number; folders: number }): string {
  const parts = [files && plural(files, 'file'), folders && plural(folders, 'folder')].filter(Boolean);
  return parts.length ? parts.join(' and ') : 'nothing';
}

const label = (node: TreeNode) => (node.kind === 'file' ? displayName(node.name) : node.name);

/** The text for deleting `nodes` (top-level items only: nothing in the list may be inside another one). */
export function deleteMessage(nodes: TreeNode[]): DeleteMessage {
  const where = 'from the campaign folder on your device. This cannot be undone.';
  if (nodes.length === 1) {
    const [node] = nodes;
    if (node.kind === 'file')
      return { title: 'Delete file?', message: `This permanently deletes "${label(node)}" ${where}` };
    const inside = countContents(node);
    const contents =
      inside.files || inside.folders ? `and everything in it (${describeCount(inside)})` : '(it is empty)';
    return {
      title: 'Delete folder?',
      message: `This permanently deletes the folder "${node.name}" ${contents} ${where}`,
    };
  }
  const total = nodes.reduce(
    (sum, n) => {
      const inside = countContents(n);
      return {
        files: sum.files + inside.files + (n.kind === 'file' ? 1 : 0),
        folders: sum.folders + inside.folders + (n.kind === 'directory' ? 1 : 0),
      };
    },
    { files: 0, folders: 0 },
  );
  const names = nodes.slice(0, MAX_LISTED).map((n) => `"${label(n)}"${n.kind === 'directory' ? ' (folder)' : ''}`);
  const more = nodes.length > MAX_LISTED ? ` and ${nodes.length - MAX_LISTED} more` : '';
  return {
    title: `Delete ${nodes.length} items?`,
    message: `This permanently deletes ${names.join(', ')}${more}, ${describeCount(total)} in all, ${where}`,
  };
}
