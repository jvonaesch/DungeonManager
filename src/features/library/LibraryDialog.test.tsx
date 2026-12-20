import { EditorView } from '@codemirror/view';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { LibraryDialog } from './LibraryDialog';
import { MenuHost } from '../../app/menu/MenuHost';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { FEATURE_LIBRARY_FILE, useFeatureLibrary } from './featureLibrary';
import { Toolbar } from '../../app/layout/Toolbar';
import { ConfirmDialog } from '../../app/dialogs/ConfirmDialog';
import { SPELL_LIBRARY_FILE, useSpellLibrary } from './spellLibrary';
import { useItemLibrary } from './itemLibrary';
import { serializeDataFile } from '../../types/dataFile';
import { newCardIndex } from '../../types/cardIndex';
import { clearSrdCache } from '../srd/srdApi';
import { useSrdPrefs } from '../srd/srdPrefs';
import { clearOpen5eCache } from '../srd/open5eApi';

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
  useFeatureLibrary.setState({ campaign: [], global: [], error: null });
  useSpellLibrary.setState({ campaign: [], global: [], error: null });
  useSrdPrefs.setState({ source: '2024' });
  clearSrdCache();
  clearOpen5eCache();
  vi.unstubAllGlobals();
});

function renderSheet(sheet: StatSheet) {
  const onChange = vi.fn();
  render(
    <>
      <StatSheetView path="a.json" sheet={sheet} mode="edit" writable onChange={onChange} />
      <LibraryDialog />
      <MenuHost />
    </>,
  );
  return onChange;
}

