import { describe, expect, it } from 'vitest';
import { countContents, deleteMessage, describeCount } from './deleteMessage';
import type { DirectoryNode, FileNode } from './fs/types';

const file = (path: string): FileNode => ({ kind: 'file', name: path.split('/').pop()!, path, lastModified: 0 });
const dir = (path: string, children: (FileNode | DirectoryNode)[] = []): DirectoryNode => ({
  kind: 'directory',
  name: path.split('/').pop()!,
  path,
  children,
});

const creatures = dir('creatures', [
  file('creatures/goblin.json'),
  dir('creatures/boss', [file('creatures/boss/orc.json')]),
]);

describe('deleteMessage', () => {
  it('names a single file without its extension', () => {
    expect(deleteMessage([file('notes.json')])).toEqual({
      title: 'Delete file?',
      message: 'This permanently deletes "notes" from the campaign folder on your device. This cannot be undone.',
    });
  });

  it('counts what is inside a folder, at every depth', () => {
    expect(countContents(creatures)).toEqual({ files: 2, folders: 1 });
    const { title, message } = deleteMessage([creatures]);
    expect(title).toBe('Delete folder?');
    expect(message).toContain('the folder "creatures" and everything in it (2 files and 1 folder)');
  });

  it('says when a folder is empty', () => {
    expect(deleteMessage([dir('maps')]).message).toContain('the folder "maps" (it is empty)');
  });

  it('lists the names of several items and the total', () => {
    const { title, message } = deleteMessage([creatures, file('notes.json')]);
    expect(title).toBe('Delete 2 items?');
    expect(message).toContain('"creatures" (folder), "notes", 3 files and 2 folders in all');
  });

  it('shortens long lists', () => {
    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((n) => file(`${n}.json`));
    expect(deleteMessage(files).message).toContain('"a", "b", "c", "d", "e" and 2 more, 7 files in all');
  });

  it('describes counts', () => {
    expect(describeCount({ files: 1, folders: 0 })).toBe('1 file');
    expect(describeCount({ files: 0, folders: 0 })).toBe('nothing');
  });
});
