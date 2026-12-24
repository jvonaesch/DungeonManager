import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { TablesView } from './TablesView';
import { newTables, type Tables } from '../../types/tables';
import { useRoller, type ResultCallback } from '../dice/rollerStore';
import { isSubmenu, useMenuStore, type MenuEntry, type MenuItem } from '../../app/menu/menuStore';
import type { DiceRoll } from '../dice/dice';
import { markRowMovedOut, takeRowMovedOut } from './tableEdits';
import { useTableFocus } from './tableFocus';
import { useCampaign } from '../campaign/campaignStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { useCreaturePicker } from '../srd/creaturePicker';
import { useDocuments } from '../documents/documentStore';
import { EditorView } from '@codemirror/view';

const weather: Tables = {
  ...newTables('Random Tables'),
  tables: [
    {
      id: 'weather',
      name: 'Weather',
      rows: [
        { id: 'w1', text: 'Sun' },
        { id: 'w2', text: 'Rain' },
        { id: 'w3', text: 'Fog' },
      ],
    },
    { id: 'loot', name: 'Loot', rows: [{ id: 'l1', text: 'Copper' }] },
  ],
};

let latest: Tables | undefined;
function Harness({ initial, mode = 'view' }: { initial: Tables; mode?: 'view' | 'edit' }) {
  const [file, setFile] = useState(initial);
  return (
    <TablesView
      path="tables/random.json"
      tables={file}
      mode={mode}
      writable
      onChange={(next) => {
        latest = next;
        setFile(next);
      }}
    />
  );
}

const rowsOf = (name: string) => within(screen.getByRole('list', { name: `Rows of ${name}` })).getAllByRole('listitem');
/** The open menu's entries, with the entries of its submenus. */
const menuEntries = (): MenuEntry[] =>
  useMenuStore.getState().open!.items.flatMap((i) => (isSubmenu(i) ? [i, ...i.submenu] : [i]));
const findItem = (label: string) => menuEntries().find((i) => i !== 'separator' && i.label === label) as MenuItem;
/** Opens the ... menu in the head of the Weather card. */
const openCardMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Weather actions' }));
const menuItem = (label: string) => act(() => findItem(label).onSelect());

/** jsdom has no DragEvent, so the pointer position is put on the event by hand. */
function dragAt(type: 'dragOver' | 'drop', el: Element, dataTransfer: unknown, clientY: number) {
  const event = createEvent[type](el, { dataTransfer });
  Object.defineProperty(event, 'clientY', { value: clientY });
  fireEvent(el, event);
}

/** Puts files into the campaign tree, so links to them resolve. */
const setFiles = (paths: string[]) =>
  useCampaign.setState({
    tree: paths.map((path) => ({ kind: 'file', name: path.split('/').pop()!, path, lastModified: 0 })),
  } as never);
/** Makes a tables file readable like an open document (for links that look up a table by its name). */
const setDoc = (path: string, file: Tables) =>
  useDocuments.setState({
    docs: { [path]: { text: JSON.stringify(file), parsed: { status: 'valid', type: file.type, data: file } } },
  } as never);

/** Types into the open editor of a row (a one-line live-preview editor), replacing its text. */
async function typeInRow(label: string, text: string) {
  const box = await screen.findByRole('textbox', { name: label });
  const view = EditorView.findFromDOM(box.closest<HTMLElement>('.cm-editor')!)!;
  act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }));
  return view;
}

beforeEach(() => {
  latest = undefined;
  useMenuStore.setState({ open: null });
  useCampaign.setState({ tree: [] } as never);
  useDocuments.setState({ docs: {} } as never);
});

