import { describe, expect, it } from 'vitest';
import { exampleFiles } from '../features/campaign/example';
import { newDataFile, parseDataFile, serializeDataFile } from './dataFile';

describe('notes on initiative and party files', () => {
  it('are optional and kept', () => {
    const party = { type: 'party', version: 1, name: 'P', members: [] };
    const initiative = { type: 'initiative', version: 1, name: 'I', round: 1, currentTurn: 0, participants: [] };
    for (const file of [party, initiative]) {
      expect(parseDataFile(JSON.stringify(file)).status).toBe('valid');
      const parsed = parseDataFile(JSON.stringify({ ...file, notes: '# Hi' }));
      expect(parsed.status === 'valid' && (parsed.data as { notes?: string }).notes).toBe('# Hi');
    }
  });
});

describe('parseDataFile', () => {
  it('accepts every file of the example campaign', () => {
    const entries = Object.entries(exampleFiles).filter(
      ([path]) => path.endsWith('.json') && !path.startsWith('.dungeon-manager/'),
    );
    expect(entries.length).toBeGreaterThan(0);
    for (const [path, text] of entries) expect(parseDataFile(text).status, path).toBe('valid');
  });

  it('links every file of the example campaign that exists, and ships lore texts', () => {
    const paths = Object.keys(exampleFiles);
    expect(paths.filter((path) => path.endsWith('.md')).length).toBeGreaterThanOrEqual(3);
    for (const [path, text] of Object.entries(exampleFiles).filter(([p]) => p.endsWith('.json'))) {
      for (const [, file] of text.matchAll(/"(?:statSheet|file)": "([^"]+)"/g))
        expect(paths, `${path} → ${file}`).toContain(file);
    }
  });

  it('gives the goblin mage a spell that embeds a random table of the library', () => {
    const snik = JSON.parse(exampleFiles['characters/snik-bramblefoot.json']);
    const spell = snik.spellcasting.spells.find((s: { description?: string }) =>
      s.description?.includes('![[library:table/'),
    );
    expect(spell?.name).toBe('Goblin Gamble');
    const library = JSON.parse(exampleFiles['.dungeon-manager/table-library.json']);
    expect(library.tables.map((t: { name: string }) => t.name)).toContain('Goblin Gamble sparks');
  });

  it('keeps the goblin gamble in the campaign spell library, and Snik links to it', () => {
    const library = JSON.parse(exampleFiles['.dungeon-manager/spell-library.json']);
    expect(library.spells.map((s: { name: string }) => s.name)).toContain('Goblin Gamble');
    const snik = JSON.parse(exampleFiles['characters/snik-bramblefoot.json']);
    const spell = snik.spellcasting.spells.find((s: { name: string }) => s.name === 'Goblin Gamble');
    expect(spell.link).toEqual({ library: 'Goblin Gamble', sync: true });
  });

  it('links loot rows to library items and an item file, and has an entry point, a DM summary and a card index', () => {
    const items = JSON.parse(exampleFiles['.dungeon-manager/item-library.json']).items.map(
      (i: { name: string }) => i.name,
    );
    const tables = JSON.parse(exampleFiles['tables/random-tables.json']);
    const loot = tables.tables.find((t: { id: string }) => t.id === 'loot');
    const refs = [...JSON.stringify(loot).matchAll(/\[\[library:item\/([^\]|]+)/g)].map((m) => m[1]);
    expect(refs.length).toBeGreaterThanOrEqual(3);
    for (const name of refs) expect(items).toContain(name);
    expect(JSON.stringify(loot)).toContain('[[Caravan Silver Dagger');
    expect(Object.keys(exampleFiles)).toEqual(
      expect.arrayContaining([
        'Start Here.md',
        'DM Summary.md',
        'cards/warren-cards.json',
        'items/Caravan Silver Dagger.json',
      ]),
    );
    const cards = parseDataFile(exampleFiles['cards/warren-cards.json']);
    expect(cards.status === 'valid' && cards.type).toBe('cardIndex');
  });

  it('has no two example files whose names differ only by letter case', () => {
    const lower = Object.keys(exampleFiles).map((p) => p.toLowerCase());
    expect(new Set(lower).size).toBe(lower.length);
  });

  it('accepts newly created files', () => {
    expect(parseDataFile(serializeDataFile(newDataFile('statSheet', 'New'))).status).toBe('valid');
    expect(parseDataFile(serializeDataFile(newDataFile('initiative', 'Fight'))).status).toBe('valid');
    expect(parseDataFile(serializeDataFile(newDataFile('party', 'Heroes'))).status).toBe('valid');
    const tables = parseDataFile(serializeDataFile(newDataFile('tables', 'Loot')));
    expect(tables.status === 'valid' && tables.type).toBe('tables');
  });

  it('keeps unknown fields so other tools do not lose data', () => {
    const data = { ...newDataFile('initiative', 'Fight'), customField: 42 };
    const parsed = parseDataFile(JSON.stringify(data));
    expect(parsed.status === 'valid' && (parsed.data as Record<string, unknown>).customField).toBe(42);
  });

  it('reports broken JSON, unknown types and schema problems', () => {
    expect(parseDataFile('{').status).toBe('invalid');
    expect(parseDataFile('{"type":"spell"}').status).toBe('unknown');
    const wrong = parseDataFile(JSON.stringify({ ...newDataFile('statSheet', 'X'), xp: 'lots' }));
    expect(wrong.status).toBe('invalid');
    expect(wrong.status === 'invalid' && wrong.errors.join()).toContain('xp');
  });
});

describe('spell list', () => {
  it('are a data file type that can be created and read back', () => {
    const created = newDataFile('spellList', 'Spells');
    const parsed = parseDataFile(serializeDataFile(created));
    expect(parsed.status).toBe('valid');
    expect(parsed.status === 'valid' && parsed.type).toBe('spellList');
  });
});

describe('card index files', () => {
  it('start empty, round-trip and keep cards of every kind', () => {
    const fresh = newDataFile('cardIndex', 'Cards');
    expect(parseDataFile(serializeDataFile(fresh)).status).toBe('valid');
    const file = {
      type: 'cardIndex',
      version: 1,
      name: 'Cards',
      cards: [
        { kind: 'table', id: 't', name: 'Loot', rows: [{ id: 'r', text: 'Coin' }] },
        { kind: 'spell', id: 's', name: 'Shield', level: 1 },
        { kind: 'feature', id: 'f', name: 'Rage', description: 'Angry.' },
        { kind: 'item', id: 'i', name: 'Rope', quantity: 2 },
        { kind: 'stat', id: 'x', name: 'Goblin', file: 'creatures/goblin.json' },
      ],
    };
    const parsed = parseDataFile(JSON.stringify(file));
    expect(parsed.status).toBe('valid');
    expect(parsed.status === 'valid' && (parsed.data as { cards: unknown[] }).cards).toHaveLength(5);
  });

  it('refuses a card of an unknown kind', () => {
    const parsed = parseDataFile(
      JSON.stringify({ type: 'cardIndex', version: 1, name: 'C', cards: [{ kind: 'dragon', id: 'd', name: 'x' }] }),
    );
    expect(parsed.status).toBe('invalid');
  });
});

describe('item files', () => {
  it('start with a name, round-trip and keep notes, contents and a link', () => {
    const fresh = newDataFile('item', 'Rope');
    expect(fresh).toMatchObject({ type: 'item', version: 1, name: 'Rope' });
    expect(parseDataFile(serializeDataFile(fresh)).status).toBe('valid');
    const file = {
      type: 'item',
      version: 1,
      name: 'Pack',
      notes: 'A **pack**.',
      contents: [{ name: 'Rope', quantity: 1 }],
      link: { global: 'Pack', sync: true },
    };
    const parsed = parseDataFile(JSON.stringify(file));
    expect(parsed.status === 'valid' && parsed.type).toBe('item');
    expect(parsed.status === 'valid' && parsed.data).toMatchObject(file);
  });
});
