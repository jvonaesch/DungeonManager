import { beforeEach, describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { isReferenceInto, rebaseReferences, removeReferences, unlinkReferences } from './references';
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