describe('TablesView', () => {
  it('rolls 1d<rows> and highlights the rolled row', () => {
    let rolled: { dice?: DiceRoll; label?: string; onResult?: ResultCallback } = {};
    const openRoller = vi.fn((dice?: DiceRoll, label?: string, onResult?: ResultCallback) => {
      rolled = { dice, label, onResult };
    });
    useRoller.setState({ openRoller });
    render(<Harness initial={weather} />);
    expect(screen.queryByText('Experimental')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '1d3' }));
    expect(rolled.dice?.groups).toEqual([expect.objectContaining({ count: 1, sides: 3 })]);
    expect(rolled.label).toBe('Random Tables · Weather');
    act(() => rolled.onResult!(2));
    expect(rowsOf('Weather')[1]).toHaveClass('tables__row--rolled');
    expect(screen.getByText(/^Rolled/).closest('[role="status"]')).toHaveTextContent('Rolled 2');
    // A table with one row has nothing to roll.
    expect(screen.getByRole('button', { name: '1d1' })).toBeDisabled();
  });

  it('turns a table dropped on the rows of another table into an entry', () => {
    render(<Harness initial={weather} />);
    const data = {
      types: ['application/x-dungeon-manager-table'],
      getData: () => JSON.stringify({ file: 'tables/random.json', table: weather.tables[1] }),
      dropEffect: 'none',
    };
    // On the head it still moves or swaps cards.
    fireEvent.drop(
      within(screen.getByRole('listitem', { name: 'Weather' })).getByRole('heading', { name: 'Weather' }),
      {
        dataTransfer: data,
      },
    );
    expect(latest!.tables.map((t) => t.id)).toEqual(['loot', 'weather']);
    latest = undefined;
    // jsdom has no layout: give the rows a box, so the pointer at the bottom drops into the gap after the last one.
    rowsOf('Weather').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    dragAt('drop', screen.getByRole('list', { name: 'Rows of Weather' }), data, 999);
    expect(latest!.tables).toHaveLength(2);
    expect(latest!.tables.find((t) => t.id === 'weather')!.rows.at(-1)!.text).toBe('[[#Loot|Loot]]');
  });

  it('does not roll a table an entry links to on its own; its name shows that table and its icon shows and rolls it', async () => {
    const callbacks: { label?: string; onResult?: ResultCallback }[] = [];
    useRoller.setState({
      openRoller: (_d?: DiceRoll, label?: string, onResult?: ResultCallback) => {
        callbacks.push({ label, onResult });
      },
    } as never);
    const linked: Tables = {
      ...weather,
      tables: [
        {
          ...weather.tables[0],
          rows: [weather.tables[0].rows[0], { id: 'w2', text: '[[#Loot|Loot]]' }, weather.tables[0].rows[2]],
        },
        { ...weather.tables[1], rows: [...weather.tables[1].rows, { id: 'l2', text: 'Silver' }] },
      ],
    };
    setFiles(['tables/random.json']);
    setDoc('tables/random.json', linked);
    vi.useFakeTimers();
    render(<Harness initial={linked} />);
    fireEvent.click(screen.getByRole('button', { name: '1d3' }));
    act(() => callbacks[0].onResult!(2));
    act(() => {
      vi.runAllTimers();
    });
    vi.useRealTimers();
    expect(callbacks).toHaveLength(1);
    expect(rowsOf('Loot')[0]).not.toHaveClass('tables__row--rolled');
    const scroll = vi.fn();
    screen.getByRole('listitem', { name: 'Loot' }).scrollIntoView = scroll;
    // The entry's text is a link that only shows the table.
    fireEvent.click(within(rowsOf('Weather')[1]).getByRole('link', { name: 'Loot' }));
    await waitFor(() => expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'center' })));
    expect(screen.getByRole('listitem', { name: 'Loot' })).toHaveFocus();
    expect(callbacks).toHaveLength(1);
    // Its table icon shows the table and rolls on it.
    scroll.mockClear();
    fireEvent.click(
      within(rowsOf('Weather')[1]).getByRole('button', { name: 'Show and roll the table of this entry' }),
    );
    await waitFor(() => expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'center' })));
    expect(callbacks).toHaveLength(2);
    expect(callbacks[1].label).toBe('Random Tables · Loot');
  });
  it('opens the file of a table in another tables file and asks for that table to be shown', async () => {
    const openFile = vi.fn();
    useWorkspace.setState({ openFile } as never);
    setFiles(['tables/other.json']);
    setDoc('tables/other.json', {
      ...newTables('Other'),
      tables: [{ id: 'treasure', name: 'Treasure', rows: [] }],
    });
    const remote: Tables = {
      ...weather,
      tables: [{ ...weather.tables[0], rows: [{ id: 'w1', text: '[[other#Treasure|Far loot]]' }] }],
    };
    render(<Harness initial={remote} />);
    fireEvent.click(screen.getByRole('link', { name: 'Far loot' }));
    expect(openFile).toHaveBeenCalledWith('tables/other.json', expect.anything());
    await waitFor(() => expect(useTableFocus.getState().pending['tables/other.json']).toBe('treasure'));
  });
  it('shows a requested table once the view of its file has it', async () => {
    render(<Harness initial={weather} />);
    const scroll = vi.fn();
    screen.getByRole('listitem', { name: 'Loot' }).scrollIntoView = scroll;
    act(() => useTableFocus.getState().request('tables/random.json', 'loot'));
    await waitFor(() => expect(scroll).toHaveBeenCalled());
    expect(useTableFocus.getState().pending['tables/random.json']).toBeUndefined();
  });

  it('switches only one table to edit mode with its pencil', async () => {
    render(<Harness initial={weather} />);
    expect(screen.queryByLabelText('Die of Weather')).toBeNull();
    openCardMenu();
    menuItem('Edit');
    const card = screen.getByRole('listitem', { name: 'Weather' });
    // Edit mode swaps the roll button for the die input and nothing else; text is still edited by clicking it.
    expect(within(card).getByLabelText('Die of Weather')).toHaveValue('');
    expect(within(card).queryByRole('button', { name: '1d3' })).toBeNull();
    expect(screen.queryByLabelText('Die of Loot')).toBeNull();
    fireEvent.click(within(card).getByText('Rain'));
    await typeInRow('Row 2', 'Storm');
    expect(latest!.tables[0].rows[1].text).toBe('Storm');
  });

  it('has no add-row plus in view mode', () => {
    render(<Harness initial={weather} />);
    expect(screen.queryByRole('button', { name: 'Add a row to Weather' })).toBeNull();
    openCardMenu();
    menuItem('Edit');
    expect(screen.getByRole('button', { name: 'Add a row to Weather' })).toBeInTheDocument();
  });

  it('turns files dropped on a table into link entries, not on the file name', () => {
    setFiles(['characters/aria.json']);
    render(<Harness initial={weather} />);
    const types = ['application/x-dungeon-manager-path'];
    const data = { types, getData: () => 'characters/aria.json', dropEffect: 'none' };
    fireEvent.drop(screen.getByRole('heading', { name: 'Random Tables' }), { dataTransfer: data });
    expect(latest).toBeUndefined();
    dragAt('drop', screen.getByRole('listitem', { name: 'Loot' }), data, 99);
    expect(latest!.tables[1].rows.map((r) => r.text)).toEqual(['Copper', '[[aria]]']);
    const link = within(screen.getByRole('listitem', { name: 'Loot' })).getByRole('link', { name: 'aria' });
    expect(link.closest('li')).toHaveAttribute('draggable', 'true');
  });
  it('adds rows at the bottom with the hover plus and before / after a row from its menu', async () => {
    render(<Harness initial={weather} />);
    openCardMenu();
    menuItem('Edit');
    fireEvent.click(screen.getByRole('button', { name: 'Add a row to Weather' }));
    expect(latest!.tables[0].rows.map((r) => r.text)).toEqual(['Sun', 'Rain', 'Fog', '']);
    // The new row opens the table for editing and gets the focus.
    const view = await typeInRow('Row 4', 'Snow');
    expect(view.hasFocus).toBe(true);

    fireEvent.contextMenu(rowsOf('Weather')[1]);
    menuItem('Add row before');
    expect(latest!.tables[0].rows.map((r) => r.text)).toEqual(['Sun', '', 'Rain', 'Fog', 'Snow']);
    fireEvent.contextMenu(rowsOf('Weather')[0]);
    menuItem('Add row after');
    expect(latest!.tables[0].rows.map((r) => r.text)).toEqual(['Sun', '', '', 'Rain', 'Fog', 'Snow']);
    fireEvent.contextMenu(rowsOf('Weather')[1]);
    menuItem('Remove row');
    expect(latest!.tables[0].rows).toHaveLength(5);
  });

  it('creates a file for an entry without one from its menu and links it', async () => {
    const createFileWith = vi.fn(async (parent: string, name: string) => `${parent}/${name}.json`);
    const openFile = vi.fn();
    useCampaign.setState({ createFileWith } as never);
    useWorkspace.setState({ openFile } as never);
    render(<Harness initial={weather} />);
    fireEvent.contextMenu(rowsOf('Weather')[1]);
    const newFile = useMenuStore
      .getState()
      .open!.items.find((i) => i !== 'separator' && i.label === 'New file for entry');
    expect(newFile && isSubmenu(newFile)).toBe(true);
    await act(async () => findItem('New Initiative').onSelect());
    expect(createFileWith).toHaveBeenCalledWith('tables', 'Rain', expect.objectContaining({ type: 'initiative' }));
    expect(latest!.tables[0].rows[1].text).toBe('[[tables/Rain.json|Rain]]');
    expect(openFile).toHaveBeenCalledWith('tables/Rain.json', { newTab: true });

    // A linked entry has no such section; the SRD option links the stat sheet once the dialog created it.
    fireEvent.contextMenu(rowsOf('Weather')[1]);
    expect(menuEntries()).not.toContainEqual(expect.objectContaining({ label: 'New file for entry' }));
    expect(menuEntries()).not.toContainEqual(expect.objectContaining({ label: 'New Party' }));
    fireEvent.contextMenu(rowsOf('Weather')[2]);
    menuItem('New Stat Sheet from SRD…');
    const request = useCreaturePicker.getState().request;
    expect(request).toMatchObject({ target: 'file', parent: 'tables' });
    act(() => (request as { onCreated: (path: string) => void }).onCreated('tables/Goblin.json'));
    expect(latest!.tables[0].rows[2].text).toBe('[[tables/Goblin.json|Fog]]');
  });

  it('adds new tables at the bottom', () => {
    render(<Harness initial={weather} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add table' }));
    expect(latest!.tables).toHaveLength(3);
    const name = screen.getByLabelText('Table name');
    expect(name).toHaveFocus();
    fireEvent.change(name, { target: { value: 'Names' } });
    expect(latest!.tables[2].name).toBe('Names');
    // Edit mode has no move arrows and no die button; tables are reordered by dragging their head.
    const card = screen.getByRole('listitem', { name: 'Names' });
    expect(within(card).queryByRole('button', { name: 'Move Names up' })).toBeNull();
    expect(within(card).queryByRole('button', { name: /^1d/ })).toBeNull();
  });

  it('shows every table editable in edit mode, without the per-table pencils', () => {
    render(<Harness initial={weather} mode="edit" />);
    expect(screen.getAllByLabelText(/^Die of /)).toHaveLength(2);
    openCardMenu();
    expect(menuEntries().some((i) => i !== 'separator' && i.label === 'Edit')).toBe(false);
    fireEvent.click(screen.getByRole('heading', { level: 2, name: 'Random Tables' }));
    expect(screen.getByLabelText('Random tables name')).toHaveValue('Random Tables');
  });

  it('rolls any die, numbers rows from its lowest roll and rerolls totals without a row', () => {
    vi.useFakeTimers();
    let onResult: ResultCallback | undefined;
    let rolledDice: DiceRoll | undefined;
    const reroll = vi.fn();
    useRoller.setState({
      open: true,
      reroll,
      openRoller: (d?: DiceRoll, _label?: string, cb?: ResultCallback) => {
        rolledDice = d;
        onResult = cb;
      },
    });
    render(<Harness initial={weather} />);
    openCardMenu();
    menuItem('Edit');
    expect(screen.queryByRole('button', { name: /Warning/ })).toBeNull();
    fireEvent.change(screen.getByLabelText('Die of Weather'), { target: { value: '2d6' } });
    expect(latest!.tables[0].dice).toBe('2d6');
    // 2d6 rolls 2–12 but there are only three rows: a warning, in edit mode only.
    const warning = screen.getByRole('button', { name: /Warning: 2d6 rolls 2–12/ });
    expect(screen.getByText('2', { selector: '.tables__row-number' })).toBeInTheDocument();
    // The warning's menu chooses what a roll without a row does.
    fireEvent.click(warning);
    menuItem('Take the nearest row');
    expect(latest!.tables[0].outOfRange).toBe('nearest');
    fireEvent.click(warning);
    menuItem('Roll again');
    expect(latest!.tables[0].outOfRange).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'Done editing Weather' }));
    expect(screen.queryByRole('button', { name: /Warning/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '2d6' }));
    expect(rolledDice?.groups).toEqual([{ count: 2, sides: 6 }]);
    act(() => onResult!(9));
    act(() => vi.runAllTimers());
    expect(reroll).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/^Rolled/)).toBeNull();
    act(() => onResult!(3));
    expect(rowsOf('Weather')[1]).toHaveClass('tables__row--rolled');
    expect(screen.getByText(/^Rolled/).closest('[role="status"]')).toHaveTextContent('Rolled 3');
    vi.useRealTimers();
  });

  it('adds a row on the edge between two rows in edit mode', async () => {
    render(<Harness initial={weather} />);
    expect(screen.queryByRole('button', { name: 'Add a row between rows 1 and 2' })).toBeNull();
    openCardMenu();
    menuItem('Edit');
    fireEvent.click(screen.getByRole('button', { name: 'Add a row between rows 1 and 2' }));
    expect(latest!.tables[0].rows.map((r) => r.text)).toEqual(['Sun', '', 'Rain', 'Fog']);
    expect((await typeInRow('Row 2', '')).hasFocus).toBe(true);
  });

  it('moves rows into gaps and swaps them when dropped on the middle of another row', () => {
    render(<Harness initial={weather} />);
    const store = new Map<string, string>();
    const data = {
      types: [] as string[],
      effectAllowed: 'all',
      dropEffect: 'none',
      setData: (type: string, value: string) => {
        store.set(type, value);
        data.types.push(type);
      },
      getData: (type: string) => store.get(type) ?? '',
    };
    const texts = () => latest!.tables.map((t) => t.rows.map((r) => r.text));
    // jsdom has no layout: give every row of Loot a box, so the pointer height decides where the drop lands.
    const loot = screen.getByRole('listitem', { name: 'Loot' });
    rowsOf('Loot').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    fireEvent.dragStart(rowsOf('Weather')[2], { dataTransfer: data });
    expect(data.effectAllowed).toBe('move');
    // The bottom third of a row is the gap below it: the row moves there (not copied).
    dragAt('drop', loot, data, 28);
    expect(texts()).toEqual([
      ['Sun', 'Rain'],
      ['Copper', 'Fog'],
    ]);
  });

  it('swaps two rows when one is dropped on the middle of the other', () => {
    render(<Harness initial={weather} />);
    const store = new Map<string, string>();
    const data = {
      types: [] as string[],
      effectAllowed: 'all',
      dropEffect: 'none',
      setData: (type: string, value: string) => {
        store.set(type, value);
        data.types.push(type);
      },
      getData: (type: string) => store.get(type) ?? '',
    };
    rowsOf('Loot').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    fireEvent.dragStart(rowsOf('Weather')[0], { dataTransfer: data });
    dragAt('dragOver', screen.getByRole('listitem', { name: 'Loot' }), data, 15);
    expect(rowsOf('Loot')[0]).toHaveClass('tables__row--swap');
    dragAt('drop', screen.getByRole('listitem', { name: 'Loot' }), data, 15);
    expect(latest!.tables.map((t) => t.rows.map((r) => r.text))).toEqual([['Copper', 'Rain', 'Fog'], ['Sun']]);
  });

  it('adds a row from another tables file and has that file remove it', () => {
    render(<Harness initial={weather} />);
    const other = JSON.stringify({ file: 'tables/other.json', table: 'x', row: { id: 'x1', text: 'Gold' } });
    const types = ['application/x-dungeon-manager-table-row'];
    dragAt('drop', screen.getByRole('listitem', { name: 'Loot' }), { types, getData: () => other }, 99);
    expect(latest!.tables[1].rows.map((r) => r.text)).toEqual(['Copper', 'Gold']);
    expect(takeRowMovedOut('tables/other.json', 'x1')).toBe(true);
  });

  it('adds a dropped card as a link entry that focuses the card when clicked', async () => {
    const openFile = vi.fn();
    useWorkspace.setState({ openFile } as never);
    setFiles(['cards/odds.json']);
    setDoc('cards/odds.json', { type: 'cardIndex', version: 1, name: 'Odds', cards: [] } as never);
    render(<Harness initial={weather} />);
    const card = JSON.stringify({ file: 'cards/odds.json', card: { id: 'feature-1', name: 'Darkvision' } });
    const types = ['application/x-dungeon-manager-card'];
    rowsOf('Loot').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    dragAt('drop', rowsOf('Loot')[0], { types, getData: () => card }, 29);
    expect(latest!.tables[1].rows[1].text).toBe('[[odds#Darkvision|Darkvision]]');
    fireEvent.click(within(screen.getByRole('listitem', { name: 'Loot' })).getByRole('link', { name: 'Darkvision' }), {
      ctrlKey: true,
    });
    expect(openFile).toHaveBeenCalledWith('cards/odds.json', { newTab: 'background' });
  });
  it('copies a row from another tables file instead of moving it when dropped with Ctrl / Cmd', () => {
    render(<Harness initial={weather} />);
    const other = JSON.stringify({ file: 'tables/other.json', table: 'x', row: { id: 'x2', text: 'Gold' } });
    const types = ['application/x-dungeon-manager-table-row'];
    dragAt(
      'drop',
      screen.getByRole('listitem', { name: 'Loot' }),
      { types, getData: () => other, dropEffect: 'copy' },
      99,
    );
    expect(latest!.tables[1].rows.map((r) => r.text)).toEqual(['Copper', 'Gold']);
    expect(takeRowMovedOut('tables/other.json', 'x2')).toBe(false);
  });

  it('duplicates a row of the same file when dropped with Ctrl / Cmd', () => {
    render(<Harness initial={weather} />);
    const same = JSON.stringify({ file: 'tables/weather.json', table: 'x', row: { id: 'r1', text: 'Sun' } });
    const types = ['application/x-dungeon-manager-table-row'];
    const loot = screen.getByRole('listitem', { name: 'Loot' });
    rowsOf('Loot').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    dragAt('drop', loot, { types, getData: () => same, dropEffect: 'copy' }, 28);
    expect(latest!.tables[1].rows.map((r) => r.text)).toEqual(['Copper', 'Sun']);
  });

  it('drops a linked entry from another tables file as a link and keeps it there', () => {
    setFiles(['characters/aria.json', 'tables/other.json']);
    render(<Harness initial={weather} />);
    const other = JSON.stringify({
      file: 'tables/other.json',
      table: 'x',
      row: { id: 'x2', text: '[[aria]]' },
    });
    const types = ['application/x-dungeon-manager-table-row'];
    dragAt('drop', screen.getByRole('listitem', { name: 'Loot' }), { types, getData: () => other }, 99);
    expect(latest!.tables[1].rows.map((r) => r.text)).toEqual(['Copper', '[[aria]]']);
    expect(takeRowMovedOut('tables/other.json', 'x2')).toBe(false);
    // A link to a table of the file it came from names that file now.
    const local = JSON.stringify({ file: 'tables/other.json', table: 'x', row: { id: 'x3', text: '[[#Bees|bees]]' } });
    dragAt('drop', screen.getByRole('listitem', { name: 'Loot' }), { types, getData: () => local }, 99);
    expect(latest!.tables[1].rows.at(-1)!.text).toBe('[[other#Bees|bees]]');
  });
  it('links a file dropped onto a plain entry and offers to remove the link', () => {
    setFiles(['characters/aria.json']);
    render(<Harness initial={weather} />);
    rowsOf('Loot').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    const types = ['application/x-dungeon-manager-path'];
    const data = { types, getData: () => 'characters/aria.json' };
    dragAt('drop', screen.getByRole('listitem', { name: 'Loot' }), data, 15);
    expect(latest!.tables[1].rows).toHaveLength(1);
    // The entry keeps its text as the label.
    expect(latest!.tables[1].rows[0].text).toBe('[[aria|Copper]]');
    fireEvent.contextMenu(rowsOf('Loot')[0]);
    act(() => findItem('Remove link').onSelect());
    expect(latest!.tables[1].rows[0].text).toBe('Copper');
  });
  it('links a table dropped onto the middle of a plain entry to that entry', () => {
    render(<Harness initial={weather} />);
    rowsOf('Loot').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    const list = screen.getByRole('list', { name: 'Rows of Loot' });
    Object.assign(list, { getBoundingClientRect: () => ({ top: 0, bottom: 30, height: 30, left: 0, width: 100 }) });
    const dragged = JSON.stringify({ file: 'tables/random.json', table: weather.tables[0] });
    const data = { types: ['application/x-dungeon-manager-table'], getData: () => dragged };
    dragAt('drop', rowsOf('Loot')[0], data, 15);
    expect(latest!.tables[1].rows).toHaveLength(1);
    expect(latest!.tables[1].rows[0].text).toBe('[[#Weather|Copper]]');
  });
  it('links the stat sheet of a party member dropped onto a plain entry', () => {
    setFiles(['characters/aria.json']);
    render(<Harness initial={weather} />);
    rowsOf('Loot').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    const member = JSON.stringify({
      party: 'party.json',
      member: {
        id: 'm1',
        name: 'Aria',
        statSheet: 'characters/aria.json',
        hp: { current: 5, max: 5, temp: 0 },
        statusEffects: [],
        concentration: null,
      },
    });
    const data = { types: ['application/x-dungeon-manager-party-member'], getData: () => member };
    dragAt('drop', rowsOf('Loot')[0], data, 15);
    expect(latest!.tables[1].rows).toHaveLength(1);
    expect(latest!.tables[1].rows[0].text).toBe('[[aria|Copper]]');
  });

  it('unlinks a table entry again', () => {
    render(<Harness initial={weather} />);
    rowsOf('Loot').forEach((row) =>
      Object.assign(row, { getBoundingClientRect: () => ({ top: 0, height: 30, left: 0, width: 100 }) }),
    );
    const list = screen.getByRole('list', { name: 'Rows of Loot' });
    Object.assign(list, { getBoundingClientRect: () => ({ top: 0, bottom: 30, height: 30, left: 0, width: 100 }) });
    const dragged = JSON.stringify({ file: 'tables/random.json', table: weather.tables[0] });
    const data = { types: ['application/x-dungeon-manager-table'], getData: () => dragged };
    dragAt('drop', rowsOf('Loot')[0], data, 28);
    expect(latest!.tables[1].rows[1].text).toBe('[[#Weather|Weather]]');
    fireEvent.contextMenu(rowsOf('Loot')[1]);
    act(() => findItem('Remove link').onSelect());
    expect(latest!.tables[1].rows[1].text).toBe('Weather');
  });
  it('removes a row from its file once it was dropped into another tables file', () => {
    render(<Harness initial={weather} />);
    const row = rowsOf('Weather')[0];
    markRowMovedOut('tables/random.json', 'w1');
    fireEvent.dragEnd(row);
    expect(latest!.tables[0].rows.map((r) => r.text)).toEqual(['Rain', 'Fog']);
  });

  it('renames a table and edits a row by clicking its text in view mode', async () => {
    render(<Harness initial={weather} />);
    fireEvent.click(screen.getByRole('heading', { level: 3, name: 'Weather' }));
    const name = screen.getByLabelText('Table name');
    fireEvent.change(name, { target: { value: 'Skies' } });
    expect(latest!.tables[0].name).toBe('Skies');
    fireEvent.keyDown(name, { key: 'Enter' });
    expect(screen.queryByLabelText('Table name')).toBeNull();

    fireEvent.click(rowsOf('Skies')[1].querySelector('.tables__row-text')!);
    const view = await typeInRow('Row 2', 'Storm');
    expect(rowsOf('Skies')[1]).toHaveAttribute('draggable', 'false');
    expect(latest!.tables[0].rows[1].text).toBe('Storm');
    // Escape restores the text the row had before; the row can be dragged again afterwards.
    fireEvent.keyDown(view.contentDOM, { key: 'Escape' });
    expect(latest!.tables[0].rows[1].text).toBe('Rain');
    expect(rowsOf('Skies')[1]).toHaveAttribute('draggable', 'true');
  });

  it('writes entries as markdown: rendered when not typed in, a live editor when clicked', async () => {
    const md: Tables = {
      ...weather,
      tables: [{ id: 't', name: 'T', rows: [{ id: 'r', text: 'A **bold** and *soft* entry' }] }],
    };
    render(<Harness initial={md} />);
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    expect(screen.getByText('soft').tagName).toBe('EM');
    fireEvent.click(document.querySelector('.tables__row-view')!);
    const view = await typeInRow('Row 1', 'Now ~~struck~~');
    expect(latest!.tables[0].rows[0].text).toBe('Now ~~struck~~');
    // Enter ends the edit (in edit mode it adds the next row).
    fireEvent.keyDown(view.contentDOM, { key: 'Enter' });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Row 1' })).toBeNull());
    expect(screen.getByText('struck').tagName).toBe('DEL');
  });
  it('has remove-row buttons in edit mode only', () => {
    render(<Harness initial={weather} />);
    expect(screen.queryByRole('button', { name: 'Remove row 2' })).toBeNull();
    openCardMenu();
    menuItem('Edit');
    fireEvent.click(screen.getByRole('button', { name: 'Remove row 2' }));
    expect(latest!.tables[0].rows.map((r) => r.text)).toEqual(['Sun', 'Fog']);
  });

  it('opens a link entry on click in both modes and edits it by clicking next to the link', async () => {
    const openFile = vi.fn();
    useWorkspace.setState({ openFile } as never);
    setFiles(['characters/aria.json']);
    const linked: Tables = {
      ...weather,
      tables: [{ id: 't', name: 'T', rows: [{ id: 'r', text: '[[aria|Aria]]' }] }],
    };
    const { unmount } = render(<Harness initial={linked} />);
    fireEvent.click(screen.getByRole('link', { name: 'Aria' }));
    expect(openFile).toHaveBeenCalledWith('characters/aria.json', expect.anything());
    // The link only opens; the editor stays closed.
    expect(screen.queryByRole('textbox', { name: 'Row 1' })).toBeNull();
    // A click on the space next to the link edits the entry's text, link and all.
    fireEvent.click(rowsOf('T')[0].querySelector('.tables__row-view')!);
    await typeInRow('Row 1', '[[aria|Aria Windrunner]]');
    expect(latest!.tables[0].rows[0].text).toBe('[[aria|Aria Windrunner]]');
    unmount();
    render(<Harness initial={linked} mode="edit" />);
    openFile.mockClear();
    fireEvent.click(screen.getByRole('link', { name: 'Aria' }));
    expect(openFile).toHaveBeenCalledWith('characters/aria.json', expect.anything());
  });
  it('keeps the link when the label is edited, and the entry is no link any more once it is more than one', async () => {
    setFiles(['characters/aria.json']);
    const linked: Tables = {
      ...weather,
      tables: [{ id: 't', name: 'T', rows: [{ id: 'r', text: '[[aria|Aria]]' }] }],
    };
    render(<Harness initial={linked} />);
    // A row that is just a link shows no icon for its file type.
    expect(rowsOf('T')[0].querySelector('.tables__row-file-icon')).toBeNull();
    fireEvent.click(rowsOf('T')[0].querySelector('.tables__row-view')!);
    const view = await typeInRow('Row 1', 'a hero: [[aria|Aria]]');
    fireEvent.keyDown(view.contentDOM, { key: 'Enter' });
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Row 1' })).toBeNull());
    // More than the link: a plain entry that contains a link, so it has no file icon and drops like any text.
    expect(rowsOf('T')[0].querySelector('.tables__row-file-icon')).toBeNull();
    expect(screen.getByRole('link', { name: 'Aria' })).toBeInTheDocument();
  });
  it('shows no file type icon for a linked entry and uses table icons in the row menu', () => {
    setFiles(['characters/aria.json']);
    const linked: Tables = {
      ...weather,
      tables: [
        {
          id: 't',
          name: 'T',
          rows: [
            { id: 'r', text: '[[aria]]' },
            { id: 'p', text: 'Plain' },
          ],
        },
      ],
    };
    render(<Harness initial={linked} />);
    const [entry, plain] = rowsOf('T');
    expect(entry.querySelector('.tables__row-file-icon')).toBeNull();
    expect(plain.querySelector('.tables__row-file-icon')).toBeNull();
    fireEvent.contextMenu(plain);
    const items = useMenuStore
      .getState()
      .open!.items.filter((i): i is MenuItem => i !== 'separator' && 'onSelect' in i);
    expect(items.find((i) => i.label === 'Add row before')?.icon).toBe('row-add-before');
    expect(items.find((i) => i.label === 'Add row after')?.icon).toBe('row-add-after');
  });
  it('migrates old entries that linked with fields into markdown links and saves them', async () => {
    setFiles(['characters/aria.json']);
    const old = {
      ...weather,
      tables: [
        {
          id: 't',
          name: 'T',
          rows: [
            { id: 'r', text: 'Aria', file: 'characters/aria.json' },
            { id: 's', text: 'Weather', table: 'weather' },
          ],
        },
        weather.tables[0],
      ],
    } as Tables;
    render(<Harness initial={old} />);
    await waitFor(() => expect(latest).toBeDefined());
    expect(latest!.tables[0].rows).toEqual([
      { id: 'r', text: '[[aria|Aria]]' },
      { id: 's', text: '[[#Weather|Weather]]' },
    ]);
    expect(screen.getByRole('link', { name: 'Aria' })).toBeInTheDocument();
  });
});

