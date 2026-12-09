import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { SrdCreatureDialog } from './SrdCreatureDialog';
import { closeSrdCreatures, openSrdCreatures } from './creaturePicker';
import { clearSrdCache } from './srdApi';
import { useSrdPrefs } from './srdPrefs';
import { InitiativeView } from '../initiative/InitiativeView';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { newInitiative, type Initiative } from '../../types/initiative';
import { parseDataFile } from '../../types/dataFile';

// Shortened answers of the D&D 5e API (SRD 5.1, CC BY 4.0).
const srd: Record<string, unknown> = {
  '/api/2014/monsters': {
    results: [
      { index: 'goblin', name: 'Goblin', url: '/api/2014/monsters/goblin' },
      { index: 'wolf', name: 'Wolf', url: '/api/2014/monsters/wolf' },
    ],
  },
  '/api/2014/monsters/goblin': {
    index: 'goblin',
    name: 'Goblin',
    url: '/api/2014/monsters/goblin',
    size: 'Small',
    type: 'humanoid',
    subtype: 'goblinoid',
    armor_class: [{ value: 15 }],
    hit_points: 7,
    speed: { walk: '30 ft.' },
    strength: 8,
    dexterity: 14,
    constitution: 10,
    intelligence: 10,
    wisdom: 8,
    charisma: 8,
    challenge_rating: 0.25,
    proficiency_bonus: 2,
    xp: 50,
    actions: [],
  },
};

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  clearSrdCache();
  closeSrdCreatures();
  useSrdPrefs.setState({ edition: '2014' });
  fs = new MemoryFs('Test', { 'encounters/ambush.json': JSON.stringify(newInitiative('Ambush')) });
  await useCampaign.getState().openFs(fs, 'folder');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = srd[url.replace('https://www.dnd5eapi.co', '')];
      return body ? new Response(JSON.stringify(body)) : new Response('', { status: 404 });
    }),
  );
});

async function pickGoblin() {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search the SRD', hidden: true }), {
    target: { value: 'gob' },
  });
  fireEvent.click(
    await screen.findByRole('button', { name: /^Goblin.*Small humanoid \(goblinoid\) · CR 1\/4/, hidden: true }),
  );
  expect(screen.getByText(/AC 15 · HP 7 · Speed 30 ft\./)).toBeInTheDocument();
}

const readSheet = async (path: string) => parseDataFile((await fs.readText(path)).text);

describe('SRD creature import', () => {
  it('creates a creature stat sheet in the chosen folder', async () => {
    const openFile = vi.spyOn(useWorkspace.getState(), 'openFile').mockImplementation(() => {});
    render(<SrdCreatureDialog />);
    act(() => openSrdCreatures({ target: 'file', parent: 'encounters' }));
    expect(screen.getByRole('heading', { name: 'New stat sheet from the SRD', hidden: true })).toBeInTheDocument();
    await pickGoblin();
    fireEvent.click(screen.getByRole('button', { name: 'Create stat sheet', hidden: true }));
    await waitFor(() => expect(openFile).toHaveBeenCalledWith('encounters/Goblin.json', { mode: 'edit' }));
    expect(await readSheet('encounters/Goblin.json')).toMatchObject({
      status: 'valid',
      data: { kind: 'creature', name: 'Goblin', armorClass: 15, challengeRating: '1/4' },
    });
    openFile.mockRestore();
  });

  describe('in an initiative', () => {
    let latest: Initiative;
    function Harness() {
      const [initiative, setInitiative] = useState(newInitiative('Ambush'));
      return (
        <>
          <InitiativeView
            path="encounters/ambush.json"
            initiative={initiative}
            mode="view"
            writable
            onChange={(next) => {
              latest = next;
              setInitiative(next);
            }}
          />
          <SrdCreatureDialog />
        </>
      );
    }

    async function openSearch() {
      render(<Harness />);
      fireEvent.click(screen.getByRole('button', { name: 'Add participants' }));
      fireEvent.click(screen.getByRole('button', { name: /From SRD/ }));
      expect(screen.getByRole('heading', { name: 'Add a creature from the SRD', hidden: true })).toBeInTheDocument();
      await pickGoblin();
      fireEvent.change(screen.getByRole('textbox', { name: 'Number of creatures', hidden: true }), {
        target: { value: '2' },
      });
    }

    it('adds ad-hoc participants with the creature’s numbers', async () => {
      await openSearch();
      fireEvent.click(screen.getByRole('button', { name: 'Add to initiative', hidden: true }));
      expect(latest.participants).toEqual([
        expect.objectContaining({
          name: 'Goblin 1',
          armorClass: 15,
          dexModifier: 2,
          speed: 30,
          hp: { current: 7, max: 7, temp: 0 },
        }),
        expect.objectContaining({ name: 'Goblin 2', armorClass: 15 }),
      ]);
      expect(latest.participants[0].statSheet).toBeUndefined();
    });

    it('saves a stat sheet next to the initiative and links the copies to it', async () => {
      await openSearch();
      fireEvent.click(screen.getByRole('button', { name: 'Add with stat sheet', hidden: true }));
      await waitFor(() => expect(latest?.participants).toHaveLength(2));
      expect(latest.participants.map((p) => [p.name, p.statSheet, p.sync])).toEqual([
        ['Goblin 1', 'encounters/Goblin.json', false],
        ['Goblin 2', 'encounters/Goblin.json', false],
      ]);
      expect(await readSheet('encounters/Goblin.json')).toMatchObject({ status: 'valid', data: { kind: 'creature' } });
    });
  });
});
