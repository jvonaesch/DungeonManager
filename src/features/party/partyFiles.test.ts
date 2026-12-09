import { describe, expect, it } from 'vitest';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { exampleFiles } from '../campaign/example';
import { newParty, partySchema } from '../../types/party';
import { serializeDataFile } from '../../types/dataFile';
import { readDroppedFiles, readDroppedSheets } from './partyFiles';
import { adHocMember } from './partyMembers';

const ARIA = 'characters/aria-windrunner.json';

describe('party files', () => {
  it('reads members written as stat sheet paths as synced members', () => {
    const party = partySchema.parse({ ...newParty('Old'), members: [ARIA] });
    expect(party.members).toEqual([
      {
        id: ARIA,
        name: 'aria-windrunner',
        statSheet: ARIA,
        sync: true,
        hp: { current: 0, max: 0, temp: 0 },
        statusEffects: [],
        concentration: null,
      },
    ]);
  });

  it('reads a dropped stat sheet as itself and a party as its members', async () => {
    const fs = new MemoryFs('Test', {
      ...exampleFiles,
      'parties/two.json': serializeDataFile({
        ...newParty('Two'),
        members: [
          ...partySchema.parse({ ...newParty('x'), members: [ARIA, 'gone.json'] }).members,
          { ...adHocMember('Torch bearer'), id: 'torch-bearer' },
        ],
      }),
    });
    const sheet = await readDroppedSheets(fs, ARIA);
    expect(sheet.ok && sheet.entries.map((e) => e.kind === 'sheet' && e.path)).toEqual([ARIA]);
    const party = await readDroppedSheets(fs, 'parties/two.json');
    // The synced member takes its sheet's name; the one whose sheet is gone is skipped.
    expect(party.ok && party.entries.map((e) => e.kind === 'member' && [e.member.name, !!e.sheet])).toEqual([
      ['Aria Windrunner', true],
      ['Torch bearer', false],
    ]);
    expect(await readDroppedSheets(fs, 'encounters/goblin-ambush.json')).toEqual({
      ok: false,
      error: 'Only stat sheets and parties can be added here.',
    });
  });

  it('reads several dropped files, keeping what can be added and the first error', async () => {
    const fs = new MemoryFs('Test', exampleFiles);
    const goblin = 'creatures/goblin.json';
    const result = await readDroppedFiles(
      fs,
      [ARIA, 'encounters/goblin-ambush.json', goblin, 'parties/self.json'],
      'parties/self.json',
    );
    expect(result.entries.map((e) => e.kind === 'sheet' && e.path)).toEqual([ARIA, goblin]);
    expect(result.error).toBe('Only stat sheets and parties can be added here.');
  });
});