describe('right-click on a table card', () => {
  it('opens the options of the ... button plus the library entries', () => {
    render(<Harness initial={weather} />);
    fireEvent.contextMenu(screen.getByRole('listitem', { name: 'Weather' }));
    const labels = menuEntries().flatMap((i) => (i === 'separator' ? [] : [i.label]));
    expect(labels).toEqual(expect.arrayContaining(['Edit', 'Remove table']));
    // The library entries are in a *Library* submenu.
    const library = menuEntries().find((i) => i !== 'separator' && i.label === 'Library');
    expect(
      !!library &&
        isSubmenu(library) &&
        library.submenu.some((e) => e !== 'separator' && /global library/.test(e.label)),
    ).toBe(true);
    // Same options as the button.
    openCardMenu();
    expect(menuEntries().flatMap((i) => (i === 'separator' ? [] : [i.label]))).toEqual([
      'Edit',
      'Library',
      'Save to global library',
      'Remove table',
    ]);
  });

  it('leaves a row to its own menu', () => {
    render(<Harness initial={weather} />);
    fireEvent.contextMenu(rowsOf('Weather')[1]);
    const labels = menuEntries().flatMap((i) => (i === 'separator' ? [] : [i.label]));
    expect(labels).toContain('Add row before');
    expect(labels.some((l) => /library/.test(l))).toBe(false);
  });
});
