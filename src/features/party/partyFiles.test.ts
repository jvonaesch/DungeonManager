import { describe, expect, it } from 'vitest';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { exampleFiles } from '../campaign/example';
import { newParty, withMembers } from '../../types/party';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { serializeDataFile } from '../../types/dataFile';
import { readDroppedSheets, restParty } from './partyFiles';

const ARIA = 'characters/aria-windrunner.json';

describe('party files', () => {
  it('adds members once, in order', () => {
    const party = withMembers(newParty('Heroes'), ['a.json', 'b.json', 'a.json']);
    expect(party.members).toEqual(['a.json', 'b.json']);
    expect(withMembers(party, ['b.json'])).toBe(party);
  });

  it('reads a dropped stat sheet as itself and a party as its valid members', async () => {
    const fs = new MemoryFs('Test', {
      ...exampleFiles,
      'parties/two.json': serializeDataFile({ ...newParty('Two'), members: [ARIA, 'gone.json'] }),
    });
    const sheet = await readDroppedSheets(fs, ARIA);
    expect(sheet.ok && sheet.sheets.map((s) => s.path)).toEqual([ARIA]);
    const party = await readDroppedSheets(fs, 'parties/two.json');
    expect(party.ok && party.sheets.map((s) => s.sheet.name)).toEqual(['Aria Windrunner']);
    expect(await readDroppedSheets(fs, 'encounters/goblin-ambush.json')).toEqual({
      ok: false,
      error: 'Only stat sheets and parties can be added here.',
    });
  });

  it('rests the whole party and says what came back for whom', () => {
    const hurt: StatSheet = { ...newStatSheet('Mira'), hitPoints: { current: 2, max: 10, temp: 0 } };
    const fresh = newStatSheet('Bren');
    const { changed, message } = restParty(
      [
        { path: 'mira.json', sheet: hurt },
        { path: 'bren.json', sheet: fresh },
      ],
      'long',
    );
    expect(changed).toEqual([{ path: 'mira.json', sheet: { ...hurt, hitPoints: { current: 10, max: 10, temp: 0 } } }]);
    expect(message).toBe('Long rest: Mira (Hit points).');
    expect(restParty([{ path: 'bren.json', sheet: fresh }], 'short').message).toBe('Short rest: nothing to restore.');
  });
});
