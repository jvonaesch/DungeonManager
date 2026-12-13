import { beforeEach, describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from './documentStore';
import { retargetTableWikiLinks, updateMovedCardLinks, updateTableLinks } from './references';

/** Links in the entries of random tables (they are markdown) follow renames and moves like links in texts. */
const table = (id: string, name: string, rows: string[] = []) => ({
  id,
  name,
  rows: rows.map((text, i) => ({ id: `r${i}`, text })),
});
const json = (data: unknown) => JSON.stringify(data, null, 2) + '\n';
const tablesFile = (rows: string[], name = 'Loot') =>
  json({ type: 'tables', version: 1, name: 'T', tables: [table('a', name, rows), table('b', 'Other')] });
const cardsFile = (name: string) =>
  json({ type: 'cardIndex', version: 1, name: 'Cards', cards: [{ ...table('c1', name), kind: 'table' }] });
const rowsOf = async (fs: MemoryFs, path: string, from = 0) =>
  (JSON.parse((await fs.readText(path)).text) as { tables: { rows: { text: string }[] }[] }).tables[from].rows.map(
    (r) => r.text,
  );
const settle = () => new Promise((r) => setTimeout(r, 80));

let fs: MemoryFs;
beforeEach(async () => {
  fs = new MemoryFs('Test', {
    'T.json': tablesFile(['[[Goblin]]', '[Boss](creatures/goblin.json)', '[[Cards#Fireball|Fire]]', '[[Notes#Part]]']),
    'creatures/goblin.json': '{"type":"statSheet","name":"Goblin"}',
    'Cards.json': cardsFile('Fireball'),
    'Notes.md': '# Part',
  });
  await useCampaign.getState().openFs(fs, 'folder');
  useDocuments.setState({ docs: {} });
});

describe('links in random table entries', () => {
  it('follow a renamed or moved file', async () => {
    await useCampaign.getState().rename('creatures/goblin.json', 'ogre.json');
    await waitFor(async () => expect((await rowsOf(fs, 'T.json'))[1]).toBe('[Boss](creatures/ogre.json)'));
    expect((await rowsOf(fs, 'T.json'))[0]).toBe('[[ogre]]');
    await useCampaign.getState().rename('Cards.json', 'Spells.json');
    await waitFor(async () => expect((await rowsOf(fs, 'T.json'))[2]).toBe('[[Spells#Fireball|Fire]]'));
  });

  it('follow a renamed card, heading and table once the file is saved', async () => {
    await useDocuments.getState().load('Cards.json');
    useDocuments.getState().setText('Cards.json', cardsFile('Firebolt'));
    await useDocuments.getState().save('Cards.json');
    await waitFor(async () => expect((await rowsOf(fs, 'T.json'))[2]).toBe('[[Cards#Firebolt|Fire]]'));
    await useDocuments.getState().load('Notes.md');
    useDocuments.getState().setText('Notes.md', '# Chapter');
    await useDocuments.getState().save('Notes.md');
    await waitFor(async () => expect((await rowsOf(fs, 'T.json'))[3]).toBe('[[Notes#Chapter]]'));
  });

  it('follow a renamed table of their own file, also while the file is open', async () => {
    await fs.writeText('T.json', tablesFile(['[[#Loot]]', '[[Cards#Fireball]]'], 'Loot'));
    await useDocuments.getState().load('T.json');
    const doc = () => JSON.parse(useDocuments.getState().docs['T.json'].text).tables[0].rows[0].text;
    const renamed = JSON.parse(useDocuments.getState().docs['T.json'].text);
    renamed.tables[0].name = 'Hoard';
    useDocuments.getState().setText('T.json', json(renamed));
    await useDocuments.getState().save('T.json');
    await waitFor(() => expect(doc()).toBe('[[#Hoard]]'));
  });

  it('follow a table moved into a card index and a card moved into another index', async () => {
    await fs.writeText('T.json', tablesFile(['[[#Other]]']));
    await fs.writeText(
      'Elsewhere.json',
      tablesFile(['[[T#Loot]]', '[[Cards#Fireball]]', '[[T#Other|x]]'], 'Elsewhere'),
    );
    await fs.writeText('Cards2.json', cardsFile('Fireball').replace('"Cards"', '"Cards2"'));
    await useCampaign.getState().refresh();
    // The table "Loot" went into Cards.json as a card (here: the card has that name), its old file keeps `[[#Other]]`.
    await fs.writeText('Cards.json', cardsFile('Loot'));
    expect(
      await updateTableLinks(fs, { from: { file: 'T.json', id: 'a' }, to: { file: 'Cards.json', id: 'c1' } }),
    ).toBe(1);
    expect(await rowsOf(fs, 'Elsewhere.json')).toEqual(['[[Cards#Loot]]', '[[Cards#Fireball]]', '[[T#Other|x]]']);
    // A card moved from one card index to another.
    await updateMovedCardLinks(fs, { from: 'Cards.json', to: 'Cards2.json', name: 'Loot' });
    expect((await rowsOf(fs, 'Elsewhere.json'))[0]).toBe('[[Cards2#Loot]]');
    await settle();
  });

  it('are pointed at the new file, including `[[#Name]]` entries of the file the card left', async () => {
    await fs.writeText(
      'Cards.json',
      json({
        type: 'cardIndex',
        version: 1,
        name: 'Cards',
        cards: [
          { ...table('c1', 'Fireball'), kind: 'table' },
          { ...table('c2', 'Ember', ['[[#Fireball]]', '[[#Other]]']), kind: 'table' },
        ],
      }),
    );
    await fs.writeText('Cards2.json', cardsFile('Fireball'));
    await useCampaign.getState().refresh();
    await updateMovedCardLinks(fs, { from: 'Cards.json', to: 'Cards2.json', name: 'Fireball' });
    const cards = JSON.parse((await fs.readText('Cards.json')).text).cards;
    expect(cards[1].rows.map((r: { text: string }) => r.text)).toEqual(['[[Cards2#Fireball]]', '[[#Other]]']);
    expect((await rowsOf(fs, 'T.json'))[2]).toBe('[[Cards2#Fireball|Fire]]');
  });
});

describe('retargetTableWikiLinks', () => {
  it('also follows `[[#Name]]` in the file the card left', () => {
    const change = { notePath: 'A.json', files: ['A.json', 'B.json'], from: 'A.json', to: 'B', name: 'Hoard' };
    expect(retargetTableWikiLinks('[[#Hoard]] [[#Other]]', change)).toBe('[[B#Hoard]] [[#Other]]');
    expect(retargetTableWikiLinks('[[#Hoard]]', { ...change, notePath: 'C.json' })).toBeNull();
  });
});
