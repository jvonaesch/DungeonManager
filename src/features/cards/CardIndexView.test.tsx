import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { CardIndexView } from './CardIndexView';
import { CARD_DRAG_TYPE, FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE } from './cardEdits';
import { takeSheetItemLink } from '../items/itemLinks';
import { newCardIndex, type CardIndex } from '../../types/cardIndex';
import { isSubmenu, useMenuStore, type MenuEntry, type MenuItem } from '../../app/menu/menuStore';
import { useDocuments } from '../documents/documentStore';
import { newStatSheet } from '../../types/statSheet';
import { parseDataFile, serializeDataFile } from '../../types/dataFile';
import { useLibraryPicker } from '../library/libraryPicker';
import { SRD_DRAG_TYPE } from '../srd/srdDrag';
import { useSettings } from '../settings/settingsStore';

const start: CardIndex = {
  ...newCardIndex('Odds and ends'),
  cards: [
    { kind: 'feature', id: 'a', name: 'Darkvision', description: 'See in the dark.', source: 'Elf' },
    { kind: 'item', id: 'b', name: 'Rope', notes: 'Hempen' },
    { kind: 'spell', id: 'c', name: 'Shield', level: 1, description: 'A barrier of force.' },
    {
      kind: 'table',
      id: 'd',
      name: 'Loot',
      rows: [
        { id: 'r1', text: 'A coin' },
        { id: 'r2', text: 'A gem' },
      ],
    },
    { kind: 'stat', id: 'e', name: 'Goblin', file: 'creatures/goblin.json' },
  ],
};

let latest: CardIndex | undefined;
function Harness({ initial = start, mode = 'view' }: { initial?: CardIndex; mode?: 'view' | 'edit' }) {
  const [file, setFile] = useState(initial);
  return (
    <CardIndexView
      path="cards/odds.json"
      index={file}
      mode={mode}
      writable
      onChange={(next) => {
        latest = next;
        setFile(next);
      }}
    />
  );
}

/** The open menu's items, with the items of its submenus (the *Library* entries are in one). */
const items = (): MenuItem[] =>
  useMenuStore
    .getState()
    .open!.items.flatMap((i) => (i !== 'separator' && isSubmenu(i) ? [i, ...i.submenu] : [i]))
    .filter((i): i is Exclude<MenuEntry, 'separator'> => i !== 'separator') as MenuItem[];
const choose = (label: string) =>
  act(() =>
    items()
      .find((i) => i.label === label)!
      .onSelect(),
  );

beforeEach(() => {
  latest = undefined;
  useMenuStore.setState({ open: null });
  useLibraryPicker.setState({ mode: null }, true);
});

