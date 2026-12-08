import { describe, expect, it } from 'vitest';
import { MemoryFs } from './memoryFs';

const files = () =>
  new MemoryFs('Test', {
    'characters/aria.json': '{}',
    'creatures/goblin.json': '{}',
    'notes.json': '{}',
    '.dungeon-manager/workspace.json': '{}',
  });

describe('MemoryFs', () => {
  it('lists folders first, sorted, without hidden entries', async () => {
    const tree = await files().readTree();
    expect(tree.map((n) => n.name)).toEqual(['characters', 'creatures', 'notes.json']);
  });

  it('moves folders with their contents', async () => {
    const fs = files();
    await fs.move('characters', 'creatures/characters');
    expect(await fs.exists('creatures/characters/aria.json')).toBe(true);
    expect(await fs.exists('characters')).toBe(false);
  });

  it('refuses to overwrite or to move a folder into itself', async () => {
    const fs = files();
    await expect(fs.move('notes.json', 'characters/aria.json')).rejects.toThrow('already exists');
    await expect(fs.move('characters', 'characters/sub')).rejects.toThrow('into itself');
  });

  it('removes folders recursively and updates modification times on write', async () => {
    const fs = files();
    const before = (await fs.readText('notes.json')).lastModified;
    expect(await fs.writeText('notes.json', '[]')).toBeGreaterThan(before);
    await fs.remove('characters');
    expect(await fs.exists('characters/aria.json')).toBe(false);
  });

  it('can be read-only', async () => {
    const fs = new MemoryFs('RO', { 'a.json': '{}' }, false);
    await expect(fs.writeText('a.json', '[]')).rejects.toThrow('read-only');
  });
});
