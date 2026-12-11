import { beforeEach, describe, expect, it } from 'vitest';
import { rebaseMarkdownLinks, removeReferences, unlinkReferences, updateReferences } from './references';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from './documentStore';

describe('rebaseMarkdownLinks', () => {
  it('follows a rename of a note in [[links]] and paths', () => {
    const text =
      'a [[Goblin]] b [[goblin#Tactics|the goblin]] c ![[Goblin]] d [x](notes/Goblin.md#Tactics) e [y](notes/Goblin)';
    expect(rebaseMarkdownLinks(text, 'notes/Goblin.md', 'notes/Hobgoblin.md')).toBe(
      'a [[Hobgoblin]] b [[Hobgoblin#Tactics|the goblin]] c ![[Hobgoblin]] d [x](notes/Hobgoblin.md#Tactics) e [y](notes/Hobgoblin)',
    );
  });

  it('leaves [[Name]] links alone when a note only moves to another folder, but follows paths', () => {
    const text = '[[Goblin]] [[notes/Goblin]] [z](notes/Goblin.md)';
    expect(rebaseMarkdownLinks(text, 'notes/Goblin.md', 'monsters/Goblin.md')).toBe(
      '[[Goblin]] [[monsters/Goblin]] [z](monsters/Goblin.md)',
    );
  });

  it('follows renamed folders and data files', () => {
    expect(rebaseMarkdownLinks('[a](creatures/Wolf.json) [[creatures/Wolf.json]]', 'creatures', 'beasts')).toBe(
      '[a](beasts/Wolf.json) [[beasts/Wolf.json]]',
    );
    expect(rebaseMarkdownLinks('[[Wolf.json]]', 'creatures/Wolf.json', 'creatures/Dog.json')).toBe('[[Dog.json]]');
  });

  it('keeps encoding, web links and unrelated links', () => {
    expect(rebaseMarkdownLinks('[a](my%20notes/x.md)', 'my notes/x.md', 'my notes/y z.md')).toBe(
      '[a](my%20notes/y%20z.md)',
    );
    expect(
      rebaseMarkdownLinks(
        '[a](https://x.example/notes/Goblin.md) [[Other]] [b](./Goblin.md)',
        'notes/Goblin.md',
        'n/G.md',
      ),
    ).toBeNull();
  });
});

describe('references in a campaign with texts', () => {
  let fs: MemoryFs;
  beforeEach(async () => {
    fs = new MemoryFs('Test', {
      'Index.md': 'Meet [[Goblin]].',
      'notes/Goblin.md': 'Hides.',
      'tables.json': JSON.stringify({
        type: 'tables',
        version: 1,
        name: 'T',
        tables: [{ file: 'notes/Goblin.md', text: 'x' }],
      }),
    });
    await useCampaign.getState().openFs(fs, 'folder');
    useDocuments.setState({ docs: {} });
  });

  it('rewrites the links of texts and data files after a rename', async () => {
    await fs.move('notes/Goblin.md', 'notes/Hobgoblin.md');
    expect(await updateReferences(fs, 'notes/Goblin.md', 'notes/Hobgoblin.md')).toBe(2);
    expect((await fs.readText('Index.md')).text).toBe('Meet [[Hobgoblin]].');
    expect((await fs.readText('tables.json')).text).toContain('notes/Hobgoblin.md');
  });

  it('removes data file links to a deleted text, and leaves the links in other texts', async () => {
    await fs.remove('notes/Goblin.md');
    expect(await removeReferences(fs, ['notes/Goblin.md'])).toBe(1);
    expect((await fs.readText('tables.json')).text).not.toContain('Goblin');
    expect((await fs.readText('Index.md')).text).toBe('Meet [[Goblin]].');
    expect(unlinkReferences({ file: 'notes/Goblin.md', text: 'x' }, ['notes/Goblin.md'])).toEqual({ text: 'x' });
  });
});