describe('CardIndexView', () => {
  it('searches, filters by kind and sorts the cards without changing the file', () => {
    render(<Harness />);
    const names = () =>
      Array.from(document.querySelectorAll('.card-index__item')).map((e) => e.getAttribute('data-card-kind'));
    expect(names()).toEqual(['feature', 'item', 'spell', 'table', 'stat']);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search cards' }), { target: { value: 'rope' } });
    expect(names()).toEqual(['item']);
    expect(screen.getByText('1 of 5')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    fireEvent.click(screen.getByRole('button', { name: 'Spell' }));
    expect(names()).toEqual(['spell']);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort cards' }), { target: { value: 'kind' } });
    expect(names()).toEqual(['table', 'spell', 'feature', 'item', 'stat']);
    expect(latest).toBeUndefined();
  });

  it('shows a picture card with its caption', () => {
    render(
      <Harness
        initial={{
          ...newCardIndex('Maps'),
          cards: [{ kind: 'picture', id: 'p', name: 'Coast', file: 'maps/coast.png', caption: 'North shore' }],
        }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Coast' })).toBeTruthy();
    expect(screen.getByText('North shore')).toBeTruthy();
  });

  it('shows a card of every kind', () => {
    render(<Harness />);
    expect(screen.getByText('5 cards')).toBeTruthy();
    expect(screen.getByText('Darkvision')).toBeTruthy();
    expect(screen.getByText('See in the dark.')).toBeTruthy();
    expect(screen.getByText('Rope')).toBeTruthy();
    expect(screen.getByText('Hempen')).toBeTruthy();
    const spell = screen.getByRole('listitem', { name: 'Shield' });
    expect(within(spell).getByText('A barrier of force.')).toBeTruthy();
    const table = screen.getByRole('listitem', { name: 'Loot' });
    expect(within(table).getByText('A coin')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Goblin' })).toBeTruthy();
  });

  it('adds blank cards of each kind from the Add card menu', () => {
    render(<Harness initial={newCardIndex('Empty')} />);
    for (const label of ['Random table', 'Spell', 'Feature', 'Item']) {
      fireEvent.click(screen.getByRole('button', { name: 'Add card' }));
      choose(label);
    }
    expect(latest?.cards.map((c) => c.kind)).toEqual(['table', 'spell', 'feature', 'item']);
    expect(new Set(latest?.cards.map((c) => c.id)).size).toBe(4);
  });

  it('opens the library picker for the kind chosen in the library menu', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    choose('Feature…');
    expect(useLibraryPicker.getState()).toMatchObject({ mode: 'pick', kind: 'features' });
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    choose('Spell…');
    expect(useLibraryPicker.getState()).toMatchObject({ mode: 'pick', kind: 'spells' });
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    choose('Random table…');
    expect(useLibraryPicker.getState()).toMatchObject({ mode: 'pick', kind: 'tables' });
  });

  it('adds the picked library feature as a card', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    choose('Feature…');
    const state = useLibraryPicker.getState();
    act(() => {
      if (state.mode === 'pick' && state.kind === 'features')
        state.onPick({ name: 'Rage', description: 'Angry.' }, 'campaign');
    });
    expect(latest?.cards.at(-1)).toMatchObject({ kind: 'feature', name: 'Rage', description: 'Angry.' });
  });

  it('has an options menu on feature and item cards: edit, move and remove', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Rope actions' }));
    expect(items().map((i) => i.label)).toEqual(
      expect.arrayContaining(['Edit', 'Move up', 'Move down', 'Remove item']),
    );
    choose('Move up');
    expect(latest?.cards.map((c) => c.id).slice(0, 2)).toEqual(['b', 'a']);
    fireEvent.click(screen.getByRole('button', { name: 'Rope actions' }));
    choose('Remove item');
    expect(latest?.cards.map((c) => c.id)).toEqual(['a', 'c', 'd', 'e']);
  });

  it('enlarges an item card into a popup with its notes', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge Rope' }));
    const popup = document.querySelector<HTMLElement>('dialog[aria-label="Rope"]')!;
    expect(within(popup).getByText('Hempen')).toBeInTheDocument();
  });

  it('edits an enlarged item card from the Edit button in the popup', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge Rope' }));
    const popup = document.querySelector<HTMLElement>('dialog[aria-label="Rope"]')!;
    fireEvent.click(within(popup).getByRole('button', { name: 'Edit', hidden: true }));
    expect(within(popup).getByRole('button', { name: 'Done editing', hidden: true })).toBeInTheDocument();
    expect(await within(popup).findByLabelText('Rope notes')).toBeInTheDocument();
  });

  it('shows an item card description fully rendered in a scrollable block', () => {
    render(<Harness />);
    const block = document.querySelector('[aria-label="Rope"] .card-index__description');
    expect(block).not.toBeNull();
    expect(within(block as HTMLElement).getByText('Hempen')).toBeInTheDocument();
  });

  it('has no quantity on item cards, not even in edit mode', async () => {
    render(<Harness />);
    expect(screen.queryByText(/×\d/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Rope actions' }));
    choose('Edit');
    expect(screen.queryByLabelText('Rope quantity')).toBeNull();
    expect(await screen.findByLabelText('Rope notes')).toBeTruthy();
  });

  it('offers saving an item card to the library and adding items from it', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Rope actions' }));
    expect(items().some((i) => /global library/.test(i.label))).toBe(true);
    useMenuStore.setState({ open: null });
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    choose('Item…');
    const state = useLibraryPicker.getState();
    act(() => {
      if (state.mode === 'pick' && state.kind === 'items') state.onPick({ name: 'Torch', notes: 'Burns' }, 'campaign');
    });
    expect(latest?.cards.at(-1)).toMatchObject({ kind: 'item', name: 'Torch', notes: 'Burns' });
    expect(latest?.cards.at(-1)).not.toHaveProperty('quantity');
  });

  it('removes a spell card or a table card through its own view', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Shield actions' }));
    choose('Remove spell');
    expect(latest?.cards.map((c) => c.id)).toEqual(['a', 'b', 'd', 'e']);
  });

  it('offers saving a feature card to the library from its menu', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Darkvision actions' }));
    expect(items().some((i) => /global library/.test(i.label))).toBe(true);
  });

  it('reorders cards dropped on the edge of another card', () => {
    render(<Harness />);
    const rope = screen.getByRole('listitem', { name: 'Shield' }).closest('li.card-index__item')!;
    const data = {
      types: [CARD_DRAG_TYPE],
      getData: () => JSON.stringify({ file: 'cards/odds.json', card: start.cards[0] }),
      dropEffect: 'move',
    };
    fireEvent.dragOver(rope, { dataTransfer: data, clientX: 10, clientY: 10 });
    fireEvent.drop(rope, { dataTransfer: data, clientX: 10, clientY: 10 });
    // jsdom has no layout, so the zone is the swap zone: the dropped card and the target change places.
    expect(latest?.cards.map((c) => c.id)).toEqual(['c', 'b', 'a', 'd', 'e']);
  });

  it('gives a card dropped on the rows of a table to the table, not to the card swap', () => {
    render(<Harness />);
    const rows = screen.getByRole('list', { name: 'Rows of Loot' });
    const data = {
      types: [CARD_DRAG_TYPE],
      getData: () => JSON.stringify({ file: 'cards/odds.json', card: start.cards[1] }),
      dropEffect: 'move',
    };
    fireEvent.dragOver(rows, { dataTransfer: data, clientX: 10, clientY: 10 });
    expect(document.querySelector('.card-index__item--target')).toBeNull();
    fireEvent.drop(rows, { dataTransfer: data, clientX: 10, clientY: 10 });
    // The card is not swapped with the table: the table got an entry for it (or ignored it), the order is unchanged.
    expect(latest?.cards.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(latest?.cards.find((c) => c.id === 'd')).not.toEqual(start.cards[3]);
  });

  it('still swaps a card dropped on the head of a table card', () => {
    render(<Harness />);
    const head = document.querySelector('li[data-card-kind="table"] .tables__card-head')!;
    const data = {
      types: [CARD_DRAG_TYPE],
      getData: () => JSON.stringify({ file: 'cards/odds.json', card: start.cards[1] }),
      dropEffect: 'move',
    };
    fireEvent.dragOver(head, { dataTransfer: data, clientX: 10, clientY: 10 });
    fireEvent.drop(head, { dataTransfer: data, clientX: 10, clientY: 10 });
    expect(latest?.cards.map((c) => c.id)).toEqual(['a', 'd', 'c', 'b', 'e']);
  });

  it('outlines the view while a card is dragged over empty space, and the card while over a card', () => {
    const { container } = render(<Harness />);
    const root = container.querySelector('.card-index')!;
    const data = { types: [CARD_DRAG_TYPE], getData: () => '', dropEffect: 'move' };
    fireEvent.dragOver(root, { dataTransfer: data });
    expect(root).toHaveClass('tables--drop');
    fireEvent.dragOver(container.querySelector('li.card-index__item')!, { dataTransfer: data });
    expect(root).not.toHaveClass('tables--drop');
    fireEvent.dragOver(root, { dataTransfer: data });
    fireEvent.drop(root, { dataTransfer: data });
    expect(root).not.toHaveClass('tables--drop');
  });

  it('copies a feature of a stat sheet onto the index', () => {
    render(<Harness />);
    const area = document.querySelector('.card-index')!;
    const data = {
      types: [FEATURE_DRAG_TYPE],
      getData: () => JSON.stringify({ file: 'sheets/aria.json', feature: { name: 'Rage', description: 'Angry.' } }),
      dropEffect: 'copy',
      effectAllowed: 'copy',
    };
    fireEvent.dragOver(area, { dataTransfer: data });
    fireEvent.drop(area, { dataTransfer: data });
    expect(latest?.cards.at(-1)).toMatchObject({ kind: 'feature', name: 'Rage' });
    expect(latest?.cards).toHaveLength(6);
  });

  it('copies a sheet item onto the index and remembers to link the sheet item to the new card', () => {
    render(<Harness />);
    const area = document.querySelector('.card-index')!;
    const data = {
      types: [ITEM_DRAG_TYPE],
      getData: () =>
        JSON.stringify({ file: 'sheets/aria.json', index: 2, item: { name: 'Torch', quantity: 3, notes: 'Hot' } }),
      dropEffect: 'copy',
      effectAllowed: 'copy',
    };
    fireEvent.dragOver(area, { dataTransfer: data });
    fireEvent.drop(area, { dataTransfer: data });
    const card = latest?.cards.at(-1);
    expect(card).toMatchObject({ kind: 'item', name: 'Torch', notes: 'Hot' });
    expect(card).not.toHaveProperty('quantity');
    expect(takeSheetItemLink('sheets/aria.json', 2)).toEqual({
      file: 'cards/odds.json',
      item: (card as { id: string }).id,
      sync: true,
    });
  });

  it('offers the link options on an item card', () => {
    render(<Harness />);
    fireEvent.contextMenu(screen.getByLabelText('Rope', { selector: '[data-card-id]' }));
    expect(items().map((i) => i.label)).toContain('Link to library item…');
  });

  it('opens the options plus the library entries on a right click on a feature card', () => {
    render(<Harness />);
    fireEvent.contextMenu(screen.getByLabelText('Darkvision', { selector: '[data-card-id]' }));
    const labels = items().map((i) => i.label);
    expect(labels).toEqual(expect.arrayContaining(['Edit', 'Move up', 'Remove feature']));
    expect(labels.some((l) => /global library/.test(l))).toBe(true);
    fireEvent.contextMenu(screen.getByLabelText('Rope', { selector: '[data-card-id]' }));
    expect(items().map((i) => i.label)).toContain('Remove item');
  });

  it('offers short and long rests on a stat card and applies them to its sheet', () => {
    const sheet = {
      ...newStatSheet('Goblin'),
      hitPoints: { current: 3, max: 7, temp: 0 },
      resources: [{ key: 'k', name: 'Ki', max: 2, used: 2, recharge: 'short' as const }],
    };
    const text = serializeDataFile(sheet);
    useDocuments.setState({
      docs: {
        'creatures/goblin.json': {
          text,
          parsed: parseDataFile(text),
          lastModified: 0,
          dirty: false,
          saving: false,
          error: null,
          conflict: false,
        },
      },
    });
    render(<Harness />);
    fireEvent.contextMenu(screen.getByLabelText('Goblin', { selector: '[data-card-id]' }));
    expect(items().map((i) => i.label)).toEqual(expect.arrayContaining(['Short rest', 'Long rest']));
    choose('Short rest');
    const after = (): { resources: { used: number }[]; hitPoints: { current: number } } =>
      JSON.parse(useDocuments.getState().docs['creatures/goblin.json']!.text);
    expect(after().resources[0].used).toBe(0);
    expect(after().hitPoints.current).toBe(3);
    fireEvent.contextMenu(screen.getByLabelText('Goblin', { selector: '[data-card-id]' }));
    choose('Long rest');
    expect(after().hitPoints.current).toBe(7);
    useDocuments.setState({ docs: {} });
  });

  it('shows an empty index with a hint', () => {
    render(<Harness initial={newCardIndex('Empty')} />);
    expect(screen.getByText(/No cards yet/)).toBeTruthy();
  });
});

