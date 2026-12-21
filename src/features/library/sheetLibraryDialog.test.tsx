import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { LibraryDialog } from './LibraryDialog';
import { MenuHost } from '../../app/menu/MenuHost';
import { Toolbar } from '../../app/layout/Toolbar';
import { ConfirmDialog } from '../../app/dialogs/ConfirmDialog';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { FileTree } from '../campaign/FileTree';
import { useTreeUi } from '../campaign/treeUi';
import { startCreateFromLibrary } from '../campaign/actions';
import { useWorkspace } from '../workspace/workspaceStore';
import { InitiativeView } from '../initiative/InitiativeView';
import { newInitiative, type Initiative } from '../../types/initiative';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { parseDataFile } from '../../types/dataFile';
import { closeLibrary } from './libraryPicker';
import { SHEET_LIBRARY_FILE, useSheetLibrary } from './sheetLibrary';
import { clearSrdCache } from '../srd/srdApi';
import { useSrdPrefs } from '../srd/srdPrefs';

const goblin: StatSheet = {
  ...newStatSheet('Goblin'),
  kind: 'creature',
  challengeRating: '1/4',
  armorClass: 15,
  hitPoints: { current: 2, max: 7, temp: 0 },
};

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
  useSheetLibrary.setState({ campaign: [], global: [], error: null });
  useTreeUi.setState({ edit: null });
  closeLibrary();
});

describe('stat sheet library', () => {
  it('saves the open sheet from its bookmark button, also in view mode', async () => {
    render(
      <>
        <StatSheetView path="goblin.json" sheet={goblin} mode="view" writable onChange={vi.fn()} />
        <MenuHost />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save Goblin to the library' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Save to campaign library' })));
    expect(screen.getByText('Saved to campaign library')).toBeInTheDocument();
    expect(useSheetLibrary.getState().campaign).toMatchObject([
      { name: 'Goblin', hitPoints: { current: 7, max: 7, temp: 0 } },
    ]);
    expect(await fs.exists(SHEET_LIBRARY_FILE)).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Save Goblin to the library' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Save to global library' })));
    expect(useSheetLibrary.getState().global.map((s) => s.name)).toEqual(['Goblin']);
  });

  it('lists stat sheets in the library editor and renames them', async () => {
    useSheetLibrary.setState({ global: [goblin] });
    render(
      <>
        <Toolbar />
        <LibraryDialog />
        <ConfirmDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Stat sheets', hidden: true }));
    const global = screen.getByRole('region', { name: 'All campaigns', hidden: true });
    // No "New" button in the library editor (the toolbar has its own new-file buttons).
    const library = global.closest('dialog') as HTMLElement;
    expect(within(library).queryByRole('button', { name: /^New/, hidden: true })).not.toBeInTheDocument();
    expect(within(global).getByText(/Creature · CR 1\/4/)).toBeInTheDocument();

    fireEvent.click(within(global).getByRole('button', { name: /^Goblin/, hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Rename', hidden: true }));
    expect(screen.queryByRole('textbox', { name: 'Description', hidden: true })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Stat sheet name', hidden: true }), {
      target: { value: 'Goblin Scout' },
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save', hidden: true })));
    expect(useSheetLibrary.getState().global).toMatchObject([{ name: 'Goblin Scout', armorClass: 15 }]);
  });

  it('creates a stat sheet file from a library sheet', async () => {
    const openFile = vi.fn();
    useWorkspace.setState({ openFile });
    useSheetLibrary.setState({ global: [goblin] });
    render(
      <>
        <FileTree />
        <LibraryDialog />
      </>,
    );
    act(() => startCreateFromLibrary(''));
    expect(screen.getByRole('heading', { name: 'New stat sheet from library', hidden: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Goblin/, hidden: true }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Use this stat sheet', hidden: true })));

    // The name field proposes the sheet's name; Enter keeps it.
    const input = screen.getByDisplayValue('Goblin');
    fireEvent.keyDown(input, { key: 'Enter' });
    await vi.waitFor(() => expect(openFile).toHaveBeenCalledWith('Goblin.json', { mode: 'edit' }));
    const parsed = parseDataFile((await fs.readText('Goblin.json')).text);
    expect(parsed).toMatchObject({ status: 'valid', data: { name: 'Goblin', kind: 'creature', armorClass: 15 } });
    // A global sheet is not copied into the campaign library: the file holds it now.
    expect(useSheetLibrary.getState().campaign).toEqual([]);
  });

  it('adds creatures from the library to an initiative', async () => {
    useSheetLibrary.setState({ global: [goblin] });
    let latest: Initiative = newInitiative('Ambush');
    function Harness() {
      const [initiative, setInitiative] = useState(latest);
      return (
        <InitiativeView
          initiative={initiative}
          mode="edit"
          writable
          onChange={(next) => {
            latest = next;
            setInitiative(next);
          }}
        />
      );
    }
    render(
      <>
        <Harness />
        <LibraryDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add participants' }));
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Choose library entry…' }));
    fireEvent.click(screen.getByRole('button', { name: /^Goblin/, hidden: true }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Use this stat sheet', hidden: true })));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add 2' })));
    expect(latest.participants).toMatchObject([
      { name: 'Goblin 1', armorClass: 15, hp: { current: 7, max: 7 } },
      { name: 'Goblin 2', armorClass: 15, hp: { current: 7, max: 7 } },
    ]);
  });
});

describe('SRD creatures in the stat sheet library', () => {
  it('searches SRD creatures and saves one as a stat sheet template', async () => {
    clearSrdCache();
    useSrdPrefs.setState({ source: '2014' });
    const srd: Record<string, unknown> = {
      '/api/2014/monsters': { results: [{ index: 'goblin', name: 'Goblin', url: '/api/2014/monsters/goblin' }] },
      '/api/2014/monsters/goblin': {
        index: 'goblin',
        name: 'Goblin',
        url: '/api/2014/monsters/goblin',
        size: 'Small',
        type: 'humanoid',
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
        xp: 50,
        actions: [],
      },
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const body = srd[url.replace('https://www.dnd5eapi.co', '')];
        return body ? new Response(JSON.stringify(body)) : new Response('', { status: 404 });
      }),
    );
    render(
      <>
        <Toolbar />
        <LibraryDialog />
        <ConfirmDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Stat sheets', hidden: true }));
    fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search the SRD', hidden: true }), {
      target: { value: 'gob' },
    });
    fireEvent.click(await screen.findByRole('button', { name: /^Goblin.*CR 1\/4/, hidden: true }));
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Save to campaign library', hidden: true })),
    );
    expect(useSheetLibrary.getState().campaign).toMatchObject([
      { name: 'Goblin', kind: 'creature', armorClass: 15, hitPoints: { current: 7, max: 7 } },
    ]);
    // A creature also has a file type, so the popup offers to create the stat sheet right away.
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Create stat sheet', hidden: true })));
    expect(useCampaign.getState().fs && (await useCampaign.getState().fs!.exists('Goblin.json'))).toBe(true);
    vi.unstubAllGlobals();
  });
});
