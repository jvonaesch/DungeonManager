import { describe, expect, it } from 'vitest';
import { MemoryFs } from './fs/memoryFs';
import {
  campaignZipEntries,
  copyCampaign,
  copyFiles,
  readPickedFolder,
  saveFolderName,
  uniqueName,
} from './browserCopies';

function picked(path: string, content: string): File {
  const file = new File([content], path.split('/').at(-1)!);
  Object.defineProperty(file, 'webkitRelativePath', { value: path });
  return file;
}

describe('browser copies', () => {
  it('reads JSON files and images of a picked folder, relative to it', async () => {
    const { name, files } = await readPickedFolder([
      picked('My Campaign/characters/aria.json', '{"a":1}'),
      picked('My Campaign/portraits/aria.png', 'png'),
      picked('My Campaign/notes.txt', 'skip me'),
    ]);
    expect(name).toBe('My Campaign');
    expect(files['characters/aria.json']).toBe('{"a":1}');
    expect(files['portraits/aria.png']).toBeInstanceOf(Blob);
    expect(files['notes.txt']).toBeUndefined();
  });

  it('copies the files into a writable campaign', async () => {
    const target = new MemoryFs('Copy');
    await copyFiles(target, { 'a/b.json': '{}', 'c.png': new Blob(['x']) });
    expect((await target.readText('a/b.json')).text).toBe('{}');
    expect(await target.exists('c.png')).toBe(true);
  });

  it('picks a free name for a new copy', () => {
    expect(uniqueName('Campaign', [])).toBe('Campaign');
    expect(uniqueName('Campaign', ['campaign', 'Campaign (2)'])).toBe('Campaign (3)');
  });

  it('exports every file, hidden app files included', async () => {
    const fs = new MemoryFs('Camp', { 'a.json': '{}', '.dungeon-manager/common-rolls.json': '[]' });
    const entries = await campaignZipEntries(fs, 'Camp');
    expect(entries.map((e) => e.path).sort()).toEqual(['Camp/.dungeon-manager/common-rolls.json', 'Camp/a.json']);
    expect(new TextDecoder().decode(entries.find((e) => e.path === 'Camp/a.json')!.data)).toBe('{}');
  });

  it('copies a whole campaign for "Save as…", empty folders and hidden app files included', async () => {
    const from = new MemoryFs('Camp', { 'a/b.json': '{"x":1}', '.dungeon-manager/workspace.json': '{}' });
    await from.createDirectory('empty');
    const to = new MemoryFs('Target');
    await copyCampaign(from, to);
    expect(await (await to.readBlob('a/b.json')).text()).toBe('{"x":1}');
    expect(await (await to.readBlob('.dungeon-manager/workspace.json')).text()).toBe('{}');
    expect(await to.exists('empty')).toBe(true);
  });

  it('saves into an empty picked folder, else into a free sub-folder', () => {
    expect(saveFolderName('Camp', [])).toBeNull();
    expect(saveFolderName('Camp', ['notes.txt'])).toBe('Camp');
    expect(saveFolderName('Camp', ['camp'])).toBe('Camp (2)');
  });
});
