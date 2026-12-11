import { basename, dirname, isInside, joinPath, rebasePath } from './paths';
import { CampaignFsError, isHidden, sortTree, type CampaignFs, type FileContent, type TreeNode } from './types';

/**
 * In-memory campaign. Used for tests and as a read-only snapshot in browsers that cannot write to folders.
 * See docs/concepts/Campaign Vault.md#Storage backends
 */
interface MemoryFile extends FileContent {
  /** Binary content (images); `text` is empty then. */
  blob?: Blob;
}

export class MemoryFs implements CampaignFs {
  private files = new Map<string, MemoryFile>();
  private dirs = new Set<string>();
  private clock = 1;

  constructor(
    readonly name: string,
    initial: Record<string, string | Blob> = {},
    readonly writable = true,
  ) {
    for (const [path, content] of Object.entries(initial)) this.put(joinPath(path), content);
  }

  private put(path: string, content: string | Blob): number {
    const lastModified = this.clock++;
    this.files.set(
      path,
      typeof content === 'string' ? { text: content, lastModified } : { text: '', blob: content, lastModified },
    );
    for (let d = dirname(path); d; d = dirname(d)) this.dirs.add(d);
    return lastModified;
  }

  private assertWritable() {
    if (!this.writable) throw new CampaignFsError('This campaign is read-only.');
  }

  async readTree(includeHidden = false): Promise<TreeNode[]> {
    const build = (dir: string): TreeNode[] => {
      const nodes: TreeNode[] = [];
      for (const d of this.dirs)
        if (dirname(d) === dir && (includeHidden || !isHidden(basename(d))))
          nodes.push({ kind: 'directory', name: basename(d), path: d, children: build(d) });
      for (const [p, f] of this.files)
        if (dirname(p) === dir && (includeHidden || !isHidden(basename(p))))
          nodes.push({ kind: 'file', name: basename(p), path: p, lastModified: f.lastModified });
      return sortTree(nodes);
    };
    return build('');
  }

  async readText(path: string): Promise<FileContent> {
    const file = this.files.get(path);
    if (!file) throw new CampaignFsError(`File not found: ${path}`);
    // Files written as binary data (like on disk) can be read as text too.
    return { text: file.blob ? await file.blob.text() : file.text, lastModified: file.lastModified };
  }

  async readBlob(path: string): Promise<Blob> {
    const file = this.files.get(path);
    if (!file) throw new CampaignFsError(`File not found: ${path}`);
    return file.blob ?? new Blob([file.text]);
  }

  async writeText(path: string, text: string): Promise<number> {
    this.assertWritable();
    return this.put(path, text);
  }

  async writeBlob(path: string, data: Blob): Promise<number> {
    this.assertWritable();
    return this.put(path, data);
  }

  async createDirectory(path: string): Promise<void> {
    this.assertWritable();
    for (let d = path; d; d = dirname(d)) this.dirs.add(d);
  }

  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }

  async remove(path: string): Promise<void> {
    this.assertWritable();
    if (!(await this.exists(path))) throw new CampaignFsError(`Not found: ${path}`);
    for (const p of [...this.files.keys()]) if (isInside(p, path)) this.files.delete(p);
    for (const d of [...this.dirs]) if (isInside(d, path)) this.dirs.delete(d);
  }

  async move(from: string, to: string): Promise<void> {
    this.assertWritable();
    if (!(await this.exists(from))) throw new CampaignFsError(`Not found: ${from}`);
    if (await this.exists(to)) throw new CampaignFsError(`"${basename(to)}" already exists.`);
    if (isInside(to, from)) throw new CampaignFsError('A folder cannot be moved into itself.');
    for (const [p, f] of [...this.files]) {
      if (!isInside(p, from)) continue;
      this.files.delete(p);
      this.files.set(rebasePath(p, from, to), f);
    }
    for (const d of [...this.dirs]) {
      if (!isInside(d, from)) continue;
      this.dirs.delete(d);
      this.dirs.add(rebasePath(d, from, to));
    }
    for (let d = dirname(to); d; d = dirname(d)) this.dirs.add(d);
  }
}
