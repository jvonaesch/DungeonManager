import { beforeEach, describe, expect, it } from 'vitest';
import { waitFor } from '@testing-library/react';
import { relinkInitiative } from './relink';
import { exampleFiles } from '../campaign/example';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { parseDataFile } from '../../types/dataFile';
import { newInitiative, type Initiative } from '../../types/initiative';

const ENCOUNTER = 'encounters/goblin-ambush.json';

const links = (text: string) =>
  ((parseDataFile(text) as { data: Initiative }).data.participants ?? []).map((p) => p.statSheet);

let fs: MemoryFs;

beforeEach(async () => {
  fs = new MemoryFs('Test', { ...exampleFiles });
  await useCampaign.getState().openFs(fs, 'folder');
  useDocuments.setState({ docs: {} });
});

describe('relinking stat sheets', () => {
  it('rewrites links to a moved file or into a moved folder', () => {
    const init: Initiative = {
      ...newInitiative('Test'),
      participants: [
        {
          id: 'a',
          name: 'A',
          statSheet: 'pcs/a.json',
          initiative: null,
          hp: { current: 1, max: 1, temp: 0 },
          statusEffects: [],
          concentration: null,
        },
        {
          id: 'b',
          name: 'B',
          initiative: null,
          hp: { current: 1, max: 1, temp: 0 },
          statusEffects: [],
          concentration: null,
        },
      ],
    };
    expect(relinkInitiative(init, 'pcs/a.json', 'pcs/b.json')?.participants[0].statSheet).toBe('pcs/b.json');
    expect(relinkInitiative(init, 'pcs', 'party')?.participants[0].statSheet).toBe('party/a.json');
    expect(relinkInitiative(init, 'npcs', 'others')).toBeNull();
  });

  it('updates initiative files when a sheet is renamed in the sidebar', async () => {
    await useCampaign.getState().rename('characters/aria-windrunner.json', 'aria');
    await waitFor(async () => expect(links((await fs.readText(ENCOUNTER)).text)).toContain('characters/aria.json'));
    expect(links((await fs.readText(ENCOUNTER)).text)).not.toContain('characters/aria-windrunner.json');
  });

  it('updates open initiative files through the document store', async () => {
    await useDocuments.getState().load(ENCOUNTER);
    await useCampaign.getState().move('creatures/goblin.json', 'characters');
    await waitFor(() =>
      expect(links(useDocuments.getState().docs[ENCOUNTER].text)).toContain('characters/goblin.json'),
    );
  });
});
