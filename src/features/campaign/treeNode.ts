/** In-memory representation of the campaign folder. See docs/concepts/Campaign Vault.md */
export type TreeNode = FileNode | DirectoryNode;

export interface FileNode {
  kind: 'file';
  /** File name including extension, e.g. `goblin.json`. */
  name: string;
  /** Path relative to the campaign root, using `/` separators. */
  path: string;
}

export interface DirectoryNode {
  kind: 'directory';
  name: string;
  path: string;
  children: TreeNode[];
}

/** Name shown in the sidebar: file names without extension. */
export function displayName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}
