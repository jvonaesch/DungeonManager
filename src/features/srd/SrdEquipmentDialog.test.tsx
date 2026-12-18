import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { SrdEquipmentDialog } from './SrdEquipmentDialog';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { clearSrdCache } from './srdApi';
import { useSrdPrefs } from './srdPrefs';
import { closeSrdEquipment, pickedItem } from './equipmentPicker';
import { LibraryDialog } from '../library/LibraryDialog';
import { closeLibrary } from '../library/libraryPicker';
import { MenuHost } from '../../app/menu/MenuHost';

/** Picks an entry of an item's ⋯ menu. */
function itemAction(item: string, action: string) {
  fireEvent.click(screen.getByRole('button', { name: `${item} actions` }));
  fireEvent.click(screen.getByRole('menuitem', { name: action }));
}

// Shortened answers of the D&D 5e API (SRD 5.1, CC BY 4.0).
const srd: Record<string, unknown> = {
  '/api/2014/equipment': {
    results: [
      { index: 'explorers-pack', name: "Explorer's Pack", url: '/api/2014/equipment/explorers-pack' },
      { index: 'torch', name: 'Torch', url: '/api/2014/equipment/torch' },
    ],
  },
  '/api/2014/magic-items': { results: [] },
  '/api/2014/equipment/explorers-pack': {
    index: 'explorers-pack',
    name: "Explorer's Pack",
    url: '/api/2014/equipment/explorers-pack',
    gear_category: { index: 'equipment-packs', name: 'Equipment Packs' },
    cost: { quantity: 10, unit: 'gp' },
    contents: [
      { item: { index: 'backpack', name: 'Backpack' }, quantity: 1 },
      { item: { index: 'torch', name: 'Torch' }, quantity: 10 },
    ],
  },
  '/api/2014/equipment/torch': {
    index: 'torch',
    name: 'Torch',
    url: '/api/2014/equipment/torch',
    gear_category: { index: 'standard-gear', name: 'Standard Gear' },
    cost: { quantity: 1, unit: 'cp' },
    weight: 1,
  },
};

beforeEach(() => {
  localStorage.clear();
  clearSrdCache();
  closeSrdEquipment();
  closeLibrary();
  useSrdPrefs.setState({ source: '2014' });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const body = srd[url.replace('https://www.dnd5eapi.co', '')];
      return body ? new Response(JSON.stringify(body)) : new Response('', { status: 404 });
    }),
  );
});

function renderSheet(sheet: StatSheet) {
  const onChange = vi.fn();
  const view = render(
    <>
      <StatSheetView path="a.json" sheet={sheet} mode="edit" writable onChange={onChange} />
      <SrdEquipmentDialog />
      <LibraryDialog />
      <MenuHost />
    </>,
  );
  return { onChange, view };
}

/** Types into the one-line markdown field below the item list (a CodeMirror editor). */
async function typeNewItem(text: string) {
  const box = (await screen.findAllByRole('textbox', { name: 'New item name', hidden: true }))[0];
  const view = EditorView.findFromDOM(box.closest<HTMLElement>('.cm-editor')!)!;
  act(() => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }));
  return view;
}