describe('feature library dialog', () => {
  it('saves a feature from one sheet and adds it to another', async () => {
    const elf = { ...newStatSheet('Aria'), features: [{ name: 'Darkvision', description: '60 ft.', source: 'Elf' }] };
    renderSheet(elf);
    fireEvent.click(screen.getByRole('button', { name: 'Darkvision actions' }));
    // Library options sit in the *Library* submenu.
    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Library' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Save to global library' })));
    expect(screen.getByText('Saved to global library')).toBeInTheDocument();
    expect(useFeatureLibrary.getState().global).toHaveLength(1);

    cleanup();
    const onChange = renderSheet(newStatSheet('Borin'));
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    expect(screen.getByRole('heading', { name: 'Add from library', hidden: true })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search features', hidden: true }), {
      target: { value: 'dark' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Darkvision/, hidden: true }));
    // Pressing the entry opens a preview popup; its button adds the feature.
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Use this feature', hidden: true })));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        features: [
          { name: 'Darkvision', description: '60 ft.', source: 'Elf', link: { global: 'Darkvision', sync: true } },
        ],
      }),
    );
    // The feature is linked to the global library: nothing is copied into the campaign library.
    expect(useFeatureLibrary.getState().campaign).toEqual([]);
  });

  it('edits both libraries from the toolbar', async () => {
    useFeatureLibrary.setState({ global: [{ name: 'Rage', description: 'Old' }] });
    render(
      <>
        <Toolbar />
        <LibraryDialog />
        <ConfirmDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    const campaign = screen.getByRole('region', { name: 'This campaign', hidden: true });

    // New campaign feature.
    fireEvent.click(within(campaign).getByRole('button', { name: 'New feature', hidden: true }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Feature name', hidden: true }), {
      target: { value: 'Pack Tactics' },
    });
    const box = await screen.findByRole('textbox', { name: 'Description', hidden: true });
    const view = EditorView.findFromDOM(box.closest<HTMLElement>('.cm-editor')!)!;
    act(() => view.dispatch({ changes: { from: 0, insert: 'Advantage near allies.' } }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Create feature', hidden: true })));
    expect(useFeatureLibrary.getState().campaign).toEqual([
      { name: 'Pack Tactics', description: 'Advantage near allies.' },
    ]);
    expect(await fs.exists(FEATURE_LIBRARY_FILE)).toBe(true);
    // Saving keeps the popup open, in view mode.
    expect(screen.getByRole('button', { name: 'Edit', hidden: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }));

    // Edit (and rename) a global feature.
    const global = screen.getByRole('region', { name: 'All campaigns', hidden: true });
    fireEvent.click(within(global).getByRole('button', { name: /^Rage/, hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit', hidden: true }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Feature name', hidden: true }), {
      target: { value: 'Rage (2024)' },
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save', hidden: true })));
    expect(useFeatureLibrary.getState().global).toEqual([{ name: 'Rage (2024)', description: 'Old' }]);
    expect(screen.getByRole('button', { name: 'Edit', hidden: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }));

    // Copy the campaign feature to the global library.
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Copy Pack Tactics to the global library', hidden: true })),
    );
    expect(useFeatureLibrary.getState().global.map((f) => f.name)).toEqual(['Pack Tactics', 'Rage (2024)']);
  });

  it('opens an entry in a popup with its buttons at the bottom', async () => {
    useFeatureLibrary.setState({ global: [{ name: 'Rage', description: 'Old' }] });
    const onChange = renderSheet(newStatSheet('Borin'));
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    // Picking previews the entry first; Cancel adds nothing.
    fireEvent.click(screen.getByRole('button', { name: /^Rage/, hidden: true }));
    const use = screen.getByRole('button', { name: 'Use this feature', hidden: true });
    expect(use.closest('.popup__footer')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel', hidden: true }).closest('.popup__footer')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel', hidden: true }));
    expect(screen.queryByRole('button', { name: 'Use this feature', hidden: true })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
    cleanup();

    // Editing in the library: Save sits in the popup footer.
    render(
      <>
        <Toolbar />
        <LibraryDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('button', { name: /^Rage/, hidden: true }));
    // An existing entry opens to be read, with an Edit button.
    expect(screen.queryByRole('button', { name: 'Save', hidden: true })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Edit', hidden: true }));
    expect(screen.getByRole('button', { name: 'Save', hidden: true }).closest('.popup__footer')).not.toBeNull();
  });

  it('asks before deleting a library entry and keeps it when cancelled', async () => {
    useFeatureLibrary.setState({ global: [{ name: 'Rage', description: '' }] });
    render(
      <>
        <Toolbar />
        <LibraryDialog />
        <ConfirmDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Rage from the library', hidden: true }));
    expect(
      screen.getByRole('heading', { name: 'Delete “Rage” from the global library?', hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getByText(/cannot be undone/)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cancel', hidden: true })));
    expect(useFeatureLibrary.getState().global).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Delete Rage from the library', hidden: true }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Delete for good', hidden: true })));
    expect(useFeatureLibrary.getState().global).toHaveLength(0);
  });
});

/** Answers of the D&D 5e API by path (shortened). */
const srd: Record<string, unknown> = {
  '/api/2014/feats': {
    count: 1,
    results: [{ index: 'grappler', name: 'Grappler', url: '/api/2014/feats/grappler' }],
  },
  '/api/2014/feats/grappler': {
    index: 'grappler',
    name: 'Grappler',
    url: '/api/2014/feats/grappler',
    prerequisites: [{ minimum_score: 13, ability_score: { index: 'str', name: 'STR' } }],
    desc: ['You have advantage on attack rolls against a creature you are grappling.'],
  },
  '/api/2014/features': { count: 0, results: [] },
  '/api/2024/features': { count: 0, results: [] },
  '/api/2014/backgrounds': { count: 0, results: [] },
  '/api/2024/backgrounds': { count: 0, results: [] },
  '/api/2024/feats': {
    count: 2,
    results: [
      { index: 'alert', name: 'Alert', url: '/api/2024/feats/alert' },
      { index: 'grappler', name: 'Grappler', url: '/api/2024/feats/grappler' },
    ],
  },
  '/api/2024/feats/alert': {
    index: 'alert',
    name: 'Alert',
    url: '/api/2024/feats/alert',
    type: 'origin',
    description: 'Initiative.',
  },
  '/api/2024/feats/grappler': {
    index: 'grappler',
    name: 'Grappler',
    url: '/api/2024/feats/grappler',
    type: 'general',
    prerequisites: { minimum_level: 4 },
    description: '**Punch and Grab.** When you hit…',
  },
  '/api/2014/spells': {
    count: 1,
    results: [{ index: 'fireball', name: 'Fireball', url: '/api/2014/spells/fireball' }],
  },
  '/api/2014/spells/fireball': {
    index: 'fireball',
    name: 'Fireball',
    url: '/api/2014/spells/fireball',
    level: 3,
    school: { name: 'Evocation' },
    casting_time: '1 action',
    range: '150 feet',
    components: ['V', 'S'],
    duration: 'Instantaneous',
    damage: { damage_at_slot_level: { '3': '8d6' } },
    desc: ['A bright streak flashes…'],
  },
};

const a5eGuide = {
  key: 'a5e-ag',
  name: "Adventurer's Guide",
  gamesystem: { key: 'a5e' },
  publisher: { key: 'en-publishing' },
};
/** Open5e answers by path, without the query. */
const open5e: Record<string, unknown> = {
  '/v2/documents/': {
    results: [
      a5eGuide,
      { key: 'srd-2014', name: 'SRD 5.1', gamesystem: { key: '5e-2014' }, publisher: { key: 'wizards-of-the-coast' } },
    ],
  },
  '/v2/feats/': {
    results: [
      {
        key: 'a5e-ag_grappler',
        name: 'Grappler',
        desc: 'You are skilled at grappling.',
        benefits: [{ desc: 'You gain an expertise die on grapple checks.' }],
        prerequisite: '',
        document: a5eGuide,
      },
    ],
  },
  '/v2/backgrounds/': { results: [] },
};

function stubSrd() {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.startsWith('https://api.open5e.com')) {
      const answer = open5e[new URL(url).pathname];
      return answer ? new Response(JSON.stringify(answer)) : new Response('', { status: 404 });
    }
    const body = srd[url.replace('https://www.dnd5eapi.co', '')];
    return body ? new Response(JSON.stringify(body)) : new Response('', { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('SRD search in the library dialog', () => {
  it('searches all editions and categories by default, and saves a 2024 feat to the campaign library', async () => {
    stubSrd();
    useSrdPrefs.setState({ source: 'all' });
    render(
      <>
        <Toolbar />
        <LibraryDialog />
        <ConfirmDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search the SRD', hidden: true }), {
      target: { value: 'grap' },
    });
    expect(
      await screen.findByRole('button', { name: /^Grappler.*SRD 5\.1 · Feats/, hidden: true }),
    ).toBeInTheDocument();
    const result = await screen.findByRole('button', {
      name: /^Grappler.*SRD 5\.2 · Feats · General feat · Level 4\+/,
      hidden: true,
    });
    expect(screen.queryByRole('button', { name: /^Alert/, hidden: true })).toBeNull();
    fireEvent.click(result);
    expect(screen.getByText(/Prerequisite: Level 4\+/)).toBeInTheDocument();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Save to campaign library', hidden: true })),
    );
    expect(useFeatureLibrary.getState().campaign).toEqual([
      {
        name: 'Grappler',
        description: 'Prerequisite: Level 4+\nPunch and Grab. When you hit…',
        source: 'General feat · SRD 5.2',
      },
    ]);
    expect(screen.getByRole('button', { name: 'Saved to campaign library', hidden: true })).toBeInTheDocument();
    expect(screen.getByText(/CC BY 4\.0/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'System Reference Document 5.1', hidden: true })).toBeInTheDocument();
  });

  it('searches A5e on Open5e and saves a feat with its book as source', async () => {
    const fetchMock = stubSrd();
    useSrdPrefs.setState({ source: 'a5e' });
    render(
      <>
        <Toolbar />
        <LibraryDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
    expect(screen.getByText('Type at least 2 letters to search Open5e.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search the SRD', hidden: true }), {
      target: { value: 'grap' },
    });
    const result = await screen.findByRole('button', {
      name: /^Grappler.*A5e · Adventurer's Guide · Feats · Feat/,
      hidden: true,
    });
    // Only Open5e is asked, for the A5e books.
    expect(fetchMock.mock.calls.every(([url]) => String(url).startsWith('https://api.open5e.com'))).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('document__key__in=a5e-ag&'));
    fireEvent.click(result);
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Save to campaign library', hidden: true })),
    );
    expect(useFeatureLibrary.getState().campaign).toEqual([
      {
        name: 'Grappler',
        description: 'You are skilled at grappling.\n- You gain an expertise die on grapple checks.',
        source: "Feat · A5e · Adventurer's Guide",
      },
    ]);
    expect(screen.getByRole('link', { name: 'Open5e', hidden: true })).toBeInTheDocument();
    expect(screen.queryByText(/CC BY 4\.0/)).toBeNull();
  });

  it('offers official content only and leaves Open5e out', async () => {
    const fetchMock = stubSrd();
    useSrdPrefs.setState({ source: 'official' });
    render(
      <>
        <Toolbar />
        <LibraryDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search the SRD', hidden: true }), {
      target: { value: 'grap' },
    });
    expect(await screen.findByRole('button', { name: /^Grappler.*SRD 5\.2/, hidden: true })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('open5e'))).toBe(false);
    expect(screen.queryByText(/search Open5e/)).toBeNull();
  });

  it('explains that 2024 invocations are missing', () => {
    stubSrd();
    render(
      <>
        <Toolbar />
        <LibraryDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Category', hidden: true }), {
      target: { value: 'invocations' },
    });
    expect(screen.getByText(/no 2024 eldritch invocations/)).toBeInTheDocument();
  });

  it('shows an error with a retry button when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')));
    render(
      <>
        <Toolbar />
        <LibraryDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
    expect(await screen.findByRole('alert', { hidden: true })).toHaveTextContent('Could not reach the SRD API');
    stubSrd();
    fireEvent.click(screen.getByRole('button', { name: 'Try again', hidden: true }));
    expect(await screen.findByRole('button', { name: /^Alert/, hidden: true })).toBeInTheDocument();
  });

  it('adds a 2014 SRD spell to a sheet and keeps it in the spell library', async () => {
    stubSrd();
    useSrdPrefs.setState({ source: '2014' });
    const sheet = { ...newStatSheet('Mira'), spellcasting: { ability: 'int' as const, slots: [], spells: [] } };
    const onChange = renderSheet(sheet);
    fireEvent.click(screen.getByRole('button', { name: 'Add spell from library' }));
    expect(screen.queryByRole('radiogroup', { name: 'Library type', hidden: true })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
    // The SRD data loads on the first search, which can take over a second while the whole suite runs.
    fireEvent.click(
      await screen.findByRole('button', { name: /^Fireball.*Level 3 Evocation/, hidden: true }, { timeout: 5000 }),
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add to sheet', hidden: true })));
    const fireball = {
      name: 'Fireball',
      level: 3,
      damage: '8d6',
      source: 'SRD 5.1',
      school: 'Evocation',
      castingTime: '1 action',
      range: '150 feet',
      components: 'V, S',
      duration: 'Instantaneous',
      description: 'A bright streak flashes…',
    };
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ spellcasting: expect.objectContaining({ spells: [fireball] }) }),
    );
    expect(useSpellLibrary.getState().campaign).toEqual([fireball]);
    expect(await fs.exists(SPELL_LIBRARY_FILE)).toBe(true);
  });
});

