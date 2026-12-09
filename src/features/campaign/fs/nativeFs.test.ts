import { describe, expect, it } from 'vitest';
import { MemoryFs } from './memoryFs';
import { NativeFs, mimeType } from './nativeFs';
import type { CampaignFolderPlugin, NativeEntry } from './nativeFolder';
import { base64ToBytes, blobToBase64 } from './base64';
import type { TreeNode } from './types';

/** A stand-in for the Android plugin: one picked folder, kept in a MemoryFs (paths relative to it). */
function fakePlugin(disk: MemoryFs): CampaignFolderPlugin & { calls: string[] } {
  const calls: string[] = [];
  const toEntries = (nodes: TreeNode[]): NativeEntry[] =>
    nodes.map((n) =>
      n.kind === 'directory'
        ? { name: n.name, directory: true, lastModified: 0, children: toEntries(n.children) }
        : { name: n.name, directory: false, lastModified: n.lastModified },
    );
  const subtree = (nodes: TreeNode[], path: string): TreeNode[] => {
    if (!path) return nodes;
    for (const n of nodes)
      if (n.kind === 'directory') {
        if (n.path === path) return n.children;
        if (path.startsWith(n.path + '/')) return subtree(n.children, path);
      }
    throw new Error(`Not found: ${path}`);
  };
  return {
    calls,
    pickFolder: async () => ({ uri: 'content://tree/1', name: 'Picked' }),
    hasAccess: async () => ({ granted: true }),
    release: async () => undefined,
    readTree: async ({ path }) => ({ entries: toEntries(subtree(await disk.readTree(true), path)) }),
    stat: async ({ path }) => ({ exists: await disk.exists(path) }),
    readFile: async ({ path, encoding }) => {
      if (encoding === 'utf8') {
        const { text, lastModified } = await disk.readText(path);
        return { data: text, lastModified };
      }
      return { data: await blobToBase64(await disk.readBlob(path)), lastModified: 1 };
    },
    writeFile: async ({ path, data, encoding }) => ({
      lastModified:
        encoding === 'utf8'
          ? await disk.writeText(path, data)
          : await disk.writeBlob(path, new Blob([base64ToBytes(data)])),
    }),
    mkdir: async ({ path }) => disk.createDirectory(path),
    remove: async ({ path }) => disk.remove(path),
    move: async ({ from, to }) => {
      calls.push(`move ${from} -> ${to}`);
      await disk.move(from, to);
    },
    saveFile: async () => undefined,
  };
}

const disk = () =>
  new MemoryFs('Picked', {
    'characters/aria.json': '{"name":"Aria"}',
    'notes.json': '{}',
    '.dungeon-manager/workspace.json': '{}',
  });

describe('NativeFs', () => {
  it('reads the tree with full paths, folders first, without hidden entries', async () => {
    const fs = new NativeFs(fakePlugin(disk()), { uri: 'content://tree/1', name: 'Picked' });
    const tree = await fs.readTree();
    expect(fs.name).toBe('Picked');
    expect(tree.map((n) => n.path)).toEqual(['characters', 'notes.json']);
    expect(tree[0].kind === 'directory' && tree[0].children[0].path).toBe('characters/aria.json');
    expect((await fs.readTree(true)).map((n) => n.name)).toContain('.dungeon-manager');
  });

  it('reads and writes text and binary files', async () => {
    const memory = disk();
    const fs = new NativeFs(fakePlugin(memory), { uri: 'content://tree/1', name: 'Picked' });
    expect((await fs.readText('characters/aria.json')).text).toBe('{"name":"Aria"}');
    await fs.writeText('creatures/goblin.json', '{"name":"Goblin"}');
    expect((await memory.readText('creatures/goblin.json')).text).toBe('{"name":"Goblin"}');
    const bytes = new Uint8Array([137, 80, 78, 71, 0, 255]);
    await fs.writeBlob('portraits/aria.png', new Blob([bytes]));
    const blob = await fs.readBlob('portraits/aria.png');
    expect(blob.type).toBe('image/png');
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
  });

  it('works inside a campaign sub-folder of the picked folder', async () => {
    const memory = disk();
    const plugin = fakePlugin(memory);
    const fs = new NativeFs(plugin, { uri: 'content://tree/1', name: 'Picked', base: 'My Campaign' });
    expect(fs.name).toBe('My Campaign');
    await fs.writeText('characters/bo.json', '{}');
    expect(await memory.exists('My Campaign/characters/bo.json')).toBe(true);
    expect((await fs.readTree()).map((n) => n.path)).toEqual(['characters']);
    await fs.move('characters/bo.json', 'bo.json');
    expect(plugin.calls).toEqual(['move My Campaign/characters/bo.json -> My Campaign/bo.json']);
  });

  it('refuses to move onto an existing name or into itself', async () => {
    const fs = new NativeFs(fakePlugin(disk()), { uri: 'content://tree/1', name: 'Picked' });
    await expect(fs.move('notes.json', 'characters/aria.json')).rejects.toThrow('already exists');
    await expect(fs.move('characters', 'characters/sub')).rejects.toThrow('into itself');
  });

  it('reports plugin errors with the path', async () => {
    const fs = new NativeFs(fakePlugin(disk()), { uri: 'content://tree/1', name: 'Picked' });
    await expect(fs.readText('missing.json')).rejects.toThrow('Could not read missing.json');
    expect(await fs.exists('missing.json')).toBe(false);
    expect(await fs.exists('')).toBe(true);
  });
});

describe('mimeType', () => {
  it('knows images by extension', () => {
    expect(mimeType('a/b.SVG')).toBe('image/svg+xml');
    expect(mimeType('x.jpeg')).toBe('image/jpeg');
    expect(mimeType('notes')).toBe('');
  });
});

describe('base64', () => {
  it('round-trips binary data larger than one chunk', async () => {
    const bytes = new Uint8Array(70000).map((_, i) => i % 256);
    expect(base64ToBytes(await blobToBase64(new Blob([bytes])))).toEqual(bytes);
  });
});
