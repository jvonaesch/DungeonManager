/**
 * Storage abstraction for a campaign folder. See docs/concepts/Campaign Vault.md#Storage backends
 * All paths are relative to the campaign root (see paths.ts).
 */
export type TreeNode = FileNode | DirectoryNode;

export interface FileNode {
  kind: 'file';
  /** File name including extension, e.g. `goblin.json`. */
  name: string;
  path: string;
  lastModified: number;
}

export interface DirectoryNode {
  kind: 'directory';
  name: string;
  path: string;
  children: TreeNode[];
}

export interface FileContent {
  text: string;
  lastModified: number;
}

export interface CampaignFs {
  /** Folder name shown in the sidebar. */
  readonly name: string;
  /** False for read-only snapshots (browsers without folder write access). */
  readonly writable: boolean;
  /**
   * Whole tree, folders first, sorted by name. Hidden entries (starting with `.`) are skipped unless
   * `includeHidden` is set (used to export the whole campaign).
   */
  readTree(includeHidden?: boolean): Promise<TreeNode[]>;
  readText(path: string): Promise<FileContent>;
  /** Reads a file as binary data (images such as portraits). */
  readBlob(path: string): Promise<Blob>;
  /** Creates missing parent folders. Returns the new modification time. */
  writeText(path: string, text: string): Promise<number>;
  /** Writes binary data, creating missing parent folders. Returns the new modification time. */
  writeBlob(path: string, data: Blob): Promise<number>;
  createDirectory(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  /** Deletes a file or a folder with everything inside. */
  remove(path: string): Promise<void>;
  /** Moves or renames a file or folder. Fails if `to` already exists. */
  move(from: string, to: string): Promise<void>;
}

export class CampaignFsError extends Error {}

export function sortTree(nodes: TreeNode[]): TreeNode[] {
  return nodes.sort((a, b) =>
    a.kind !== b.kind ? (a.kind === 'directory' ? -1 : 1) : a.name.localeCompare(b.name, undefined, { numeric: true }),
  );
}

export function isHidden(name: string): boolean {
  return name.startsWith('.');
}
