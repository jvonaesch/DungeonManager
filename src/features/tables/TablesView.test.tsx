import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { TablesView } from './TablesView';
import { newTables, type Tables } from '../../types/tables';
import { useRoller, type ResultCallback } from '../dice/rollerStore';
import { useMenuStore, type MenuItem } from '../../app/menu/menuStore';
import type { DiceRoll } from '../dice/dice';
import { useCampaign } from '../campaign/campaignStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { useCreaturePicker } from '../srd/creaturePicker';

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
const menuItem = (label: string) =>
  act(() =>
    (useMenuStore.getState().open!.items.find((i) => i !== 'separator' && i.label === label) as MenuItem).onSelect(),
  );

beforeEach(() => {
  latest = undefined;
  useMenuStore.setState({ open: null });
});

describe('TablesView', () => {
  it('rolls 1d<rows> and highlights the rolled row', () => {
    let rolled: { dice?: DiceRoll; label?: string; onResult?: ResultCallback } = {};
    const openRoller = vi.fn((dice?: DiceRoll, label?: string, onResult?: ResultCallback) => {
      rolled = { dice, label, onResult };
    });
    useRoller.setState({ openRoller });
    render(<Harness initial={weather} />);
    expect(screen.getByText('Experimental')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '1d3' }));
    expect(rolled.dice?.groups).toEqual([expect.objectContaining({ count: 1, sides: 3 })]);
    expect(rolled.label).toBe('Random Tables · Weather');
    act(() => rolled.onResult!(2));
    expect(rowsOf('Weather')[1]).toHaveClass('tables__row--rolled');
    expect(screen.getByText(/^Rolled/).closest('[role="status"]')).toHaveTextContent('Rolled 2');
    // A table with one row has nothing to roll.
    expect(screen.getByRole('button', { name: '1d1' })).toBeDisabled();
  });

  it('switches only one table to edit mode with its pencil', () => {
    render(<Harness initial={weather} />);
    expect(screen.queryByLabelText('Table name')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Weather' }));
    const card = screen.getByRole('listitem', { name: 'Weather' });
    expect(within(card).getByLabelText('Table name')).toHaveValue('Weather');
    expect(within(screen.getByRole('listitem', { name: 'Loot' })).queryByLabelText('Table name')).toBeNull();
    fireEvent.change(within(card).getByLabelText('Row 2'), { target: { value: 'Storm' } });
    expect(latest!.tables[0].rows[1].text).toBe('Storm');
  });

  it('has no add-row plus in view mode', () => {
    render(<Harness initial={weather} />);
    expect(screen.queryByRole('button', { name: 'Add a row to Weather' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Weather' }));
    expect(screen.getByRole('button', { name: 'Add a row to Weather' })).toBeInTheDocument();
  });

  it('turns files dropped on a table into clickable entries, not on the file name', () => {
    render(<Harness initial={weather} />);
    const types = ['application/x-dungeon-manager-path'];
    const data = { types, getData: () => 'characters/aria.json', dropEffect: 'none' };
    fireEvent.drop(screen.getByRole('heading', { name: 'Random Tables' }), { dataTransfer: data });
    expect(latest).toBeUndefined();
    fireEvent.drop(screen.getByRole('listitem', { name: 'Loot' }), { dataTransfer: data });
    expect(latest!.tables[1].rows.map((r) => [r.text, r.file])).toEqual([
      ['Copper', undefined],
      ['aria', 'characters/aria.json'],
    ]);
    const link = within(screen.getByRole('listitem', { name: 'Loot' })).getByRole('button', { name: 'aria' });
    expect(link.closest('li')).toHaveAttribute('draggable', 'true');
  });

  it('adds rows at the bottom with the hover plus and before / after a row from its menu', () => {
    render(<Harness initial={weather} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Weather' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a row to Weather' }));
    expect(latest!.tables[0].rows.map((r) => r.text)).toEqual(['Sun', 'Rain', 'Fog', '']);
    // The new row opens the table for editing and gets the focus.
    expect(screen.getByLabelText('Row 4')).toHaveFocus();
    fireEvent.change(screen.getByLabelText('Row 4'), { target: { value: 'Snow' } });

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
    await act(async () => {
      (
        useMenuStore
          .getState()
          .open!.items.find((i) => i !== 'separator' && i.label === 'New Initiative for entry') as MenuItem
      ).onSelect();
    });
    expect(createFileWith).toHaveBeenCalledWith('tables', 'Rain', expect.objectContaining({ type: 'initiative' }));
    expect(latest!.tables[0].rows[1]).toMatchObject({ text: 'Rain', file: 'tables/Rain.json' });
    expect(openFile).toHaveBeenCalledWith('tables/Rain.json', undefined);

    // A linked entry has no such section; the SRD option links the stat sheet once the dialog created it.
    fireEvent.contextMenu(rowsOf('Weather')[1]);
    expect(useMenuStore.getState().open!.items).not.toContainEqual(
      expect.objectContaining({ label: 'New Party for entry' }),
    );
    fireEvent.contextMenu(rowsOf('Weather')[2]);
    menuItem('New Stat Sheet from SRD for entry…');
    const request = useCreaturePicker.getState().request;
    expect(request).toMatchObject({ target: 'file', parent: 'tables' });
    act(() => (request as { onCreated: (path: string) => void }).onCreated('tables/Goblin.json'));
    expect(latest!.tables[0].rows[2]).toMatchObject({ text: 'Fog', file: 'tables/Goblin.json' });
  });

  it('adds new tables at the bottom and reorders them', () => {
    render(<Harness initial={weather} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add table' }));
    expect(latest!.tables).toHaveLength(3);
    const name = screen.getByLabelText('Table name');
    expect(name).toHaveFocus();
    fireEvent.change(name, { target: { value: 'Names' } });
    expect(latest!.tables[2].name).toBe('Names');
    fireEvent.click(screen.getByRole('button', { name: 'Move Names up' }));
    expect(latest!.tables.map((t) => t.name)).toEqual(['Weather', 'Names', 'Loot']);
  });

  it('shows every table editable in edit mode, without the per-table pencils', () => {
    render(<Harness initial={weather} mode="edit" />);
    expect(screen.getAllByLabelText('Table name')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Edit Weather' })).toBeNull();
    fireEvent.click(screen.getByRole('heading', { level: 2, name: 'Random Tables' }));
    expect(screen.getByLabelText('Tables name')).toHaveValue('Random Tables');
  });
});
