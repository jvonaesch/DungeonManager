import { describe, expect, it } from 'vitest';
import { hideImages } from './treeFilter';
import { MemoryFs } from './fs/memoryFs';
import { isImagePath } from './fs/paths';

describe('hideImages', () => {
  it('hides image files and folders that only held images', async () => {
    const fs = new MemoryFs('Test', {
      'portraits/aria.png': new Blob(['x']),
      'characters/aria.json': '{}',
      'characters/map.JPG': new Blob(['x']),
    });
    await fs.createDirectory('empty');
    const tree = hideImages(await fs.readTree());
    expect(tree.map((n) => n.name)).toEqual(['characters', 'empty']);
    const characters = tree[0];
    expect(characters.kind === 'directory' && characters.children.map((n) => n.name)).toEqual(['aria.json']);
  });
});

describe('isImagePath', () => {
  it('judges by extension', () => {
    expect(isImagePath('portraits/a.webp')).toBe(true);
    expect(isImagePath('a.json')).toBe(false);
    expect(isImagePath('png')).toBe(false);
  });
});