describe('linked cards', () => {
  it('shows a linked feature card with its source name as a link and offers unlinking', async () => {
    const { useFeatureLibrary } = await import('../library/featureLibrary');
    useFeatureLibrary.setState({ global: [{ name: 'Rage', description: 'Library text' }], loaded: true });
    render(
      <Harness
        initial={{
          ...start,
          cards: [{ kind: 'feature', id: 'f1', name: 'Old', description: 'x', link: { global: 'Rage', sync: true } }],
        }}
      />,
    );
    expect(screen.getByRole('link', { name: 'Rage' })).toBeInTheDocument();
    expect(screen.getByText('Library text')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rage actions' }));
    expect(items().some((i) => i.label.startsWith('Linked to global library'))).toBe(true);
    useFeatureLibrary.setState({ global: [] });
  });
});

describe('stat cards like party members', () => {
  it('shows the link icon next to the name like a synced party member', async () => {
    const { useDocuments } = await import('../documents/documentStore');
    const { newStatSheet } = await import('../../types/statSheet');
    const sheet = newStatSheet('Goblin');
    useDocuments.setState({
      docs: {
        'creatures/goblin.json': { text: '', parsed: { status: 'valid', type: 'statSheet', data: sheet } },
      },
    } as never);
    render(<Harness />);
    const head = screen.getByTitle('Open the stat sheet').closest('header')!;
    expect(head.querySelector('.combatant__source')).not.toBeNull();
    useDocuments.setState({ docs: {} } as never);
  });
});

describe('item files dropped into a card index', () => {
  it('become item cards that follow the file', async () => {
    const { newItemFile } = await import('../../types/item');
    const { DRAG_TYPE } = await import('../campaign/actions');
    const file = { ...newItemFile('Lantern'), notes: 'Burns for six hours.' };
    const text = serializeDataFile(file);
    useDocuments.setState({
      docs: {
        'items/lantern.json': {
          text,
          parsed: parseDataFile(text),
          lastModified: 0,
          dirty: false,
          saving: false,
          error: null,
          conflict: false,
        },
      },
    } as never);
    latest = undefined;
    const { container } = render(<Harness />);
    const data = { types: [DRAG_TYPE], getData: () => 'items/lantern.json', dropEffect: 'copy' };
    await act(async () => {
      fireEvent.drop(container.firstElementChild!, { dataTransfer: data });
    });
    const card = latest!.cards.at(-1)!;
    expect(card).toMatchObject({
      kind: 'item',
      name: 'Lantern',
      notes: 'Burns for six hours.',
      link: { file: 'items/lantern.json', sync: true },
    });
    useDocuments.setState({ docs: {} } as never);
  });
});

describe('any file dropped into a card index', () => {
  it('becomes a file card previewing the file, with an enlarge button and a link to the file', async () => {
    const { DRAG_TYPE } = await import('../campaign/actions');
    const { useCampaign } = await import('../campaign/campaignStore');
    useCampaign.setState({
      tree: [],
    } as never);
    useDocuments.setState({
      docs: {
        'notes/notes.md': {
          text: '# Notes\n\nThe cellar is damp.',
          parsed: { status: 'unknown' },
          lastModified: 0,
          dirty: false,
          saving: false,
          error: null,
          conflict: false,
        },
      },
    } as never);
    latest = undefined;
    const { container } = render(<Harness />);
    const data = { types: [DRAG_TYPE], getData: () => 'notes/notes.md', dropEffect: 'copy' };
    await act(async () => {
      fireEvent.drop(container.firstElementChild!, { dataTransfer: data });
    });
    expect(latest!.cards.at(-1)).toMatchObject({ kind: 'file', file: 'notes/notes.md', name: 'notes' });
    expect(screen.getByText('The cellar is damp.')).toBeInTheDocument();
    expect(screen.getByTitle('Open the original file')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enlarge notes' })).toBeInTheDocument();
    // The same file is not added twice.
    await act(async () => {
      fireEvent.drop(container.firstElementChild!, { dataTransfer: data });
    });
    expect(latest!.cards.filter((c) => c.kind === 'file')).toHaveLength(1);
    useDocuments.setState({ docs: {} } as never);
    useCampaign.setState({ tree: [] } as never);
  });
});

describe('SRD results dropped on a card index', () => {
  it('store the entry in a card when that is the default', async () => {
    useSettings.setState({ srdDrop: 'card' });
    render(<Harness />);
    const area = document.querySelector('.card-index')!;
    const data = {
      types: [SRD_DRAG_TYPE],
      getData: () => JSON.stringify({ kind: 'features', entry: { name: 'Rage', description: 'Angry.' } }),
      dropEffect: 'copy',
      effectAllowed: 'copy',
    };
    fireEvent.dragOver(area, { dataTransfer: data });
    fireEvent.drop(area, { dataTransfer: data });
    await waitFor(() => expect(latest?.cards.at(-1)).toMatchObject({ kind: 'feature', name: 'Rage' }));
    useSettings.setState({ srdDrop: 'ask' });
  });
});

describe('table entries that stand for another table of the same card index', () => {
  const linked: CardIndex = {
    ...newCardIndex('Odds and ends'),
    cards: [
      {
        kind: 'table',
        id: 'w',
        name: 'Weather',
        rows: [
          { id: 'w1', text: 'Sun' },
          { id: 'w2', text: '[[#Loot|Loot]]' },
          { id: 'w3', text: '[[#Shield|Shield]]' },
        ],
      },
      { kind: 'table', id: 'd', name: 'Loot', rows: [{ id: 'r1', text: 'A coin' }] },
      { kind: 'spell', id: 'c', name: 'Shield', level: 1, description: 'A barrier of force.' },
    ],
  };
  beforeEach(() => {
    useDocuments.setState({
      docs: {
        'cards/odds.json': {
          text: JSON.stringify(linked),
          parsed: { status: 'valid', type: 'cardIndex', data: linked },
        },
      },
    } as never);
  });

  it('show the sibling table card from the entry icon', async () => {
    render(<Harness initial={linked} />);
    const weather = screen.getByRole('listitem', { name: 'Weather' });
    // Only the table entry gets the table icon; the spell entry keeps its file icon.
    await waitFor(() =>
      expect(within(weather).getAllByRole('button', { name: /Show and roll the table/ })).toHaveLength(1),
    );
    const scroll = vi.fn();
    document.querySelector<HTMLElement>('[data-table-id="d"]')!.scrollIntoView = scroll;
    fireEvent.click(within(weather).getByRole('button', { name: /Show and roll the table/ }));
    await waitFor(() => expect(scroll).toHaveBeenCalled());
  });
});
