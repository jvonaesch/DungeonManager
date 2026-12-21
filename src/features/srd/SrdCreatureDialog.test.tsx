import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { SrdCreatureDialog } from './SrdCreatureDialog';
import { closeSrdCreatures, openSrdCreatures } from './creaturePicker';
import { clearSrdCache } from './srdApi';
import { clearOpen5eCache } from './open5eApi';
import { useSrdPrefs } from './srdPrefs';
import { InitiativeView } from '../initiative/InitiativeView';
import { LibraryDialog } from '../library/LibraryDialog';
import { SheetDropDialog } from '../library/SheetDropDialog';
import { defaultSettings, useSettings, type Settings } from '../settings/settingsStore';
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

const menagerie = {
  key: 'a5e-mm',
  name: 'Monstrous Menagerie',
  gamesystem: { key: 'a5e' },
  publisher: { key: 'en-publishing' },
};
/** Open5e answers by path (shaped like the API v2). */
const open5e: Record<string, unknown> = {
  '/v2/documents/': { results: [menagerie] },
  '/v2/creatures/': {
    results: [
      {
        key: 'a5e-mm_hobgoblin',
        name: 'Hobgoblin',
        document: menagerie,
        size: { name: 'Medium' },
        type: { name: 'Humanoid' },
        ability_scores: { strength: 12, dexterity: 12, constitution: 12, intelligence: 10, wisdom: 10, charisma: 10 },
        armor_class: 18,
        hit_points: 11,
        hit_dice: '2d8+2',
        challenge_rating: 0.5,
        speed: { walk: 30 },
        actions: [],
      },
    ],
  },
};

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  clearSrdCache();
  clearOpen5eCache();
  closeSrdCreatures();
  useSrdPrefs.setState({ source: '2014' });
  useSettings.setState(defaultSettings);
  fs = new MemoryFs('Test', { 'encounters/ambush.json': JSON.stringify(newInitiative('Ambush')) });
  await useCampaign.getState().openFs(fs, 'folder');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.startsWith('https://api.open5e.com')) {
        const answer = open5e[new URL(url).pathname];
        return answer ? new Response(JSON.stringify(answer)) : new Response('', { status: 404 });
      }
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
  expect(screen.getAllByText(/AC 15 · HP 7 · Speed 30 ft\./).length).toBeGreaterThan(0);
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

  it('creates a stat sheet from an A5e creature on Open5e', async () => {
    useSrdPrefs.setState({ source: 'a5e' });
    const openFile = vi.spyOn(useWorkspace.getState(), 'openFile').mockImplementation(() => {});
    render(<SrdCreatureDialog />);
    act(() => openSrdCreatures({ target: 'file', parent: 'encounters' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search the SRD', hidden: true }), {
      target: { value: 'hob' },
    });
    fireEvent.click(
      await screen.findByRole('button', {
        name: /^Hobgoblin.*A5e · Monstrous Menagerie · Medium humanoid · CR 1\/2/,
        hidden: true,
      }),
    );
    expect(screen.getAllByText(/AC 18 · HP 11 \(2d8\+2\) · Speed 30 ft\./).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Create stat sheet', hidden: true }));
    await waitFor(() => expect(openFile).toHaveBeenCalledWith('encounters/Hobgoblin.json', { mode: 'edit' }));
    expect(await readSheet('encounters/Hobgoblin.json')).toMatchObject({
      status: 'valid',
      data: { kind: 'creature', name: 'Hobgoblin', armorClass: 18, challengeRating: '1/2', race: 'Medium humanoid' },
    });
    openFile.mockRestore();
  });

  describe('in an initiative, from the library', () => {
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
          <LibraryDialog />
          <SheetDropDialog />
        </>
      );
    }

    /** Add participants → quantity 2 → Choose library entry → Search the SRD → Goblin → Use this creature → Add 2. */
    async function useGoblin(srdDrop: Settings['srdDrop']) {
      useSettings.setState({ srdDrop });
      render(<Harness />);
      fireEvent.click(screen.getByRole('button', { name: 'Add participants' }));
      fireEvent.change(screen.getByRole('textbox', { name: 'Quantity' }), { target: { value: '2' } });
      fireEvent.click(screen.getByRole('button', { name: 'Choose library entry…' }));
      fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search the SRD', hidden: true }), {
        target: { value: 'gob' },
      });
      const goblin = await screen.findByRole('button', { name: /^Goblin/, hidden: true });
      // The result may still be unfolded from an earlier test.
      if (!screen.queryByRole('button', { name: 'Use this creature', hidden: true })) fireEvent.click(goblin);
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Use this creature', hidden: true })));
      // Picking fills the name; Add adds.
      expect(screen.getByRole('combobox', { name: 'Library entry name' })).toHaveValue('Goblin');
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add 2' })));
    }

    it('adds ad-hoc copies with the setting Store', async () => {
      await useGoblin('card');
      await waitFor(() => expect(latest?.participants).toHaveLength(2));
      expect(latest.participants).toEqual([
        expect.objectContaining({ name: 'Goblin 1', armorClass: 15, hp: { current: 7, max: 7, temp: 0 } }),
        expect.objectContaining({ name: 'Goblin 2', armorClass: 15 }),
      ]);
      expect(latest.participants[0].statSheet).toBeUndefined();
    });

    it('saves a stat sheet next to the initiative and links the copies with the setting File', async () => {
      await useGoblin('file');
      await waitFor(() => expect(latest?.participants).toHaveLength(2));
      expect(latest.participants.map((p) => [p.name, p.statSheet, p.sync])).toEqual([
        ['Goblin 1', 'encounters/Goblin.json', false],
        ['Goblin 2', 'encounters/Goblin.json', false],
      ]);
      expect(await readSheet('encounters/Goblin.json')).toMatchObject({ status: 'valid', data: { kind: 'creature' } });
    });

    it('asks with the setting Ask', async () => {
      await useGoblin('ask');
      fireEvent.click(await screen.findByRole('button', { name: /Add ad hoc/, hidden: true }));
      await waitFor(() => expect(latest?.participants).toHaveLength(2));
      expect(latest.participants[0].statSheet).toBeUndefined();
    });
  });
});
