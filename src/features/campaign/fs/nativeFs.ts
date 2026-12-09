import { base64ToBytes, blobToBase64 } from './base64';
import type { CampaignFolderPlugin, NativeEntry } from './nativeFolder';
import { basename, isInside, joinPath } from './paths';
import { CampaignFsError, isHidden, sortTree, type CampaignFs, type FileContent, type TreeNode } from './types';

/**
 * Campaign in a real folder in the Android app, through the native folder plugin (Storage Access Framework).
 * `folder` is the folder the user picked; `base` an optional sub-folder of it that holds the campaign
 * ("Save as…" into a folder that is not empty). See docs/concepts/Campaign Vault.md#Storage backends
 */
export interface NativeFolder {
  uri: string;
  /** Name of the picked folder. */
  name: string;
  /** Campaign sub-folder inside the picked folder; "" for the folder itself. */
  base?: string;
}

const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  json: 'application/json',
};

/** MIME type by file extension, so images (SVG in particular) display from a blob URL. */
export function mimeType(path: string): string {
  return MIME[basename(path).split('.').pop()?.toLowerCase() ?? ''] ?? '';
}

export class NativeFs implements CampaignFs {
  readonly writable = true;

  constructor(
    private readonly plugin: CampaignFolderPlugin,
    readonly folder: NativeFolder,
  ) {}

  get name(): string {
    return this.folder.base ? basename(this.folder.base) : this.folder.name;
  }

  private at(path: string): { uri: string; path: string } {
    return { uri: this.folder.uri, path: joinPath(this.folder.base ?? '', path) };
  }

  private async fail<T>(action: string, path: string, op: () => Promise<T>): Promise<T> {
    try {
      return await op();
    } catch (e) {
      throw new CampaignFsError(`Could not ${action} ${path || this.name}: ${(e as Error).message}`);
    }
  }

  async readTree(includeHidden = false): Promise<TreeNode[]> {
    const { entries } = await this.fail('read', '', () => this.plugin.readTree(this.at('')));
    const build = (list: NativeEntry[], prefix: string): TreeNode[] =>
      sortTree(
        list
          .filter((e) => includeHidden || !isHidden(e.name))
          .map((e): TreeNode => {
            const path = prefix ? `${prefix}/${e.name}` : e.name;
            return e.directory
              ? { kind: 'directory', name: e.name, path, children: build(e.children ?? [], path) }
              : { kind: 'file', name: e.name, path, lastModified: e.lastModified };
          }),
      );
    return build(entries, '');
  }

  async readText(path: string): Promise<FileContent> {
    const { data, lastModified } = await this.fail('read', path, () =>
      this.plugin.readFile({ ...this.at(path), encoding: 'utf8' }),
    );
    return { text: data, lastModified };
  }

  async readBlob(path: string): Promise<Blob> {
    const { data } = await this.fail('read', path, () =>
      this.plugin.readFile({ ...this.at(path), encoding: 'base64' }),
    );
    return new Blob([base64ToBytes(data)], { type: mimeType(path) });
  }

  async writeText(path: string, text: string): Promise<number> {
    const { lastModified } = await this.fail('write', path, () =>
      this.plugin.writeFile({ ...this.at(path), data: text, encoding: 'utf8' }),
    );
    return lastModified;
  }

  async writeBlob(path: string, data: Blob): Promise<number> {
    const encoded = await blobToBase64(data);
    const { lastModified } = await this.fail('write', path, () =>
      this.plugin.writeFile({ ...this.at(path), data: encoded, encoding: 'base64' }),
    );
    return lastModified;
  }

  async createDirectory(path: string): Promise<void> {
    await this.fail('create', path, () => this.plugin.mkdir(this.at(path)));
  }

  async exists(path: string): Promise<boolean> {
    if (!path) return true;
    try {
      return (await this.plugin.stat(this.at(path))).exists;
    } catch {
      return false;
    }
  }

  async remove(path: string): Promise<void> {
    await this.fail('delete', path, () => this.plugin.remove(this.at(path)));
  }

  async move(from: string, to: string): Promise<void> {
    if (await this.exists(to)) throw new CampaignFsError(`"${basename(to)}" already exists.`);
    if (isInside(to, from)) throw new CampaignFsError('A folder cannot be moved into itself.');
    await this.fail('move', from, () =>
      this.plugin.move({ uri: this.folder.uri, from: this.at(from).path, to: this.at(to).path }),
    );
  }
}
