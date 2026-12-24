import { EditorView } from '@codemirror/view';
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { TablesView } from '../tables/TablesView';
import { LibraryDialog } from './LibraryDialog';
import { MenuHost } from '../../app/menu/MenuHost';
import { Toolbar } from '../../app/layout/Toolbar';
import { ConfirmDialog } from '../../app/dialogs/ConfirmDialog';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { newTables, type Tables } from '../../types/tables';
import { closeLibrary } from './libraryPicker';
import { TABLE_LIBRARY_FILE, useTableLibrary } from './tableLibrary';

const file: Tables = {
  ...newTables('Random Tables'),
  tables: [
    {
      id: 'weather',
      name: 'Weather',
      rows: [
        { id: 'w1', text: 'Sun' },
        { id: 'w2', text: 'Rain' },
      ],
    },
  ],
};

let fs: MemoryFs;
let latest: Tables | undefined;

function Harness({ initial }: { initial: Tables }) {
  const [tables, setTables] = useState(initial);
  return (
    <TablesView
      path="tables/random.json"
      tables={tables}
      mode="view"
      writable
      onChange={(next) => {
        latest = next;
        setTables(next);
      }}
    />
  );
}

beforeEach(async () => {
  localStorage.clear();
  latest = undefined;
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
  useTableLibrary.setState({ campaign: [], global: [], error: null });
  closeLibrary();
});

async function typeInRow(label: string, text: string) {
  const box = await screen.findByRole('textbox', { name: label, hidden: true });
  const view = EditorView.findFromDOM(box.closest<HTMLElement>('.cm-editor')!)!;
  act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }));
}

describe('random table library', () => {
  it('saves a table from its Library submenu to the campaign and the global library', async () => {
    render(
      <>
        <Harness initial={file} />
        <MenuHost />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Weather actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Library' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Save to campaign library' })));
    expect(await fs.exists(TABLE_LIBRARY_FILE)).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Weather actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Library' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Save to global library' })));
    expect(useTableLibrary.getState().global).toEqual([{ name: 'Weather', rows: [{ text: 'Sun' }, { text: 'Rain' }] }]);
  });

  it('adds a copy of a library table to a tables file', async () => {
    useTableLibrary.setState({ global: [{ name: 'Loot', rows: [{ text: 'Copper' }, { text: 'Silver' }] }] });
    render(
      <>
        <Harness initial={file} />
        <LibraryDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    expect(screen.getByRole('searchbox', { name: 'Search tables', hidden: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Loot/, hidden: true }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Use this table', hidden: true })));
    expect(latest?.tables.map((t) => t.name)).toEqual(['Weather', 'Loot']);
    expect(latest?.tables[1].rows.map((r) => r.text)).toEqual(['Copper', 'Silver']);
    expect(screen.getByRole('listitem', { name: 'Loot' })).toBeInTheDocument();
    // The global table is not copied into the campaign library: the file holds it now.
    expect(useTableLibrary.getState().campaign).toEqual([]);
  });

  it('creates and edits random tables in the library editor as table cards', async () => {
    render(
      <>
        <Toolbar />
        <LibraryDialog />
        <ConfirmDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Random tables', hidden: true }));
    // Random tables have no SRD search.
    expect(screen.queryByRole('radio', { name: 'Search the SRD', hidden: true })).not.toBeInTheDocument();
    const global = screen.getByRole('region', { name: 'All campaigns', hidden: true });
    fireEvent.click(within(global).getByRole('button', { name: 'New table', hidden: true }));
    expect(screen.queryByRole('textbox', { name: 'Description', hidden: true })).not.toBeInTheDocument();
    // The table is edited as a card of the tables view, not as raw text.
    expect(screen.queryByRole('textbox', { name: 'Rows, one per line', hidden: true })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('heading', { level: 3, name: 'Untitled table', hidden: true }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Table name', hidden: true }), {
      target: { value: 'Rumours' },
    });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Table name', hidden: true }), { key: 'Enter' });
    // Enter in the name of an empty table starts its first row, like in a tables file.
    await typeInRow('Row 1', 'The miller is a spy');
    for (const [i, text] of ['', '  Goblins in the hills  '].entries()) {
      fireEvent.click(screen.getByRole('button', { name: 'Add a row to Rumours', hidden: true }));
      await typeInRow(`Row ${i + 2}`, text);
    }
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Create table', hidden: true })));
    expect(useTableLibrary.getState().global).toEqual([
      { name: 'Rumours', rows: [{ text: 'The miller is a spy' }, { text: 'Goblins in the hills' }] },
    ]);
    expect(within(global).getByText(/1d2 · 2 rows/)).toBeInTheDocument();
    // Saving keeps the popup open, in view mode.
    expect(screen.getByRole('button', { name: 'Edit', hidden: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }));

    fireEvent.click(within(global).getByRole('button', { name: /^Rumours/, hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit', hidden: true }));
    expect(screen.getByRole('listitem', { name: 'Rumours', hidden: true })).toHaveTextContent('Goblins in the hills');
    fireEvent.click(screen.getByRole('button', { name: 'Add a row to Rumours', hidden: true }));
    await typeInRow('Row 3', 'A dragon was seen');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save', hidden: true })));
    expect(useTableLibrary.getState().global[0].rows).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Edit', hidden: true })).toBeInTheDocument();
  });
});