describe('SRD equipment on the stat sheet', () => {
  it('adds a pack from the SRD and unpacks it into its contents', async () => {
    const sheet = newStatSheet('Aria');
    const { onChange, view } = renderSheet(sheet);
    fireEvent.click(screen.getByRole('button', { name: 'Add from library (items)' }));
    expect(screen.getByRole('heading', { name: 'Add from library', hidden: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Search the SRD', hidden: true }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search the SRD', hidden: true }), {
      target: { value: 'explorer' },
    });
    fireEvent.click(
      // The SRD data loads on the first search, which can take over a second while the whole suite runs.
      await screen.findByRole(
        'button',
        { name: /^Explorer's Pack.*Equipment · Equipment Packs · 10 gp/, hidden: true },
        { timeout: 5000 },
      ),
    );
    expect(screen.getAllByText(/Contains: Backpack, Torch ×10/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Use this item', hidden: true }));
    const pack = {
      name: "Explorer's Pack",
      quantity: 1,
      notes: 'Backpack, Torch ×10',
      cost: '10 gp',
      tags: ['equipment packs'],
      contents: [
        { name: 'Backpack', quantity: 1 },
        { name: 'Torch', quantity: 10 },
      ],
    };
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ equipment: [pack] }));

    view.rerender(
      <>
        <StatSheetView path="a.json" sheet={{ ...sheet, equipment: [pack] }} mode="edit" writable onChange={onChange} />
        <SrdEquipmentDialog />
        <MenuHost />
      </>,
    );
    itemAction("Explorer's Pack", 'Unpack');
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        equipment: [
          { name: 'Backpack', quantity: 1 },
          { name: 'Torch', quantity: 10 },
        ],
      }),
    );
  });

  it('looks up a hand-typed pack in the SRD to unpack it', async () => {
    const { onChange } = renderSheet({
      ...newStatSheet('Aria'),
      equipment: [{ name: "Explorer's pack", quantity: 1 }],
    });
    fireEvent.click(screen.getByRole('button', { name: "Explorer's pack actions" }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Unpack' })));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        equipment: [
          { name: 'Backpack', quantity: 1 },
          { name: 'Torch', quantity: 10 },
        ],
      }),
    );
  });

  it('says when the SRD has no pack with that name', async () => {
    renderSheet({ ...newStatSheet('Aria'), equipment: [{ name: 'Mystery pack', quantity: 1 }] });
    fireEvent.click(screen.getByRole('button', { name: 'Mystery pack actions' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Unpack' })));
    expect(screen.getByRole('alert')).toHaveTextContent('The SRD has no pack called “Mystery pack”.');
  });

  it('adds a typed item with its markdown on Enter, but not when the field is left', async () => {
    const onChange = vi.fn();
    const sheet = { ...newStatSheet('Aria'), equipment: [] };
    render(<StatSheetView path="a.json" sheet={sheet} mode="view" writable onChange={onChange} />);
    const view = await typeNewItem('**Magic** lantern');
    act(() => view.contentDOM.blur());
    expect(onChange).not.toHaveBeenCalled();
    act(() => {
      view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ equipment: [{ name: '**Magic** lantern', quantity: 1 }] }),
    );
  });

  it('adds, removes and unpacks items in view mode', async () => {
    const onChange = vi.fn();
    const pack = { name: 'Kit Pack', quantity: 1, contents: [{ name: 'Rope', quantity: 1 }] };
    const sheet = { ...newStatSheet('Aria'), equipment: [{ name: 'Torch', quantity: 2 }, pack] };
    render(
      <>
        <StatSheetView path="a.json" sheet={sheet} mode="view" writable onChange={onChange} />
        <SrdEquipmentDialog />
        <MenuHost />
      </>,
    );
    await typeNewItem('Lantern');
    fireEvent.click(screen.getByRole('button', { name: 'Add item' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ equipment: [...sheet.equipment, { name: 'Lantern', quantity: 1 }] }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Torch actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Unpack' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Remove' }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ equipment: [pack] }));
    itemAction('Kit Pack', 'Unpack');
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        equipment: [
          { name: 'Torch', quantity: 2 },
          { name: 'Rope', quantity: 1 },
        ],
      }),
    );
    expect(screen.getByRole('button', { name: 'Add from library (items)' })).toBeInTheDocument();
  });

  it('keeps the item list read-only on a sheet that cannot be written', () => {
    render(
      <StatSheetView
        path="a.json"
        sheet={{ ...newStatSheet('Aria'), equipment: [{ name: 'Torch', quantity: 2 }] }}
        mode="view"
        writable={false}
        onChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Torch actions' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'New item name' })).toBeNull();
  });
});

describe('pickedItem', () => {
  it('puts the prose of the entry after the notes and drops the search text', () => {
    expect(
      pickedItem({ name: 'Ring', quantity: 1, notes: 'Ring, rare', description: 'x', text: 'You gain +1 AC.' }),
    ).toEqual({ name: 'Ring', quantity: 1, notes: 'Ring, rare\n\nYou gain +1 AC.' });
    expect(pickedItem({ name: 'Rope', quantity: 1, description: 'x', text: 'Hempen rope.' }).notes).toBe(
      'Hempen rope.',
    );
  });
});
