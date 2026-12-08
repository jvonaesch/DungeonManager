import { basename, dirname, isInside } from './paths';
import { CampaignFsError, isHidden, sortTree, type CampaignFs, type FileContent, type TreeNode } from './types';

/**
 * Campaign stored in a real folder via the File System Access API (Chrome, Edge, Opera),
 * or in the browser's private storage (OPFS) for the example campaign and browser copies.
 * See docs/concepts/Campaign Vault.md#Storage backends
 */
export class HandleFs implements CampaignFs {
  readonly writable = true;

  constructor(readonly root: FileSystemDirectoryHandle) {}

  get name(): string {
    return this.root.name;
  }

  private async dir(path: string, create = false): Promise<FileSystemDirectoryHandle> {
    let handle = this.root;
    for (const part of path.split('/').filter(Boolean)) handle = await handle.getDirectoryHandle(part, { create });
    return handle;
  }

  private async file(path: string, create = false): Promise<FileSystemFileHandle> {
    const parent = await this.dir(dirname(path), create);
    return parent.getFileHandle(basename(path), { create });
  }

  async readTree(includeHidden = false): Promise<TreeNode[]> {
    const walk = async (handle: FileSystemDirectoryHandle, prefix: string): Promise<TreeNode[]> => {
      const nodes: TreeNode[] = [];
      for await (const [name, entry] of handle.entries()) {
        if (!includeHidden && isHidden(name)) continue;
        const path = prefix ? `${prefix}/${name}` : name;
        if (entry.kind === 'directory') {
          nodes.push({ kind: 'directory', name, path, children: await walk(entry as FileSystemDirectoryHandle, path) });
        } else {
          const file = await (entry as FileSystemFileHandle).getFile();
          nodes.push({ kind: 'file', name, path, lastModified: file.lastModified });
        }
      }
      return sortTree(nodes);
    };
    return walk(this.root, '');
  }

  async readText(path: string): Promise<FileContent> {
    try {
      const file = await (await this.file(path)).getFile();
      return { text: await file.text(), lastModified: file.lastModified };
    } catch (e) {
      throw new CampaignFsError(`Could not read ${path}: ${(e as Error).message}`);
    }
  }

  async readBlob(path: string): Promise<Blob> {
    try {
      return await (await this.file(path)).getFile();
    } catch (e) {
      throw new CampaignFsError(`Could not read ${path}: ${(e as Error).message}`);
    }
  }

  async writeText(path: string, text: string): Promise<number> {
    return this.write(path, text);
  }

  async writeBlob(path: string, data: Blob): Promise<number> {
    return this.write(path, data);
  }

  private async write(path: string, data: string | Blob): Promise<number> {
    const handle = await this.file(path, true);
    const writable = await handle.createWritable();
    await writable.write(data);
    await writable.close();
    return (await handle.getFile()).lastModified;
  }

  async createDirectory(path: string): Promise<void> {
    await this.dir(path, true);
  }

  async exists(path: string): Promise<boolean> {
    if (!path) return true;
    try {
      const parent = await this.dir(dirname(path));
      const name = basename(path);
      for await (const key of parent.keys()) if (key === name) return true;
      return false;
    } catch {
      return false;
    }
  }

  async remove(path: string): Promise<void> {
    const parent = await this.dir(dirname(path));
    await parent.removeEntry(basename(path), { recursive: true });
  }

  async move(from: string, to: string): Promise<void> {
    if (await this.exists(to)) throw new CampaignFsError(`"${basename(to)}" already exists.`);
    if (isInside(to, from)) throw new CampaignFsError('A folder cannot be moved into itself.');
    // Copy, then delete: works everywhere, unlike FileSystemHandle.move(), which is not available for all handles.
    await this.copy(from, to);
    await this.remove(from);
  }

  private async copy(from: string, to: string): Promise<void> {
    const parent = await this.dir(dirname(from));
    const name = basename(from);
    let kind: FileSystemHandleKind | undefined;
    for await (const [key, entry] of parent.entries()) if (key === name) kind = entry.kind;
    if (!kind) throw new CampaignFsError(`Not found: ${from}`);
    if (kind === 'file') {
      const file = await (await this.file(from)).getFile();
      const target = await this.file(to, true);
      const writable = await target.createWritable();
      await writable.write(await file.arrayBuffer());
      await writable.close();
      return;
    }
    await this.createDirectory(to);
    for await (const key of (await this.dir(from)).keys()) await this.copy(`${from}/${key}`, `${to}/${key}`);
  }
}
