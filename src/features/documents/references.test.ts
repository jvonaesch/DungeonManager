import { beforeEach, describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import {
  findBacklinks,
  isReferenceInto,
  mapMarkdownStrings,
  rebaseMarkdownLinks,
  rebaseReferences,
  removeReferences,
  retargetTableWikiLinks,
  unlinkReferences,
} from './references';
import { exampleFiles } from '../campaign/example';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from './documentStore';

const ENCOUNTER = 'encounters/goblin-ambush.json';
const PARTY = 'parties/the-party.json';

const links = (text: string, list: string) =>
  ((JSON.parse(text) as Record<string, { statSheet?: string }[]>)[list] ?? []).map((p) => p.statSheet);

let fs: MemoryFs;

beforeEach(async () => {
  fs = new MemoryFs('Test', { ...exampleFiles });
  await useCampaign.getState().openFs(fs, 'folder');
  useDocuments.setState({ docs: {} });
});

describe('references', () => {
  it('counts file paths inside the moved file or folder as references', () => {
    expect(isReferenceInto('pcs/a.json', 'pcs/a.json')).toBe(true);
    expect(isReferenceInto('pcs/a.json', 'pcs')).toBe(true);
    expect(isReferenceInto('pcs', 'pcs')).toBe(false);
    expect(isReferenceInto('pcsx/a.json', 'pcs')).toBe(false);
    expect(isReferenceInto('pcs/notes about a', 'pcs')).toBe(false);
  });

  it('rewrites references anywhere in a file, whatever its type', () => {
    const data = {
      type: 'anything',
      members: ['pcs/a.json', { statSheet: 'pcs/b.json', name: 'pcs' }],
      portrait: 'pcs/a.png',
      nested: { deep: [['pcs/c.json']] },
    };
    expect(rebaseReferences(data, 'pcs', 'heroes')).toEqual({
      type: 'anything',
      members: ['heroes/a.json', { statSheet: 'heroes/b.json', name: 'pcs' }],
      portrait: 'heroes/a.png',
      nested: { deep: [['heroes/c.json']] },
    });
    expect(rebaseReferences(data, 'pcs/a.json', 'pcs/z.json')).toMatchObject({ members: ['pcs/z.json', {}] });
    expect(rebaseReferences(data, 'npcs', 'others')).toBeNull();
  });

  it('updates initiatives and parties when a sheet is renamed in the sidebar', async () => {
    await useCampaign.getState().rename('characters/aria-windrunner.json', 'aria');
    await waitFor(async () =>
      expect(links((await fs.readText(ENCOUNTER)).text, 'participants')).toContain('characters/aria.json'),
    );
    expect(links((await fs.readText(ENCOUNTER)).text, 'participants')).not.toContain('characters/aria-windrunner.json');
    await waitFor(async () =>
      expect(links((await fs.readText(PARTY)).text, 'members')).toContain('characters/aria.json'),
    );
  });

  it('updates open files through the document store', async () => {
    await useDocuments.getState().load(ENCOUNTER);
    await useCampaign.getState().move('creatures/goblin.json', 'characters');
    await waitFor(() =>
      expect(links(useDocuments.getState().docs[ENCOUNTER].text, 'participants')).toContain('characters/goblin.json'),
    );
  });

  it('updates portraits when the portraits folder is renamed', async () => {
    await fs.writeText(
      'characters/mage.json',
      JSON.stringify({ type: 'statSheet', name: 'Mage', portrait: 'portraits/mage.png' }, null, 2) + '\n',
    );
    await fs.writeText('portraits/mage.png', '');
    await useCampaign.getState().refresh();
    await useCampaign.getState().rename('portraits', 'images');
    await waitFor(async () =>
      expect(JSON.parse((await fs.readText('characters/mage.json')).text).portrait).toBe('images/mage.png'),
    );
  });

  it('removes links into deleted files and folders, keeping the rest', () => {
    const data = {
      type: 'anything',
      tables: [
        {
          rows: [
            { id: 'r1', text: 'Aria', file: 'pcs/a.json' },
            { id: 'r2', text: 'Bob', file: 'npcs/b.json' },
          ],
        },
      ],
      participants: [{ id: 'p1', name: 'Aria', statSheet: 'pcs/a.json', sync: true, hp: { current: 3 } }],
      portrait: 'pcs/a.png',
      notes: 'pcs/a.json',
    };
    expect(unlinkReferences(data, ['pcs'])).toEqual({
      type: 'anything',
      tables: [
        {
          rows: [
            { id: 'r1', text: 'Aria' },
            { id: 'r2', text: 'Bob', file: 'npcs/b.json' },
          ],
        },
      ],
      participants: [{ id: 'p1', name: 'Aria', hp: { current: 3 } }],
      notes: 'pcs/a.json',
    });
    expect(unlinkReferences(data, ['pcs/a.png'])).toMatchObject({ participants: [{ statSheet: 'pcs/a.json' }] });
    expect(unlinkReferences(data, ['pcs/a.png'])).not.toHaveProperty('portrait');
    expect(unlinkReferences(data, ['others', 'pcs/a.jsonx'])).toBeNull();
  });

  it('unlinks initiatives and parties when a sheet is deleted in the sidebar', async () => {
    await useCampaign.getState().remove('characters/aria-windrunner.json');
    await waitFor(async () =>
      expect(links((await fs.readText(ENCOUNTER)).text, 'participants')).not.toContain(
        'characters/aria-windrunner.json',
      ),
    );
    await waitFor(async () =>
      expect(links((await fs.readText(PARTY)).text, 'members')).not.toContain('characters/aria-windrunner.json'),
    );
    expect(links((await fs.readText(PARTY)).text, 'members').length).toBeGreaterThan(0);
  });

  it('unlinks table entries when a folder with the linked file is deleted', async () => {
    const tables = {
      type: 'tables',
      version: 1,
      name: 'Encounters',
      tables: [{ id: 't1', name: 'Road', rows: [{ id: 'r1', text: 'Goblin', file: 'creatures/goblin.json' }] }],
    };
    await fs.writeText('tables.json', JSON.stringify(tables, null, 2) + '\n');
    await useCampaign.getState().refresh();
    await useDocuments.getState().load('tables.json');
    await useCampaign.getState().remove('creatures');
    await waitFor(() =>
      expect(JSON.parse(useDocuments.getState().docs['tables.json'].text).tables[0].rows[0]).toEqual({
        id: 'r1',
        text: 'Goblin',
      }),
    );
  });

  it('reports files deleted outside the app, but not its own moves', async () => {
    await fs.remove('creatures/goblin.json');
    const removed = await useCampaign.getState().refreshOutside();
    expect(removed).toEqual(['creatures/goblin.json']);
    expect(await removeReferences(fs, removed)).toBeGreaterThan(0);
    expect(links((await fs.readText(ENCOUNTER)).text, 'participants')).not.toContain('creatures/goblin.json');

    await useCampaign.getState().move('characters/aria-windrunner.json', 'creatures');
    expect(await useCampaign.getState().refreshOutside()).toEqual([]);
  });
});

describe('table links into other files', () => {
  it('are followed on renames and removed with their table when the file is deleted', () => {
    const data = { tables: [{ rows: [{ text: 'x', table: 't1', tableFile: 'tables/a.json' }] }] };
    expect(rebaseReferences(data, 'tables', 'worlds')).toEqual({
      tables: [{ rows: [{ text: 'x', table: 't1', tableFile: 'worlds/a.json' }] }],
    });
    expect(unlinkReferences(data, ['tables/a.json'])).toEqual({ tables: [{ rows: [{ text: 'x' }] }] });
  });
});

describe('links to tables and headings', () => {
  const tables = (name: string) =>
    JSON.stringify({ type: 'tables', version: 1, name: 'Loot', tables: [{ id: 'a', name, rows: [] }] });

  it('follows a renamed table and heading in the texts of the campaign once the file is saved', async () => {
    fs = new MemoryFs('Test', {
      'Loot.json': tables('Hoard'),
      'Index.md': 'See [[Loot#Hoard]] and [[Notes#Part]].',
      'Notes.md': '# Part',
    });
    await useCampaign.getState().openFs(fs, 'folder');
    await useDocuments.getState().load('Loot.json');
    await useDocuments.getState().load('Notes.md');
    useDocuments.getState().setText('Loot.json', tables('Treasure'));
    await useDocuments.getState().save('Loot.json');
    useDocuments.getState().setText('Notes.md', '# Chapter');
    await useDocuments.getState().save('Notes.md');
    await waitFor(async () =>
      expect((await fs.readText('Index.md')).text).toBe('See [[Loot#Treasure]] and [[Notes#Chapter]].'),
    );
  });

  it('points the links of a moved table at its new file', () => {
    const text = 'x [[Loot#Hoard]] y ![[Loot#hoard|z]] [[Other#Hoard]]';
    expect(
      retargetTableWikiLinks(text, {
        notePath: 'Index.md',
        files: ['Index.md', 'Loot.json', 'Other.json'],
        from: 'Loot.json',
        to: 'Other',
        name: 'Hoard',
      }),
    ).toBe('x [[Other#Hoard]] y ![[Other#hoard|z]] [[Other#Hoard]]');
  });
});

describe('links inside the inline fields of data files', () => {
  it('maps only strings with links, keys untouched', () => {
    const data = { '[[k]]': 'plain', name: 'See [[Old]]', list: [{ notes: '~~x~~ [a](Old.md)' }] };
    expect(mapMarkdownStrings(data, (t) => t.replace('Old', 'New'))).toEqual({
      '[[k]]': 'plain',
      name: 'See [[New]]',
      list: [{ notes: '~~x~~ [a](New.md)' }],
    });
    expect(mapMarkdownStrings({ a: 'no links Old' }, (t) => t.replace('Old', 'New'))).toBeNull();
  });

  it('follows a renamed file in stat sheet names and notes', async () => {
    await fs.writeText('notes/Lore.md', '# Lore\n');
    await fs.writeText(
      'characters/linked.json',
      JSON.stringify({ name: '~~Aria~~ [[Lore]]', notes: 'read [lore](notes/Lore.md) first' }, null, 2),
    );
    await useCampaign.getState().refresh();
    await useCampaign.getState().rename('notes/Lore.md', 'History');
    await waitFor(async () => expect((await fs.readText('characters/linked.json')).text).toContain('[[History]]'));
    const data = JSON.parse((await fs.readText('characters/linked.json')).text);
    expect(data).toEqual({ name: '~~Aria~~ [[History]]', notes: 'read [lore](notes/History.md) first' });
  });

  it('keeps the rebase of plain text unchanged', () => {
    expect(rebaseMarkdownLinks('~~a~~ [x](a.md)', 'a.md', 'b.md')).toBe('~~a~~ [x](b.md)');
  });
});

describe('findBacklinks', () => {
  beforeEach(async () => {
    fs = new MemoryFs('Test', {
      'npcs/Mira.md': '# Mira',
      'Index.md': 'Meet [[Mira]] in town.',
      'Other.md': 'No links, only Mira by name.',
      'Self.md': 'x',
      'Heroes/Ana.json': JSON.stringify({ type: 'statSheet', name: 'Ana', notes: 'Sister of [[npcs/Mira|her]].' }),
      'Mage.json': JSON.stringify({ type: 'statSheet', name: 'Mage', portrait: 'npcs/Mira.md' }),
      'Broken.json': '{ not json',
    });
    await useCampaign.getState().openFs(fs, 'folder');
  });

  it('lists the texts and data files that link to a file, by name or path', async () => {
    expect(await findBacklinks(fs, 'npcs/Mira.md')).toEqual(
      expect.arrayContaining(['Index.md', 'Heroes/Ana.json', 'Mage.json']),
    );
    const found = await findBacklinks(fs, 'npcs/Mira.md');
    expect(found).toHaveLength(3);
    expect(found).not.toContain('Other.md');
  });

  it('finds nothing for an unlinked file and stops when asked', async () => {
    expect(await findBacklinks(fs, 'Self.md')).toEqual([]);
    expect(await findBacklinks(fs, 'npcs/Mira.md', () => true)).toEqual([]);
  });

  it('reads the unsaved text of an open document', async () => {
    await useDocuments.getState().load('Other.md');
    useDocuments.getState().setText('Other.md', 'Now [[Self]].');
    expect(await findBacklinks(fs, 'Self.md')).toEqual(['Other.md']);
  });
});