describe('spell library', () => {
  it('adds a spell with its level in the toolbar dialog and saves one from a sheet', async () => {
    render(
      <>
        <Toolbar />
        <LibraryDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Spells', hidden: true }));
    const global = screen.getByRole('region', { name: 'All campaigns', hidden: true });
    fireEvent.click(within(global).getByRole('button', { name: 'New spell', hidden: true }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Spell name', hidden: true }), {
      target: { value: 'Shield' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Spell level', hidden: true }), {
      target: { value: '1' },
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Create spell', hidden: true })));
    expect(useSpellLibrary.getState().global).toEqual([{ name: 'Shield', level: 1 }]);
    expect(within(global).getByRole('button', { name: /^Shield.*Level 1/, hidden: true })).toBeInTheDocument();

    cleanup();
    const sheet = {
      ...newStatSheet('Mira'),
      spellcasting: { ability: 'int' as const, slots: [], spells: [{ name: 'Light', level: 0, prepared: true }] },
    };
    renderSheet(sheet);
    fireEvent.click(screen.getByRole('button', { name: 'Light actions' }));
    // Library options sit in the *Library* submenu.
    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'Library' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Save to campaign library' })));
    expect(useSpellLibrary.getState().campaign).toEqual([{ name: 'Light', level: 0 }]);
  });
});

describe('creating files from library entries', () => {
  it('creates an item file from a global library item by right-click, and from its popup', async () => {
    useItemLibrary.setState({ global: [{ name: 'Rope', notes: 'Hempen' }], campaign: [], error: null });
    render(
      <>
        <Toolbar />
        <LibraryDialog />
        <MenuHost />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Items', hidden: true }));
    const row = screen.getByRole('button', { name: /^Rope/, hidden: true });
    fireEvent.contextMenu(row);
    await act(async () => fireEvent.click(await screen.findByRole('menuitem', { name: 'Create item file' })));
    expect(JSON.parse((await fs.readText('Rope.json')).text)).toMatchObject({
      type: 'item',
      name: 'Rope',
      notes: 'Hempen',
    });
  });

  it('adds a library spell to a card index, linked to its library entry', async () => {
    await fs.writeText('Spells.json', serializeDataFile(newCardIndex('Spells')));
    await useCampaign.getState().refresh();
    useSpellLibrary.setState({
      global: [{ name: 'Fireball', level: 3, description: 'Boom' }],
      campaign: [],
      error: null,
    });
    render(
      <>
        <Toolbar />
        <LibraryDialog />
        <MenuHost />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Spells', hidden: true }));
    fireEvent.contextMenu(screen.getByRole('button', { name: /^Fireball/, hidden: true }));
    fireEvent.pointerEnter(await screen.findByRole('menuitem', { name: 'Add to card index' }));
    await act(async () => fireEvent.click(await screen.findByRole('menuitem', { name: 'Spells.json' })));
    const saved = JSON.parse((await fs.readText('Spells.json')).text);
    expect(saved.cards[0]).toMatchObject({ kind: 'spell', name: 'Fireball', link: { global: 'Fireball', sync: true } });
  });
});
